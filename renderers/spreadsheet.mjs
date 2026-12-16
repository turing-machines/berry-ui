import {read, utils} from 'xlsx'
import {MediaType} from '../../utils/media-type.ts'

// SheetJS owns file parsing and cell formatting. This worker owns one open
// workbook; paging never reparses it and no formula or macro is executed.
let workbook
self.onmessage = ({data}) => {
  const {id, operation} = data
  try {
    if (operation === 'open') {
      const bytes = new Uint8Array(data.bytes), mime = new MediaType(data.mediaType)
      const text = mime.textual ? new TextDecoder(mime.parameters.charset ?? 'utf-8', {fatal: true}).decode(bytes) : undefined
      workbook = read(text ?? bytes, {type: text === undefined ? 'array' : 'string', dense: true, raw: true,
        cellFormula: true, cellHTML: false, bookVBA: false, bookFiles: false})
      if (!workbook.SheetNames.length) throw new Error('This file contains no worksheets.')
      self.postMessage({id, value: {sheets: workbook.SheetNames}})
      return
    }
    if (operation !== 'sheet' || !workbook) throw new Error('No workbook is open.')
    const sheet = workbook.Sheets[workbook.SheetNames[data.index]]
    if (!sheet) throw new Error('This worksheet is unavailable.')
    const range = sheet['!ref'] ? utils.decode_range(sheet['!ref']) : {s: {r: 0, c: 0}, e: {r: 0, c: 0}}
    const start = {r: Math.max(range.s.r, Math.min(range.e.r, Math.floor(data.row))), c: Math.max(range.s.c, Math.min(range.e.c, Math.floor(data.column)))}
    const end = {r: Math.min(range.e.r, start.r + 99), c: Math.min(range.e.c, start.c + 49)}, rows = []
    for (let r = start.r; r <= end.r; r++) {
      const row = []
      for (let c = start.c; c <= end.c; c++) {
        const cell = sheet['!data']?.[r]?.[c]
        row.push({value: cell?.f && cell.v === undefined ? '—' : cell ? utils.format_cell(cell) : '', ...(cell?.f ? {formula: cell.f} : {})})
      }
      rows.push(row)
    }
    self.postMessage({id, value: {range, start, end, rows, columns: Array.from({length: end.c - start.c + 1}, (_, index) => utils.encode_col(start.c + index))}})
  } catch (error) {self.postMessage({id, error: error instanceof Error ? error.message : String(error)})}
}
