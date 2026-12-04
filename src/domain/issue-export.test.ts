import { describe, expect, it } from 'vitest'
import { serializeIssuesToCsv } from './issue-export'
import type { LineIssue } from './issue'

const issue: LineIssue = {
  id: 'signal-1',
  title: 'Guardrail, loose',
  description: 'Operator said "stop"\nnear the press.',
  kind: 'safety',
  severity: 'high',
  status: 'open',
  createdAt: '2026-12-04T08:00:00.000Z',
}

describe('serializeIssuesToCsv', () => {
  it('exports issue fields with commas, quotes, and newlines escaped', () => {
    const csv = serializeIssuesToCsv([issue])

    expect(csv.split('\r\n')[0]).toBe('"id","title","description","kind","severity","status","createdAt","resolvedAt"')
    expect(csv).toContain('"Guardrail, loose"')
    expect(csv).toContain('"Operator said ""stop""\nnear the press."')
    expect(csv).toContain('"safety","high","open"')
    expect(csv).toContain('"2026-12-04T08:00:00.000Z",""')
  })

  it('includes only a header when the board is empty', () => {
    expect(serializeIssuesToCsv([]).split('\r\n')).toHaveLength(1)
  })
})
