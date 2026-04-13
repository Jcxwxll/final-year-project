/**
 * Lightweight CSV export utility.
 *
 * Generates a CSV string from an array of rows and triggers a browser download
 * via a temporary blob URL. No external dependencies — works entirely in the
 * browser using built-in APIs.
 */

/** A single column definition: header label + value extractor function. */
export type CsvColumn<T> = {
    header: string
    value: (row: T) => string | number | null | undefined
}

/**
 * Escape a value for safe CSV output:
 *   - Wrap in quotes if it contains a comma, quote, or newline
 *   - Double any internal quotes (CSV's standard escape mechanism)
 *   - Convert null/undefined to empty string
 */
function escapeCell(v: string | number | null | undefined): string {
    if (v == null) return ''
    const s = String(v)
    if (s.includes(',') || s.includes('"') || s.includes('\n')) {
        return `"${s.replace(/"/g, '""')}"`
    }
    return s
}

/**
 * Build a CSV string from rows and column definitions, then trigger a download.
 *
 * @param filename  Suggested filename (without .csv extension - it's added automatically)
 * @param rows      Array of data objects
 * @param columns   Column definitions specifying headers and value extractors
 */
export function downloadCsv<T>(filename: string, rows: T[], columns: CsvColumn<T>[]): void {
    // Build header row
    const headerLine = columns.map(c => escapeCell(c.header)).join(',')

    // Build data rows
    const dataLines = rows.map(row =>
        columns.map(c => escapeCell(c.value(row))).join(',')
    )

    // Combine into a single CSV string with a UTF-8 BOM for Excel compatibility
    const csv = '\ufeff' + [headerLine, ...dataLines].join('\n')

    // Trigger browser download via a temporary blob URL
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = filename.endsWith('.csv') ? filename : `${filename}.csv`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
}
