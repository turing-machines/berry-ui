import React from 'react'
import {createRoot} from 'react-dom/client'
import {Renderer,JSONUIProvider,createStateStore,defineRegistry} from '@json-render/react'
import {defineCatalog,getByPath} from '@json-render/core'
import {schema} from '@json-render/react/schema'
import {shadcnComponents} from '@json-render/shadcn'
import {componentDefinitions} from './catalog.mjs'
import {ReferenceChip} from '../shared/ui/reference-chip.tsx'
import {AgentTile} from '../shared/ui/agent-tile.tsx'
import {ProgressIndicatorView} from '../shared/ui/progress-indicator-view.tsx'
import {defaultStyle,resolveStyle} from '../shared/ui/styles.ts'
import {actionFeedback} from '../shared/html.ts'
import {Revalidation} from '../../adapters/clock/revalidation.ts'
import {Card as SharedCard, CardHeader} from '../shared/ui/card.tsx'
import {ConnectorCard} from '../shared/components/connector-card.tsx'
import {PackageCard} from '../shared/components/package-card.tsx'
import {AuthorizationCard} from '../shared/components/authorization.tsx'
import {SettingControl} from '../shared/components/setting-control.tsx'
import {Notice} from '../shared/ui/notice.tsx'
import {Icon} from '../shared/ui/icon.tsx'
import {useStyle} from '../shared/ui/style.tsx'
import {DocumentAppearance} from './appearance.jsx'

const preview = document.documentElement.dataset.preview === 'true'

// The host's presentation context on this document's root (berry.ui.context/1):
// its color theme, the references open beside the conversation and how its
// style draws the components this document shares with it. Until the host
// says, the default style draws them.
const readRoot=()=>{
  const root=document.documentElement, dark=root.classList.contains('dark')
  const defaults=resolveStyle(defaultStyle,dark?'dark':'light','web')
  let opened=[], components=defaults.components, avatar=defaults.color.avatar
  try{opened=JSON.parse(root.dataset.opened ?? '[]')}catch{}
  try{if(root.dataset.components)components=JSON.parse(root.dataset.components)}catch{}
  try{if(root.dataset.avatar)avatar=JSON.parse(root.dataset.avatar)}catch{}
  return {dark,opened,components,avatar,reducedMotion:root.dataset.reducedMotion!=='false',active:root.dataset.active!=='false'&&document.visibilityState==='visible'}
}
function useRoot(){
  const [value,setValue]=React.useState(readRoot)
  React.useLayoutEffect(()=>{
    const update=()=>setValue(readRoot()),observer=new MutationObserver(update)
    observer.observe(document.documentElement,{attributes:true,attributeFilter:['class','data-opened','data-components','data-avatar','data-reduced-motion','data-active']})
    update()
    document.addEventListener('visibilitychange',update)
    return ()=>{observer.disconnect();document.removeEventListener('visibilitychange',update)}
  },[])
  return value
}

// Referenced work shows its agent, its state in the one thread status and when
// it last changed, read again often while it works, and now and then otherwise,
// since a later message may set it working again.
function Reference({props}){
  return <ReferenceContent key={JSON.stringify(props.reference)} props={props}/>
}
function ReferenceContent({props}){
  const [error,setError]=React.useState(''),[described,setDescribed]=React.useState(null)
  const {title,detail,reference}=props
  const key=JSON.stringify(reference),root=useRoot()
  React.useEffect(()=>{
    if(preview || !reference || !root.active)return
    let active=true,timer
    const read=()=>{
      clearTimeout(timer)
      if(document.visibilityState!=='visible')return
      berryUI.describeReference(reference).then(value=>{
        if(!active)return
        setDescribed(value)
        timer=setTimeout(read,value.status?.working?4000:20000)
      }).catch(()=>{})
    }
    read()
    document.addEventListener('visibilitychange',read)
    return ()=>{active=false;clearTimeout(timer);document.removeEventListener('visibilitychange',read)}
  },[key,root.active])
  const selected=!!reference && root.opened.some(item=>item?.kind===reference.kind && item.id===reference.id)
  return <div><ReferenceChip title={title} detail={detail} status={described?.status ?? undefined} at={described?.updatedAt ?? undefined}
    selected={selected} testID="catalog-reference" look={{...look,components:root.components}} hint="Opens beside the conversation"
    icon={reference && <AgentTile name={title} icons={described?.icons ?? undefined} theme={root.dark?'dark':'light'} size={28}
      ink="var(--berry-avatar-foreground)" palette={root.avatar} {...root.components.agentTile}
      font={{family:'var(--berry-font-sans)',weight:look.font.weight.semibold}} />}
    onOpen={preview ? undefined : ()=>{void berryUI.openReference(reference).then(()=>setError('')).catch(error=>setError(error.message))}} />
    {error && <p role="alert">{error}</p>}</div>
}

