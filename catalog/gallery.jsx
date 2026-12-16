import {useEffect, useRef, useState} from 'react'
import {createRoot} from 'react-dom/client'
import {Activity, ArrowUpRight, Boxes, ChevronRight, CircleCheck, Code2, Columns3, Component, FileCheck2, FormInput, Frame, Layers3, Menu, MessageSquare, MousePointer2, PanelTop, Search, Shapes, X} from 'lucide-react'
import {StyleProvider, useStyleSettings} from '@berry/ui'
import {useUIAppearance} from '@berry/ui/web'
import catalog from '@berry/ui/catalog' with {type: 'json'}
import Chat from './chat.jsx'
import Approval from './approval.jsx'
import Work from './work.jsx'
import {groups, specimen} from './specimens.mjs'
import {reactStories} from './react-stories.jsx'

const examples = [
  {id: 'chat', name: 'Chat with files', View: Chat, icon: MessageSquare, description: 'Compose messages, preview files and send them together.'},
  {id: 'approval', name: 'Invoice approval', View: Approval, icon: FileCheck2, description: 'Review an invoice and approve the purchase.'},
  {id: 'work', name: 'Work status', View: Work, icon: Activity, description: 'Track a review as each step completes.'},
].map(entry => ({...entry, href: '#examples/' + entry.id, group: 'Examples', source: entry.id + '.jsx'}))
const icons = {Examples: Layers3, React: Component, Layout: Columns3, Navigation: PanelTop, Content: Frame,
  Inputs: FormInput, Actions: MousePointer2, Feedback: CircleCheck, Resources: Boxes}
const sections = {Examples: examples, React: BERRY_REACT_VIEWS.map(name => {
  const View = reactStories[name]
  if (!View) throw new Error('Missing React showcase example for ' + name)
  return {name, View, group: 'React', href: '#react/' + name, source: name === 'MessageComposer' ? 'chat.jsx' : 'react-stories.jsx'}
})}
for (const [group, entries] of Object.entries(groups)) sections[group] = Object.entries(entries).map(([name, props]) =>
  ({name, group, href: '#agent/' + name, spec: specimen(name, props), definition: catalog.components[name], description: catalog.components[name].description}))
