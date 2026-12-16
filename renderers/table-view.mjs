import {element, content, intersection} from './document-view.mjs'

// Worksheet and database renderers own their native values and row identity.
// This view alone lays out bounded tabular cells; text never becomes HTML.
export class TableView {
  constructor(label) {
    this.viewport = element('div', label, content)
    this.viewport.style.cssText = 'height:100%;overflow:auto'
    this.viewport.tabIndex = 0
  }
  render(label, columns, rows, firstRow, {text, title}) {
    const page = document.createDocumentFragment()
    const table = element('table', label, page), head = element('tr', '', element('thead', '', table))
    element('th', '', head).textContent = '#'
    for (const name of columns) element('th', '', head).textContent = name
    const body = element('tbody', '', table)
    for (const [offset, cells] of rows.entries()) {
      const row = element('tr', '', body)
      element('th', '', row).textContent = String(firstRow + offset + 1)
      for (let column = 0; column < cells.length; column++) {
        const cell = cells[column]
        const td = element('td', '', row)
        td.textContent = text(cell)
        const tooltip = title(cell, column)
        if (tooltip) td.title = tooltip
      }
    }
    this.viewport.replaceChildren(page)
  }
  describeCells(area, describe) {
    const cells = [], columns = []
    const body = this.viewport.querySelector('tbody')
    if (!body || !intersection(area, body.getBoundingClientRect())) return cells
    for (const row of body.rows) {
      if (!intersection(area, row.getBoundingClientRect())) continue
      // Each rendered row has the same unspanned data columns after its
      // heading. Their horizontal bounds are shared by all intersecting rows.
      if (!columns.length) {
        for (let column = 1; column < row.cells.length; column++)
          if (intersection(area, row.cells[column].getBoundingClientRect())) columns.push(column)
        if (!columns.length) return cells
      }
      for (const column of columns) {
        const cell = describe(row.cells[column], row.sectionRowIndex, column - 1)
        if (cell.value?.length > 128) {cell.value = cell.value.slice(0, 128); cell.truncated = true}
        cells.push(cell)
        if (cells.length === 32) return cells
      }
    }
    return cells
  }
}
