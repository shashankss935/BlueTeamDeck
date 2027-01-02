/**
 * Shared CSV cell serializer with formula-injection neutralization (OWASP).
 * Any string beginning with =, +, -, @, tab, or CR is prefixed with a single
 * quote before RFC 4180 quoting so spreadsheet apps never evaluate formulas.
 */
export function csvSafeCell(value: unknown): string {
  const raw = value === null || value === undefined ? '' : String(value)
  const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw
  return `"${neutralized.replace(/"/g, '""')}"`
}

export function csvRow(cells: readonly unknown[]): string {
  return cells.map(csvSafeCell).join(',')
}
