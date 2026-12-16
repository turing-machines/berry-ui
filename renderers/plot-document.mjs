import Plotly from 'plotly.js-cartesian-dist-min'
import {content, failure, onDispose, readBytes, send, status, toolbar} from './document-view.mjs'

async function draw() {
  const figure = JSON.parse(new TextDecoder().decode(await readBytes()))
  if (!Array.isArray(figure?.data) || !figure.data.length) throw new Error('A Plotly figure needs at least one data trace.')
  const types = Plotly.PlotSchema.get().traces
  for (const trace of figure.data) if (!trace || !Object.hasOwn(types, trace.type ?? 'scatter')) throw new Error('Unsupported chart trace.')
  toolbar.hidden = true
  const layout = {...figure.layout, autosize: true}
  delete layout.width
  delete layout.height
  // The host owns interaction and isolation. The document supplies declarative traces and labels.
  const plot = document.createElement('div')
  plot.style.cssText = 'position:absolute;inset:0'
  content.append(plot)
  const resize = new ResizeObserver(() => Plotly.Plots.resize(plot))
  onDispose(() => {resize.disconnect(); Plotly.purge(plot)})
  await Plotly.newPlot(plot, figure.data, layout, {displaylogo: false, responsive: true, showLink: false})
  resize.observe(content)
  status.hidden = true
  send({status: 'ready'})
}
void draw().catch(failure)
