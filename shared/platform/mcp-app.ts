import {utf8Length} from '../../../utils/utf8.ts'
import {AppBridge,McpUiHostContextSchema} from '@modelcontextprotocol/ext-apps/app-bridge'
import {parseJSONRPCMessage,type Transport,type JSONRPCMessage} from '@modelcontextprotocol/client'
import type {Value} from '../../../runtime/memory/value.ts'
import {isObject} from '../../../utils/object.ts'
import type {UIAppearance} from '../ui-appearance.ts'
import {mcpHostStyles} from './mcp-styles.ts'

// SDK protocol semantics over a host-selected window AND origin. A sibling,
// parent, or navigated-away document cannot use the mounted app's capability.
class FrameTransport implements Transport {
  onmessage:Transport['onmessage']
  onerror:Transport['onerror']
  onclose:Transport['onclose']
  readonly #target:Window
  readonly #origin:string
  #closed=false
  constructor(target:Window,origin:string){this.#target=target;this.#origin=origin}
  readonly #receive=(event:MessageEvent)=>{
    if(this.#closed || event.source!==this.#target || event.origin!==this.#origin)return
    try{
      if(utf8Length(JSON.stringify(event.data))>65536)throw Error('MCP App message exceeds 64 KiB')
      this.onmessage?.(parseJSONRPCMessage(event.data))
    }catch(error){this.onerror?.(error instanceof Error?error:Error('Invalid MCP App message'))}
  }
  async start(){window.addEventListener('message',this.#receive)}
  async send(message:JSONRPCMessage){
    if(this.#closed)throw Error('MCP App view is closed')
    if(utf8Length(JSON.stringify(message))>65536)throw Error('MCP App message exceeds 64 KiB')
    this.#target.postMessage(message,this.#origin)
  }
  async close(){this.#closed=true;window.removeEventListener('message',this.#receive);this.onclose?.()}
}

export async function connectMcpApp(target:Window,url:string,send:(value:unknown)=>Promise<Value>,initial?:Value,report?:(error:Error)=>void,resize?:(height:number)=>void,appearance?:UIAppearance){
  if(!isObject(initial) || typeof initial.html!=='string' || initial.toolResult!==undefined && initial.toolInput===undefined)throw Error('Invalid MCP App sandbox resource or initial data ordering')
  const lifetime=new AbortController(),session=crypto.randomUUID()
  const transport=new FrameTransport(target,new URL(url).origin)
  const context=(value:UIAppearance)=>{
    const variables=McpUiHostContextSchema.parse({styles:{variables:mcpHostStyles(value.style)}}).styles!.variables!
    return {theme:value.scheme,styles:{variables},displayMode:value.displayMode,availableDisplayModes:[value.displayMode]}
  }
  const base={platform:'web' as const,locale:navigator.language}
  const bridge=new AppBridge(null,{name:'Berry',version:'1.0.0'},
    {serverTools:{},sandbox:{permissions:{},csp:{connectDomains:[],resourceDomains:[],frameDomains:[],baseUriDomains:[]}}},
    {hostContext:{...base,...(appearance?context(appearance):{})}})
  // The View takes the MCP host context its protocol names, and Berry's own
  // appearance, which its sandbox gives the View's document as every Berry
  // document reads it: one source for the bars and colors of every frame.
  const present=(value:UIAppearance)=>{
    target.postMessage({protocol:'berry.ui.context/1',appearance:value},new URL(url).origin)
    return bridge.setHostContext({...base,...context(value)})
  }
  bridge.onerror=error=>report?.(error)
  bridge.onsandboxready=()=>{void bridge.sendSandboxResourceReady({html:initial.html as string}).catch(error=>report?.(error instanceof Error?error:Error('MCP App sandbox setup failed')))}
  bridge.addEventListener('sizechange', ({height})=>{if(height!==undefined)resize?.(height)})
  let initialized=false,pending=0,latest=initial,delivered:Value|undefined,delivery=Promise.resolve()
  const update=(value:Value|undefined)=>{
    if(!isObject(value) || value.html!==initial.html || value.toolResult!==undefined && value.toolInput===undefined)throw Error('Invalid MCP App document update')
    latest=value
    if(!initialized)return
    delivery=delivery.then(async()=>{
      const value=latest
      if(value===delivered)return
      if(isObject(value.toolInput))await bridge.sendToolInput(value.toolInput as {arguments:Record<string,unknown>})
      if(isObject(value.toolResult))await bridge.sendToolResult(value.toolResult as Parameters<typeof bridge.sendToolResult>[0])
      delivered=value
    }).catch(error=>transport.onerror?.(error instanceof Error?error:Error('MCP App data delivery failed')))
  }
  bridge.oninitialized=()=>{initialized=true;update(latest)}
  bridge.oncalltool=async(params,extra)=>{
    if(!initialized)throw Error('MCP App initialization is incomplete')
    if(pending>=32)throw Error('MCP App delivery is busy; acceptance is unconfirmed')
    if(params.task!==undefined || params._meta && Object.keys(params._meta).some(key=>key!=='progressToken'))throw Error('MCP App tasks and extra metadata are not supported')
    pending++
    try{
      lifetime.signal.throwIfAborted()
      const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(extra.mcpReq.id)))
      const requestId=`mcp:${session}:${Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,'0')).join('')}`
      // The existing outbox retains exact input before dispatch. A protocol
      // timeout or view closure ends observation only, never accepted work.
      await send({operation:'submit',action:params.name,input:params.arguments??{},requestId})
      for(;;){
        lifetime.signal.throwIfAborted();extra.mcpReq.signal.throwIfAborted()
        const observed=await send({operation:'inspect',requestId})
        if(!isObject(observed))throw Error('Invalid MCP App action observation')
        if(typeof observed.refused==='string')return {isError:true,content:[{type:'text',text:observed.refused}]}
        if(isObject(observed.outcome)){
          const result=observed.outcome.content??null
          return {isError:observed.outcome.status!=='completed',content:[{type:'text',text:typeof result==='string'?result:JSON.stringify(result)}],
            structuredContent:{result},_meta:{'berry/requestId':requestId}}
        }
        await new Promise<void>(resolve=>setTimeout(resolve,200))
      }
    }finally{pending--}
  }
  // Only inline is negotiated. No ambient chat/context writes, sampling,
  // remote resources, external links, downloads or privileged approvals.
  await bridge.connect(transport)
  return {present,update,close:async()=>{
    lifetime.abort()
    if(initialized)await bridge.teardownResource({}, {timeout:500}).catch(()=>{})
    await bridge.close()
  }}
}
