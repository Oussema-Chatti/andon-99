import { afterEach, describe, expect, it } from 'vitest'
import { loadIssues, parseStoredIssues, saveIssues } from './issue-storage'
import type { LineIssue } from './issue'

const sampleIssue: LineIssue = {
  id: 'signal-1',
  title: 'Loose guardrail',
  description: 'Beside the press line.',
  kind: 'safety',
  severity: 'high',
  createdAt: '1999-12-03T20:00:00.000Z',
  status: 'open',
}

afterEach(() => localStorage.clear())

describe('issue storage', () => {
  it('saves and restores valid issues', () => {
    saveIssues([sampleIssue])

    expect(loadIssues()).toEqual([sampleIssue])
  })

  it('ignores malformed saved data', () => {
    localStorage.setItem('andon-99:issues', JSON.stringify([sampleIssue, { id: 'bad' }]))

    expect(loadIssues()).toEqual([sampleIssue])
  })

  it('recovers from invalid JSON', () => {
    localStorage.setItem('andon-99:issues', '{broken')

    expect(loadIssues()).toEqual([])
  })

  it('parses valid data from another open tab', () => {
    expect(parseStoredIssues(JSON.stringify([sampleIssue]))).toEqual([sampleIssue])
    expect(parseStoredIssues(null)).toEqual([])
  })
})
