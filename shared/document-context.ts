import {surfaceControls, uiAppearance} from './html.ts'

// Read-only host presentation context, also used by opaque previews without an
// action bridge: the host's appearance, and this document's height reported to
// it. These tokens cannot grant authority or change authored state.
export const uiContext = uiAppearance + `;(() => {
  const controls = ${JSON.stringify(surfaceControls)};
  let mode, release;
  addEventListener('message', event => {
    if (event.source !== parent || event.data?.protocol !== 'berry.ui.context/1' || event.data.drag === mode) return;
    release?.(); release = undefined; mode = event.data.drag;
    if (mode === 'window') {
      let pending = 0, previous = '', closed = false;
      const observed = new Set();
      const report = () => {
        if (pending || closed) return;
        pending = requestAnimationFrame(() => {
          pending = 0;
          const elements = new Set(document.body.querySelectorAll(controls));
          for (const element of observed) if (!elements.has(element)) {size.unobserve(element); observed.delete(element);}
          for (const element of elements) if (!observed.has(element)) {size.observe(element); observed.add(element);}
          const rectangles = [...elements].flatMap(element => [...element.getClientRects()].map(({x,y,width,height}) => ({x,y,width,height}))).filter(rect => rect.width > 0 && rect.height > 0);
          const encoded = JSON.stringify(rectangles);
          if (encoded !== previous) {previous = encoded; parent.postMessage({protocol:'berry.ui.controls/1',rectangles}, '*');}
        });
      };
      const size = new ResizeObserver(report), changes = new MutationObserver(report);
      size.observe(document.body);
      changes.observe(document.body, {subtree:true,childList:true,attributes:true,characterData:true});
      addEventListener('resize', report); addEventListener('scroll', report, true); report();
      release = () => {closed = true; cancelAnimationFrame(pending); size.disconnect(); changes.disconnect(); removeEventListener('resize', report); removeEventListener('scroll', report, true);};
    }
  });
  const observeSize = () => {
    let scheduled = false, previous = 0;
    const report = () => {
      if (scheduled) return;
      scheduled = true;
      requestAnimationFrame(() => {
        scheduled = false;
        if (document.documentElement.dataset.inline === undefined) return;
        const body = document.body, style = getComputedStyle(body);
        // Intrinsic body box: scrollHeight includes the old viewport and prevents
        // shrinking. Round outward so fractional pixels do not need a scrollbar.
        const height = Math.ceil(body.getBoundingClientRect().height + parseFloat(style.marginTop || '0') + parseFloat(style.marginBottom || '0'));
        if (height !== previous) {previous = height; parent.postMessage({protocol:'berry.ui.resize/1',height}, '*');}
      });
    };
    new ResizeObserver(report).observe(document.body);
    new MutationObserver(report).observe(document.documentElement, {attributes:true,attributeFilter:['data-inline']});
    report();
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', observeSize, {once:true}); else observeSize();
})();`

// Bounds protect the host from malformed page messages; ordinary documents
// grow with content instead of becoming a second 900px scrolling viewport.
export function uiHeight(height:number):number {
  return Math.min(100_000,Math.max(1,Math.ceil(height)))
}