const all = Object.values(sections).flat()
const groupLink = name => '#category/' + name
function useLocation() {
  const [hash, change] = useState(location.hash)
  useEffect(() => {
    const read = () => change(location.hash)
    window.addEventListener('hashchange', read)
    return () => window.removeEventListener('hashchange', read)
  }, [])
  return hash
}
function AgentPreview({item, appearance}) {
  const frame = useRef(null)
  function present() {
    frame.current?.contentWindow?.postMessage({protocol: 'berry.ui.context/1', appearance}, '*')
  }
  useEffect(present, [appearance])
  return <iframe title={item.name + ' preview'} sandbox="allow-scripts" src={'./preview/' + item.name + '.html'} ref={frame} onLoad={present} />
}
function ExampleCards() {
  return <div className="examples">{examples.map(({href, name, icon: Icon, description, id}) => <a className={'example ' + id} key={href} href={href}>
    <div className="example-mark"><Icon size={26} strokeWidth={1.6} /></div><div><h3>{name}</h3><p>{description}</p></div>
    <ArrowUpRight className="corner" size={17} /></a>)}</div>
}
function ItemLinks({items, onNavigate}) {
  return <div className="item-list">{items.map(item => <a key={item.href} href={item.href} onClick={onNavigate}>
    <span>{item.name}</span><small>{item.group}</small><ChevronRight size={14} /></a>)}</div>
}
function Detail({item, appearance}) {
  const [tab, select] = useState('Preview'), [run, reset] = useState(0)
  return <><h1>{item.name}</h1>{item.description && <p className="intro">{item.description}</p>}
    <div className="inspector"><div className="tabs">{['Preview', ...(item.spec ? ['Example JSON', 'Contract'] : [])].map(label =>
      <button key={label} aria-pressed={tab === label} onClick={() => select(label)}>{label}</button>)}
      {item.spec && tab === 'Preview' && <button onClick={() => reset(value => value + 1)}>Reset example</button>}
      {item.source && <a href={item.source}>View example source <Code2 size={15} /></a>}</div>
      <div hidden={tab !== 'Preview'}><div className={'canvas' + (item.spec ? ' agent' : '')}>
        {item.spec ? <AgentPreview key={run} item={item} appearance={appearance} /> : <item.View />}</div></div>
      {tab === 'Example JSON' && <pre>{JSON.stringify(item.spec, null, 2)}</pre>}
      {tab === 'Contract' && <div className="contract"><dl>{['slots', 'events'].map(key => <div key={key}><dt>{key}</dt><dd>{item.definition[key].join(', ') || 'None'}</dd></div>)}</dl>
        <h3>Property schema</h3><pre>{JSON.stringify(item.definition.schema, null, 2)}</pre></div>}</div></>
}
function Gallery() {
  const hash = useLocation(), [query, search] = useState(''), [menu, toggle] = useState(false)
  const theme = useStyleSettings(), appearance = useUIAppearance()
  const item = all.find(item => item.href === hash)
  const category = Object.keys(sections).find(name => groupLink(name) === hash)
  const searching = query.trim().toLowerCase()
  const matches = searching ? all.filter(entry => (entry.name + ' ' + entry.group).toLowerCase().includes(searching)) : []
  useEffect(() => {search(''); toggle(false); window.scrollTo(0, 0)}, [hash])
  function navClick() {search(''); toggle(false)}
  return <div className="catalog" style={appearance.variables} data-scheme={appearance.scheme}>
    <header className="top"><a className="brand" href="#library" onClick={navClick}><img src="./icon.png" alt="" />Berry UI</a>
      <span className="product">Component catalog</span>
      <div className="settings"><div className="choice"><label htmlFor="style">Style</label><select id="style" value={appearance.style} onChange={e => theme.setStyle(e.target.value)}>
        {theme.styles.map(style => <option key={style}>{style}</option>)}</select></div>
      <div className="choice"><label htmlFor="mode">Appearance</label><select id="mode" value={theme.mode} onChange={e => theme.setMode(e.target.value)}>
        {['system', 'light', 'dark'].map(mode => <option key={mode}>{mode}</option>)}</select></div></div>
      <button className="nav-toggle" aria-label="Browse categories" aria-expanded={menu} onClick={() => toggle(!menu)}>{menu ? <X /> : <Menu />}</button></header>
    <div className="layout"><aside className={menu ? 'open' : ''}><nav aria-label="Catalog">
      <a className="nav-home" href="#library" aria-current={!item && !category ? 'page' : undefined} onClick={navClick}><Shapes size={18} /> All components</a>
      <h2>Browse</h2>{Object.entries(sections).map(([name, items]) => {const Icon = icons[name]
        return <a key={name} href={groupLink(name)} onClick={navClick} aria-current={(item?.group ?? category) === name ? 'page' : undefined}>
          <Icon size={16} /><span>{name}</span><small>{items.length}</small></a>})}</nav></aside>
      <main><div className="tools"><div className="crumb"><a href="#library" onClick={navClick}>Library</a>{(category || item) && <><ChevronRight size={14} />
          <a href={groupLink(category ?? item.group)}>{category ?? item.group}</a></>}</div>
        <label className="search"><Search size={15}/><input type="search" aria-label="Search components" placeholder="Search components" value={query} onChange={e => search(e.target.value)} /></label></div>
        {searching ? <section><h1>Search results</h1><ItemLinks items={matches} onNavigate={navClick} />
          {!matches.length && <p>No matching components.</p>}</section>
          : item ? <Detail key={item.href} item={item} appearance={appearance} />
          : category ? <><h1>{category}</h1>{category === 'Examples' ? <ExampleCards /> : <ItemLinks items={sections[category]} />}</>
          : <><h1>Component library</h1><p className="intro">Explore the components and examples for building agent interfaces.</p>
            <section><h2>Examples</h2><ExampleCards /></section>
            <section><h2>Browse by category</h2><div className="categories">{Object.entries(sections).filter(([name]) => name !== 'Examples').map(([name, items]) => {
              const Icon = icons[name]
              return <a href={groupLink(name)} key={name}><Icon size={20}/><span>{name}</span><small>{items.length}</small><ChevronRight size={15}/></a>
            })}</div></section></>}
      </main></div></div>
}
createRoot(document.getElementById('root')).render(<StyleProvider><Gallery /></StyleProvider>)
