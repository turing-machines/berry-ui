import type {A2UISnapshot} from '../../../adapters/a2ui/forms.ts'
import {dataModel} from '../../../adapters/a2ui/data.ts'
import {mountA2UI} from './client.ts'
import {documentHTML} from '../document.ts'
import {uiContext} from '../document-context.ts'

// Only the installed renderer becomes executable. Protocol values are encoded
// as inert JSON by the common document frame, including author-supplied text.
export function a2uiSnapshotHTML(snapshot:A2UISnapshot, channel:string, allowed:readonly Readonly<{name:string; uses:number}>[]):string {
  const code = uiContext + 'const {snapshot,channel,allowed}=JSON.parse(document.getElementById("input").textContent);('
    + mountA2UI.toString() + ')(snapshot,('+dataModel.toString()+')(),channel,allowed)'
  return documentHTML({snapshot, channel, allowed}, {code}, `:root{font-family:var(--berry-font-sans);font-size:var(--berry-type-bodyMedium-size);line-height:var(--berry-type-bodyMedium-line);font-weight:var(--berry-font-weight-normal);color:var(--berry-foreground);background:transparent}
*{box-sizing:border-box}body{display:flow-root;margin:0;padding:var(--berry-card-standard-padding);overflow-wrap:anywhere}#a2ui-root{max-width:800px;margin:auto}
.column,.row,fieldset{display:flex;gap:var(--berry-card-standard-gap);min-width:0}.column,fieldset{flex-direction:column}.row{flex-wrap:wrap;align-items:center}.row>label{flex:1;min-width:min(12em,100%)}
.card{background:var(--berry-card);border:var(--berry-border-width) solid var(--berry-border);border-radius:var(--berry-card-standard-radius);padding:var(--berry-card-standard-padding);box-shadow:var(--berry-card-standard-shadow)}
h1,h2,h3,h4,h5,p{margin:0}h1,h2{font-size:var(--berry-type-titleLarge-size);line-height:var(--berry-type-titleLarge-line)}h3,h4,h5{font-size:var(--berry-type-titleMedium-size);line-height:var(--berry-type-titleMedium-line)}
.caption{font-size:var(--berry-type-bodySmall-size);color:var(--berry-muted-foreground)}hr{width:100%;margin:0;border:0;border-top:var(--berry-border-width) solid var(--berry-border)}
label{display:flex;flex-direction:column;gap:var(--berry-spacing);font-size:var(--berry-type-labelLarge-size);font-weight:var(--berry-font-weight-medium)}
label:has(>input:is([type=checkbox],[type=radio])){flex-direction:row;align-items:center;gap:var(--berry-card-field-gap);min-height:var(--berry-control-comfortable);cursor:pointer}
input,textarea,button{font:inherit;color:inherit;accent-color:var(--berry-primary)}input:is([type=checkbox],[type=radio]){order:-1;margin:0;width:1.15em;height:1.15em;flex:none}
fieldset{margin:0;padding:var(--berry-card-field-padding);border:var(--berry-border-width) solid var(--berry-border);border-radius:var(--berry-radius-md)}
input[type=text],textarea{width:100%;min-height:var(--berry-control-comfortable);padding:var(--berry-card-field-padding);font-size:var(--berry-type-bodyMedium-size);font-weight:var(--berry-font-weight-normal);border:var(--berry-border-width) solid var(--berry-border);border-radius:var(--berry-radius-md);background:var(--berry-background)}
textarea{resize:vertical}#a2ui-status:not(:empty){margin-top:var(--berry-card-field-gap)}
button{cursor:pointer;min-height:var(--berry-control-comfortable);padding:var(--berry-card-field-padding) var(--berry-card-field-gap);border:var(--berry-border-width) solid var(--berry-border);border-radius:var(--berry-radius-md);background:var(--berry-card)}
button.primary{background:var(--berry-primary);color:var(--berry-primary-foreground)}button.borderless{border:none;background:transparent}button:disabled{opacity:var(--berry-opacity-disabled);cursor:default}
:focus-visible{outline:var(--berry-focus-width) solid var(--berry-primary);outline-offset:var(--berry-focus-offset)}
`, '<main id="a2ui-root"></main><p id="a2ui-status" role="status"></p>')
}
