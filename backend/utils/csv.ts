/**
 * CSV output for admin downloads. Opens correctly in Excel (UTF-8 byte
 * order mark, CRLF line endings).
 *
 * Text that starts with = + - @ or a control character is prefixed with
 * an apostrophe: spreadsheet programs otherwise run it as a formula, and
 * some exported fields (an email address, a campaign name) are typed by
 * the public. Real numbers are passed as numbers and left alone.
 */

export type CsvValue = string | number | null | undefined;

function csvCell(value: CsvValue): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number') return Number.isFinite(value) ? String(value) : '';
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function toCsv(header: string[], rows: CsvValue[][]): string {
  return '\uFEFF' + [header, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n') + '\r\n';
}

export function csvResponse(csv: string, filename: string): Response {
  return new Response(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Cache-Control': 'no-store',
    },
  });
}
