import type { LineIssue } from './issue'

const columns: Array<keyof LineIssue> = [
  'id',
  'title',
  'description',
  'kind',
  'severity',
  'status',
  'createdAt',
  'resolvedAt',
]

function escapeCsvCell(value: string): string {
  return `"${value.replaceAll('"', '""')}"`
}

export function serializeIssuesToCsv(issues: LineIssue[]): string {
  const header = columns.map(escapeCsvCell).join(',')
  const rows = issues.map((issue) =>
    columns.map((column) => escapeCsvCell(issue[column] == null ? '' : String(issue[column]))).join(','),
  )

  return [header, ...rows].join('\r\n')
}
