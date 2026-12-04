import type { LineIssue } from './issue'

export const ISSUE_STORAGE_KEY = 'andon-99:issues'
const issueKinds = new Set(['safety', 'quality', 'kaizen'])
const issueSeverities = new Set(['low', 'medium', 'high'])
const issueStatuses = new Set(['open', 'resolved'])

function isLineIssue(value: unknown): value is LineIssue {
  if (typeof value !== 'object' || value === null) return false

  const issue = value as Record<string, unknown>
  return (
    typeof issue.id === 'string' &&
    typeof issue.title === 'string' &&
    typeof issue.description === 'string' &&
    typeof issue.createdAt === 'string' &&
    !Number.isNaN(Date.parse(issue.createdAt)) &&
    (issue.resolvedAt === undefined ||
      (typeof issue.resolvedAt === 'string' && !Number.isNaN(Date.parse(issue.resolvedAt)))) &&
    issueKinds.has(String(issue.kind)) &&
    issueSeverities.has(String(issue.severity)) &&
    issueStatuses.has(String(issue.status))
  )
}

type StorageReader = Pick<Storage, 'getItem'>
type StorageWriter = Pick<Storage, 'setItem'>

export function loadIssues(storage?: StorageReader): LineIssue[] {
  try {
    const saved = (storage ?? globalThis.localStorage).getItem(ISSUE_STORAGE_KEY)
    return parseStoredIssues(saved)
  } catch {
    return []
  }
}

export function parseStoredIssues(saved: string | null): LineIssue[] {
  if (!saved) return []

  try {
    const parsed: unknown = JSON.parse(saved)
    return Array.isArray(parsed) ? parsed.filter(isLineIssue) : []
  } catch {
    return []
  }
}

export function saveIssues(issues: LineIssue[], storage?: StorageWriter): void {
  try {
    const store = storage ?? globalThis.localStorage
    store.setItem(ISSUE_STORAGE_KEY, JSON.stringify(issues))
  } catch {
    // Keep the board usable when browser storage is unavailable or full.
  }
}