// The host's style reaches this document as CSS variables (berry.ui.context/1).
const look={scaled:value=>`calc(${value}px * var(--berry-scaling))`,radius:value=>`calc(${value}px * var(--berry-radius))`,stroke:value=>`calc(${value} * var(--berry-border-width))`,
  opacity:{pressed:'var(--berry-opacity-pressed)'},
  font:{sans:'var(--berry-font-sans)',mono:'var(--berry-font-mono)',weight:Object.fromEntries(['normal','medium','semibold','bold'].map(weight=>[weight,`var(--berry-font-weight-${weight})`]))},
  color:{border:'var(--berry-border)',fill:'var(--berry-muted)',panel:'var(--berry-card)',ink:'var(--berry-foreground)',secondary:'var(--berry-muted-foreground)',muted:'var(--berry-muted-foreground)',
    accent:'var(--berry-primary)',danger:'var(--berry-destructive)'}}

// This code is installed by the host. The model supplies only a validated spec.
function Spinner({props}){
  const root=useRoot()
  return <div className="flex items-center gap-2"><ProgressIndicatorView label={props.label || 'Loading'} active={root.active}
    size={props.size==='sm'?'small':props.size==='lg'?'large':'medium'} look={{color:look.color,components:root.components,reducedMotion:root.reducedMotion}} />
    {props.label && <span>{props.label}</span>}</div>
}
function Connector({props:{applicationId}}){
  return <ConnectorContent key={applicationId} applicationId={applicationId}/>
}
function Package({props:{target}}){
  return <PackageCard name={target.package ?? target.id} revision={target.revision} />
}
function Authorization({props:{target}}){
  return <AuthorizationCard name={target.parameters?.name ?? target.resource} />
}
function ConnectorContent({applicationId}){
  const read=React.useCallback(()=>berryUI.connector(applicationId),[applicationId])
  const {value,error,preview,perform}=useCatalogControl(read)
  const act=(action,accountId)=>perform(()=>berryUI.connector(applicationId,action,accountId))
  return <div style={{width:'100%',maxWidth:320}}><ConnectorCard testID="catalog-connector" value={value}
    preview={preview} error={error||value?.error} act={act}/></div>
}
function Setting({props:{id,target=''}}){
  return <SettingContent key={JSON.stringify([id,target])} id={id} target={target}/>
}
function SettingContent({id,target}){
  const read=React.useCallback(()=>berryUI.setting(id,target),[id,target])
  const {value,error,preview,perform}=useCatalogControl(read)
  return <div style={{width:'100%',maxWidth:480}}>
    {value && <SettingControl key={JSON.stringify([id,value.target])} value={value} disabled={preview}
      act={command=>perform(()=>berryUI.setting(id,value.target,command))}/>}
    {!value && <span>{preview?'Setting':error||'Loading setting…'}</span>}
    {value && error && <Notice>{error}</Notice>}
  </div>
}
// Catalog controls share one cancellable observation lifetime. A read started
// before a human action cannot replace that action's newer response.
function useCatalogControl(readValue){
  const [value,setValue]=React.useState(null),[error,setError]=React.useState('')
  const revision=React.useRef(0),alive=React.useRef(false),working=React.useRef(false)
  const root=useRoot()
  React.useEffect(()=>{
    if(preview||!root.active)return
    const lifetime=new AbortController()
    alive.current=true
    const observation=new Revalidation({interval:2000,timeout:60000,
      available:()=>!working.current && document.visibilityState==='visible',
      read:async signal=>{
        const requested=++revision.current
        try {const next=await readValue()
          if(!signal.aborted && requested===revision.current){setValue(next);setError('')}
        }catch(error){if(!signal.aborted && requested===revision.current)setError(error.message)}
      }})
    const read=()=>observation.invalidate()
    observation.watch(lifetime.signal);addEventListener('focus',read);document.addEventListener('visibilitychange',read)
    return ()=>{alive.current=false;revision.current++;lifetime.abort();observation.close();removeEventListener('focus',read);document.removeEventListener('visibilitychange',read)}
  },[readValue,preview,root.active])
  const perform=async action=>{
    if(preview || !alive.current)throw new Error('Open this card to use its controls')
    if(working.current)throw new Error('Wait for the current setting action')
    const requested=++revision.current
    setError('');working.current=true
    try{const next=await action();if(alive.current && requested===revision.current)setValue(next)}
    finally{working.current=false}
  }
  return {value,error,preview,perform}
}
function Card({props,children}){
  const [hosted,setHosted]=React.useState(),[error,setError]=React.useState('')
  const {collapsible=false,dockable=false,title,description,icon}=props
  const {color}=useStyle()
  React.useEffect(()=>{
    if(preview || !(collapsible || dockable))return
    let active=true
    berryUI.presentation.update({title,detail:description??'',status:{label:''},collapsible,dockable,...icon?{icon}:{}})
      .then(presentation=>{if(active){setHosted(presentation.header);setError('')}}).catch(error=>{if(active)setError(error.message)})
    return ()=>{active=false}
  },[preview,title,description,icon,collapsible,dockable])
  const maxWidth={sm:320,md:384,lg:448}[props.maxWidth]
  return <div className={props.className} style={{width:'100%',maxWidth,marginInline:props.centered?'auto':undefined}}>
    <SharedCard testID="catalog-card" variant={document.documentElement.dataset.inline==='true'?'feed':'standard'} framed={!hosted}>
      {!hosted&&(title||description||icon)&&<CardHeader style={{minHeight:0}} title={title??''} icon={icon&&<Icon name={icon} size={20} color={color.secondary}/>}
        subtitle={description&&<p style={{margin:0,color:color.secondary}}>{description}</p>}/>}
      {children}
    </SharedCard>
    {!!error&&<div role="alert">{error}</div>}
  </div>
}
// These upstream controls draw captions without an accessible relation. The
// DOM adapter supplies that relation without replacing their input behavior.
const labeledControls=Object.fromEntries(['Select','Radio','Slider'].map(name=>{
  const Component=shadcnComponents[name]
  return [name,function LabeledControl({props,...context}){
    const id=React.useId(),root=React.useRef(null)
    React.useLayoutEffect(()=>{
      const label=root.current?.querySelector('label'),control=root.current?.querySelector('[role=combobox],[role=radiogroup],[role=slider]')
      if(!label||!control)return
      label.id=id;control.setAttribute('aria-labelledby',id)
      if(control.tagName==='BUTTON'){control.id=id+'-control';label.htmlFor=control.id}
    },[id,props.label])
    return <div ref={root} style={{display:'contents'}}><Component {...context} props={props} /></div>
  }]
}))
const {registry}=defineRegistry(defineCatalog(schema,{components:componentDefinitions,actions:{}}),{components:{...shadcnComponents,...labeledControls,Card,ReferenceChip:Reference,Spinner,Connector,Package,Authorization,Setting}})
if(preview){
  const root=createRoot(document.getElementById('ui-root'))
  addEventListener('message',event=>{
    if(event.source!==parent || event.data?.protocol!=='berry.ui.preview/1')return
    const spec=event.data.spec
    root.render(<DocumentAppearance><JSONUIProvider registry={registry} store={createStateStore(spec.state)} handlers={{}} navigate={()=>{}}>
      <Renderer spec={spec} registry={registry}/>
    </JSONUIProvider></DocumentAppearance>)
  })
}else{
let spec=JSON.parse(document.getElementById('ui-spec').textContent)
const store=createStateStore(spec.state)
const status=document.getElementById('ui-status'), recover=document.getElementById('ui-recover')
let busy=false,ready=false,pendingId,restoring=false,active=true
addEventListener('pagehide',()=>{active=false})
const error=value=>{status.textContent=value instanceof Error ? value.message : String(value);render()}
function validateState(value){
  if(!value || typeof value!=='object' || Array.isArray(value) || JSON.stringify(value).length>262144)throw Error('Invalid catalog draft')
  for(const element of Object.values(spec.elements))for(const [name,prop] of Object.entries(element.props)){
    if(prop && typeof prop==='object' && ('$state' in prop || '$bindState' in prop)){
      const schema=componentDefinitions[element.type].props.shape[name]
      if(!schema.safeParse(getByPath(value,prop.$state ?? prop.$bindState)).success)throw Error('Draft does not match the component bindings')
    }
  }
}
const refresh=()=>{
  document.getElementById('ui-root').inert=!ready || busy || !!pendingId
  recover.hidden=!pendingId;recover.disabled=busy
}
async function pending(){pendingId=(await berryUI.pending())[0]?.requestId;refresh()}
async function observe(id){
  const until=performance.now()+60000
  while(active && performance.now()<until){
    const result=await berryUI.inspect(id)
    if(!active)return
    if(result.refused || result.outcome){
      status.textContent=actionFeedback(result)
      await berryUI.acknowledge(id)
      return
    }
    status.textContent=actionFeedback(result)
    await new Promise(resolve=>setTimeout(resolve,400))
  }
  status.textContent='The action is still pending. Recover its result to continue.'
}
async function submit(params){
  if(!ready || busy || pendingId)return
  busy=true;refresh()
  try{
    const id=crypto.randomUUID()
    await berryUI.submit(params.action,params.input,id)
    await observe(id)
  }catch(value){error(value)}finally{busy=false;await pending().catch(error)}
}
const root=createRoot(document.getElementById('ui-root'))
const render=()=>root.render(
  <DocumentAppearance><JSONUIProvider registry={registry} store={store} handlers={{submit}} navigate={()=>{throw Error('Navigation is not supported by this catalog profile')}}>
    <Renderer spec={spec} registry={registry}/>
  </JSONUIProvider></DocumentAppearance>
)
render()
recover.addEventListener('click',()=>{
  if(!pendingId || busy)return
  const id=pendingId;busy=true;refresh()
  void berryUI.retry(id).then(()=>observe(id)).catch(error).finally(async()=>{busy=false;await pending().catch(error)})
})
document.getElementById('ui-save-draft').addEventListener('click',()=>{
  void berryUI.saveDraft('catalog-state',store.getSnapshot()).then(()=>{status.textContent='Draft saved'}).catch(error)
})
function applyDraft(saved){
  restoring=true
  try{
    if(saved.version){
      validateState(saved.value)
      const updates=Object.fromEntries([...new Set([...Object.keys(store.getSnapshot()),...Object.keys(saved.value)])].map(key=>['/'+key.replaceAll('~','~0').replaceAll('/','~1'),saved.value[key]]))
      store.update(updates)
    }
  }finally{restoring=false}
}
async function loadDraft(){applyDraft(await berryUI.readDraft('catalog-state'))}
document.getElementById('ui-load-draft').addEventListener('click',()=>{
  void loadDraft().then(()=>{status.textContent='Draft loaded'}).catch(error)
})
// Bound form state belongs to the publication draft, not the iframe lifetime.
// Each edit is handed to the host immediately; virtual disposal cannot discard
// the last queued edit. Loading never invokes authored actions or inference.
store.subscribe(()=>{
  if(ready && !restoring)void berryUI.saveDraft('catalog-state',store.getSnapshot()).catch(error)
})
void berryUI.observeDraft('catalog-state',async (saved,document)=>{
  if(!document.initial)return
  const next=document.initial, state=berryUI.reconcile(spec.state??{},store.getSnapshot(),next.state??{})
  spec=next
  restoring=true
  try{
    const paths=new Set([...Object.keys(store.getSnapshot()),...Object.keys(state)])
    store.update(Object.fromEntries([...paths].map(key=>['/'+key.replaceAll('~','~0').replaceAll('/','~1'),state[key]])))
    render()
    applyDraft(saved)
    if(ready)await berryUI.saveDraft('catalog-state',store.getSnapshot(),document.source)
  }finally{restoring=false}
  await pending();ready=true;refresh();render()
},error).catch(error)
}
