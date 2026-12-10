/**
 * Excel-style keyboard and paste behaviour for entry grids.
 *
 * Each editable input in a grid carries two data attributes:
 *   data-grid="<gridName>"  data-row="<n>"  data-col="<n>"
 *
 * - Enter        → focus the same column in the next row (like Excel).
 * - Paste        → when the clipboard holds several lines or tab-separated
 *                  cells (copied from Excel), each value fills the cell below
 *                  it, starting at the cell that has focus. A single value
 *                  pastes normally.
 *
 * The helpers work on the DOM, so they don't depend on react-hook-form or
 * MUI internals. Callers pass `setValue` to store the pasted values in the form.
 */

export interface GridCell {
  row: number
  col: number
}

/** Attribute selector for one cell of a named grid. */
function cellSelector(grid: string, row: number, col: number): string {
  return `[data-grid="${grid}"][data-row="${row}"][data-col="${col}"]`
}

/** Read the grid position of an element, or null if it isn't a grid cell. */
export function readCell(el: Element | null): (GridCell & { grid: string }) | null {
  if (!el) return null
  const grid = el.getAttribute('data-grid')
  const row = el.getAttribute('data-row')
  const col = el.getAttribute('data-col')
  if (grid == null || row == null || col == null) return null
  return { grid, row: Number(row), col: Number(col) }
}

/** Focus the input in the same column, one row down. Returns true if it moved. */
export function focusNextRow(from: Element): boolean {
  const cell = readCell(from)
  if (!cell) return false
  const next = document.querySelector<HTMLElement>(cellSelector(cell.grid, cell.row + 1, cell.col))
  if (!next) return false
  next.focus()
  if (next instanceof HTMLInputElement) next.select()
  return true
}

/**
 * Split clipboard text into a 2-D array of cell values.
 * Excel copies rows as lines and cells as tab-separated values. A trailing
 * newline (which Excel adds) is ignored.
 */
export function parseClipboard(text: string): string[][] {
  const trimmed = text.replace(/\r?\n$/, '')
  return trimmed.split(/\r?\n/).map(line => line.split('\t').map(v => v.trim()))
}

/**
 * Handle a paste event on a grid cell.
 *
 * Returns true when the paste was handled (multi-cell data was written down
 * the grid), so the caller can prevent the default single-cell paste.
 * A single plain value returns false and is left to the browser.
 *
 * `setValue(grid, row, col, value)` stores the value in the form. It should
 * update the field the cell is bound to.
 */
export function handleGridPaste(
  event: ClipboardEvent,
  setValue: (grid: string, row: number, col: number, value: string) => void,
  rowCount: number,
  colCount: number,
): boolean {
  const start = readCell(event.target as Element)
  if (!start) return false

  const text = event.clipboardData?.getData('text/plain') ?? ''
  const matrix = parseClipboard(text)

  // A single value is a normal paste. Let the browser handle it.
  if (matrix.length === 1 && matrix[0].length === 1) return false

  event.preventDefault()
  for (let r = 0; r < matrix.length; r++) {
    for (let c = 0; c < matrix[r].length; c++) {
      const row = start.row + r
      const col = start.col + c
      if (row >= rowCount || col >= colCount) continue
      setValue(start.grid, row, col, matrix[r][c])
    }
  }
  return true
}

/**
 * Keydown handler for an entry cell: Enter moves to the next row.
 * Attach to each grid input's onKeyDown.
 */
export function onGridKeyDown(event: React.KeyboardEvent<HTMLElement>): void {
  if (event.key !== 'Enter' || event.shiftKey) return
  // Enter in a multiline box should insert a newline, not move on.
  if (event.currentTarget.tagName === 'TEXTAREA') return
  event.preventDefault()
  focusNextRow(event.currentTarget)
}
