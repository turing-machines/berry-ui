import type {A2UISnapshot, Component} from '../../../adapters/a2ui/forms.ts'
import type {dataModel} from '../../../adapters/a2ui/data.ts'
import type {Value} from '../../../runtime/memory/value.ts'

// The frame contains only the installed renderer and captured data. It sends
// an action proposal to its parent. The original session decides admission.
export function mountA2UI(initial:A2UISnapshot,data:ReturnType<typeof dataModel>,channel:string,allowed:readonly Readonly<{name:string;uses:number}>[]) {
  let model=initial.data
  const components=new Map(initial.components.map(item=>[item.id,item]))
  const root=document.querySelector('#a2ui-root')!, status=document.querySelector('#a2ui-status')!
  const bindings: (() => void)[] = []
  const resolve=(value:Value|undefined):Value|undefined=>value && typeof value==='object' && !Array.isArray(value) && 'path' in value && typeof value.path==='string' ? data.lookup(model,value.path) : value
  const text=(value:Value|undefined):string=>String(resolve(value) ?? '')
  const error=(value:unknown)=>{status.textContent=value instanceof Error ? value.message : String(value)}
  const remaining=new Map(allowed.map(action=>[action.name,action.uses]))
  let waiting: ReturnType<typeof setTimeout> | undefined
  const refresh=()=>{for (const binding of bindings) binding()}
  let pending: {action:string; key:string; request:string; input:Value} | undefined
  addEventListener('message', event=>{
    if ((event.source !== window.parent && event.source !== window) || event.data?.channel !== channel || event.data.status !== 'ack'
      || !pending || event.data.request !== pending.request) return
    clearTimeout(waiting); waiting=undefined
    if (event.data.accepted === true) {
      remaining.set(pending.action, (remaining.get(pending.action) ?? 1)-1)
      pending=undefined
      status.textContent='Action submitted.'
    } else status.textContent='Delivery is unconfirmed. Try again.'
    refresh()
  })
  addEventListener('pagehide',()=>clearTimeout(waiting))
  const deliver=(item:Component)=>{
    try {
      const {event} = item.action as {event:{name:string;context?:Record<string,Value>}}
      if (waiting || !(remaining.get(event.name)! > 0)) return
      const context=Object.fromEntries(Object.entries(event.context ?? {}).map(([key,value])=>{
        const resolved=resolve(value)
        if(resolved===undefined)throw Error('Missing A2UI action input: '+key)
        return [key,resolved]
      }))
      const key=JSON.stringify([item.id,context,initial.sendDataModel && model])
      if (pending?.key!==key) {
        const message={version:'v0.9.1',action:{name:event.name,surfaceId:initial.surfaceId,sourceComponentId:item.id,timestamp:new Date().toISOString(),context}}
        const metadata=initial.sendDataModel ? {a2uiClientDataModel:{surfaces:{[initial.surfaceId]:model}}} : {}
        pending={key,action:event.name,request:crypto.randomUUID(),input:{message,metadata}}
      }
      const command={channel,status:'action',action:event.name,input:pending.input,request:pending.request}
      waiting=setTimeout(()=>{waiting=undefined;status.textContent='Delivery is unconfirmed. Try again.';refresh()},30000)
      refresh()
      const native=(window as Window & {ReactNativeWebView?:{postMessage(value:string):void}}).ReactNativeWebView
      if(native)native.postMessage(JSON.stringify(command))
      else window.parent.postMessage(command,'*')
    } catch(value){error(value)}
  }
  const node=(id:string):HTMLElement=>{
    const item=components.get(id)!
    const children = item.children as readonly string[] | undefined ?? (typeof item.child === 'string' ? [item.child] : [])
    let element:HTMLElement
    if(item.component==='Text'){
      element=document.createElement(['h1','h2','h3','h4','h5'].includes(String(item.variant)) ? String(item.variant) : 'span')
      if(item.variant==='caption')element.className='caption'
      bindings.push(()=>{const value=text(item.text);if(element.textContent!==value)element.textContent=value})
    }else if(item.component==='TextField' || item.component==='CheckBox'){
      element=document.createElement('label');const label=document.createElement('span')
      const input=document.createElement(item.variant==='longText' ? 'textarea':'input')
      if(input instanceof HTMLInputElement)input.type=item.component==='CheckBox' ? 'checkbox':'text'
      bindings.push(()=>{
        const caption=text(item.label);if(label.textContent!==caption)label.textContent=caption
        if(item.component==='CheckBox'){
          const value=resolve(item.value)
          if(value!==undefined && typeof value!=='boolean')throw Error('A2UI checkbox binding requires a boolean')
          ;(input as HTMLInputElement).checked=value===true
        }else{const value=text(item.value);if(input.value!==value)input.value=value}
      })
      input.addEventListener('input',()=>{
          try{model=data.update(model,(item.value as {path:string}).path,item.component==='CheckBox' ? (input as HTMLInputElement).checked : input.value);refresh()}catch(value){error(value)}
      })
      element.append(label,input)
    }else if(item.component==='ChoicePicker'){
      element=document.createElement('fieldset')
      const options=item.options as {label:Value;value:string}[]
      for(const option of options){
        const label=document.createElement('label'), input=document.createElement('input'), caption=document.createElement('span')
        input.type=item.variant==='mutuallyExclusive' ? 'radio':'checkbox';input.name=item.id
        bindings.push(()=>{
          const value=resolve(item.value) ?? []
          if(!Array.isArray(value) || value.some(id=>typeof id!=='string' || !options.some(option=>option.value===id))
            || new Set(value).size!==value.length || item.variant==='mutuallyExclusive' && value.length>1)throw Error('A2UI choice binding is invalid')
          input.checked=value.includes(option.value);caption.textContent=text(option.label)
        })
        input.addEventListener('change',()=>{
          try{
            const previous=resolve(item.value) as string[]|undefined ?? []
            model=data.update(model,(item.value as {path:string}).path,item.variant==='mutuallyExclusive' ? [option.value]
              : input.checked ? [...previous.filter(id=>id!==option.value),option.value] : previous.filter(id=>id!==option.value))
            refresh()
          }catch(value){error(value)}
        })
        label.append(input,caption);element.append(label)
      }
    }else if(item.component==='Button'){
      const button=document.createElement('button');element=button;button.type='button'
      bindings.push(()=>{button.className=String(item.variant??'default');button.disabled=!!waiting || !(remaining.get((item.action as {event:{name:string}}).event.name)! > 0)})
      button.addEventListener('click',()=>{void deliver(item)})
    }else if(item.component==='Divider')element=document.createElement('hr')
    else{element=document.createElement('div');element.className=item.component.toLowerCase()}
    element.dataset.componentId=id
    for (const child of children) element.append(node(child))
    return element
  }
  root.append(node('root'));refresh()
}
