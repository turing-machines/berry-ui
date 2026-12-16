import {EmbeddedViewer, RGBAColor, ProjectionMode, Camera, Coord3D} from 'online-3d-viewer'
import {input, content, status, element, button, send, failure, workerRequests, onDispose, readBytes, viewState} from './document-view.mjs'

async function modelDocument() {
  const request = workerRequests(__MODEL_WORKER__, 'The 3D reader')
  const bytes = await readBytes()
  const model = await request({bytes: bytes.buffer, mediaType: input.mediaType, filename: input.filename}, [bytes.buffer])
  const viewport = element('div', '3D model', content)
  Object.assign(viewport.style, {position: 'absolute', inset: '0'})
  const note = document.getElementById('note')
  note.hidden = false
  note.textContent = 'Drag to rotate, scroll to zoom, right-drag to pan.'
    + (model.missing.length ? ' Missing related files: ' + model.missing.join(', ') : '')
  const counts = element('span', 'Model geometry')
  counts.textContent = 'Meshes: ' + model.meshes + ' · Triangles: ' + model.triangles
  const number = new Intl.NumberFormat(undefined, {maximumSignificantDigits: 6})
  const measurements = element('span', 'Model measurements')
  measurements.textContent = 'X × Y × Z: ' + model.size.map(number.format).join(' × ') + ' ' + model.unit +
    ' · Mesh surface area: ' + number.format(model.area) + ' ' + model.unit + '²'
  let loaded = false
  const remember = viewState(() => {
    if (!loaded) return
    const view = viewer.GetViewer(), camera = view.GetCamera()
    const point = value => [value.x, value.y, value.z]
    return {eye: point(camera.eye), center: point(camera.center), up: point(camera.up), fov: camera.fov, projection: view.GetProjectionMode()}
  })
  const viewer = new EmbeddedViewer(viewport, {
    onModelLoaded() {
      const view = viewer.GetViewer()
      view.SetUpVector(model.up, false)
      fit()
      const saved = input.viewState
      if ([saved?.eye, saved?.center, saved?.up].every(value => Array.isArray(value) && value.length === 3 && value.every(Number.isFinite))
        && Number.isFinite(saved.fov) && saved.fov > 0 && saved.fov < 180
        && [ProjectionMode.Perspective, ProjectionMode.Orthographic].includes(saved.projection)) {
        view.SetProjectionMode(saved.projection)
        view.SetCamera(new Camera(new Coord3D(...saved.eye), new Coord3D(...saved.center), new Coord3D(...saved.up), saved.fov))
        projection.value = String(saved.projection)
      }
      background()
      loaded = true
      remember()
      status.hidden = true
      send({status: 'ready'})
    },
    onModelLoadFailed() {failure(new Error('The 3D preview could not be rendered.'))},
  })
  const fit = () => {
    const view = viewer.GetViewer(), sphere = view.GetBoundingSphere(() => true)
    view.AdjustClippingPlanesToSphere(sphere)
    view.FitSphereToWindow(sphere, false)
  }
  button('Fit model', fit)
  const projection = element('select', 'Projection')
  for (const [label, value] of [['Perspective', ProjectionMode.Perspective], ['Orthographic', ProjectionMode.Orthographic]]) {
    const option = element('option', '', projection)
    option.textContent = label
    option.value = String(value)
  }
  projection.onchange = () => {viewer.GetViewer().SetProjectionMode(Number(projection.value))}
  const background = () => {
    // CSS remains the appearance owner. Let the browser resolve its color;
    // a native canvas supplies bytes without another color-token parser.
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 1
    const context = canvas.getContext('2d')
    context.fillStyle = getComputedStyle(document.body).backgroundColor
    context.fillRect(0, 0, 1, 1)
    const color = context.getImageData(0, 0, 1, 1).data
    viewer.GetViewer().SetBackgroundColor(new RGBAColor(...color))
  }
  const resize = new ResizeObserver(() => viewer.Resize())
  resize.observe(viewport)
  const appearance = new MutationObserver(background)
  appearance.observe(document.documentElement, {attributes: true, attributeFilter: ['style', 'class']})
  onDispose(() => {resize.disconnect(); appearance.disconnect(); viewer.Destroy()})
  // A vendor-generated GLB is the only visualizer input. Do not restore its
  // URL loader or pass an unparsed source into this main-thread renderer.
  viewer.LoadModelFromFileList([new File([model.bytes], 'preview.glb')])
}
void modelDocument().catch(failure)
