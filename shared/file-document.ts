import {documentHTML, type DocumentScript} from './document.ts'
import type {Value} from '../../runtime/memory/value.ts'
import type {FileFormat} from '../../utils/file-format.ts'

export type DocumentKind = 'pdf' | 'spreadsheet' | Exclude<FileFormat['preview'], 'markdown' | 'mermaid' | undefined>

// Structured text formats still use their native document renderer. Plain text,
// Markdown and Mermaid keep the existing text owner.
export function documentPreview(format: FileFormat): Exclude<DocumentKind, 'pdf' | 'spreadsheet'> | undefined {
  return format.preview === 'markdown' || format.preview === 'mermaid' ? undefined : format.preview
}

export function fileDocument(input: Readonly<{channel: string; kind: DocumentKind; bytes: number; mediaType: string; filename?: string; thumbnail?: boolean; openFiles?: boolean; viewState?: Value}>, script: DocumentScript): string {
  return documentHTML(input, script,
    `html,body{margin:0;height:100%;overflow:hidden;color:var(--berry-foreground);background:var(--berry-background);font:var(--berry-type-bodyMedium-size)/var(--berry-type-bodyMedium-line) var(--berry-font-sans)}
    body{display:flex;flex-direction:column}button,select,input{box-sizing:border-box}
    #toolbar{flex-shrink:0;display:flex;flex-wrap:wrap;align-items:center;gap:calc(2 * var(--berry-spacing));padding:calc(2 * var(--berry-spacing));border-bottom:var(--berry-border-width) solid var(--berry-border)}
    button,select,input{font:inherit;color:inherit;background:var(--berry-surface-container);border:var(--berry-border-width) solid var(--berry-border);border-radius:var(--berry-radius-sm);padding:calc(1.5 * var(--berry-spacing))}
    button:disabled{opacity:var(--berry-opacity-disabled);cursor:default}button{cursor:pointer}
    button:not(:disabled):hover{background:var(--berry-muted)}
    :is(button,input,select,summary):focus-visible{outline:var(--berry-focus-width) solid var(--berry-primary);outline-offset:calc(-1 * var(--berry-focus-width))}
    input[type=number]{width:64px}
    #toolbar.pdf-controls{flex-wrap:wrap;justify-content:center;gap:6px;padding:6px}
    .control-group{display:flex;align-items:center;gap:2px;min-width:0}
    .pdf-controls button,.pdf-controls input,.pdf-controls select,#find button,#find input{min-height:var(--berry-control-toolbar);font-size:var(--berry-type-labelSmall-size);line-height:var(--berry-type-labelSmall-line)}
    button.icon-button{display:inline-flex;align-items:center;justify-content:center;flex:0 0 var(--berry-control-toolbar);min-width:var(--berry-control-toolbar);padding:0;border:0;background:transparent}
    .pdf-controls input{width:36px;padding:4px;text-align:center;appearance:textfield;font-variant-numeric:tabular-nums}
    .pdf-controls input::-webkit-inner-spin-button,.pdf-controls input::-webkit-outer-spin-button{appearance:none;margin:0}
    .pdf-controls span{font-size:var(--berry-type-labelSmall-size);white-space:nowrap;font-variant-numeric:tabular-nums}
    .pdf-controls select{width:78px;padding:4px 2px;border-color:transparent;background:transparent}
    #find{display:flex;align-items:center;flex-shrink:0;gap:4px;padding:6px;border-bottom:var(--berry-border-width) solid var(--berry-border)}
    #find input{flex:1;min-width:0}#find [role=status]{font-size:var(--berry-type-labelSmall-size);white-space:nowrap;color:var(--berry-muted-foreground)}
    @media(max-width:360px){.pdf-controls .icon-button{width:28px;flex-basis:28px}.pdf-controls select{width:70px}.pdf-controls input{width:30px}#toolbar.pdf-controls{gap:4px}}
    #status{padding:12px;max-height:100%;overflow:auto;box-sizing:border-box;flex-shrink:0}
    #status details{margin-top:calc(2 * var(--berry-spacing))}#status summary{cursor:pointer}
    #status pre{white-space:pre-wrap;overflow-wrap:anywhere;color:var(--berry-muted-foreground)}
    #content{position:relative;flex:1;min-height:0}
    #pdf{position:absolute;inset:0;overflow:auto;overscroll-behavior:contain}#sheet{height:100%;overflow:auto}
    table{border-collapse:collapse;white-space:pre;width:max-content}th,td{border:1px solid var(--berry-border);padding:6px 10px}
    thead th{position:sticky;top:0;background:var(--berry-surface-container);z-index:1}tbody th{position:sticky;left:0;background:var(--berry-surface-container)}
    [hidden]{display:none!important}#note{padding:4px 12px;color:var(--berry-muted-foreground);font-size:.85em}.pdfViewer .page{background:white;color:black}`,
    '<div id="toolbar" role="group" aria-label="Document controls"></div><div id="note" role="note" hidden></div><div id="status" role="status">Opening document…</div><div id="content"></div>', true)
}
