/** Pembaca CSV (RFC 4180) tanpa dependensi: tanda kutip, kutip ganda, baris baru di dalam sel, BOM, pemisah `,` `;` atau tab. */
export function parseCsv(input: string): string[][] {
  const text = input.replace(/^﻿/, '')
  const delim = detectDelimiter(text)
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          cell += '"'
          i++
        } else quoted = false
      } else cell += c
    } else if (c === '"' && cell === '') quoted = true
    else if (c === delim) {
      row.push(cell)
      cell = ''
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++
      row.push(cell)
      rows.push(row)
      row = []
      cell = ''
    } else cell += c
  }
  if (cell !== '' || row.length > 0) {
    row.push(cell)
    rows.push(row)
  }
  return rows
}

/** Excel berbahasa Indonesia biasanya menyimpan CSV dengan `;`. Dilihat dari baris pertama di luar tanda kutip. */
function detectDelimiter(text: string): string {
  const counts: Record<string, number> = { ',': 0, ';': 0, '\t': 0 }
  let quoted = false
  for (const c of text) {
    if (c === '"') quoted = !quoted
    else if (!quoted && (c === '\n' || c === '\r')) break
    else if (!quoted && c in counts) counts[c]++
  }
  return [';', '\t'].reduce((best, d) => (counts[d] > counts[best] ? d : best), ',')
}

/** Sel yang diawali = + - @ (atau tab/CR) dibaca Excel sebagai rumus; diawali tanda petik agar aman diekspor. */
export function csvCell(value: string | number | null | undefined): string {
  let s = value === null || value === undefined ? '' : String(value)
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`
  return /[",\n\r;]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s
}

/** CSV dengan BOM (agar Excel membaca UTF-8) dan akhir baris CRLF. */
export function toCsv(rows: (string | number | null | undefined)[][]): string {
  return `﻿${rows.map((r) => r.map(csvCell).join(',')).join('\r\n')}\r\n`
}
