import { useEffect, useState, type FormEvent } from 'react'
import {
  validateIssueDraft,
  type IssueDraft,
  type IssueDraftErrors,
  type LineIssue,
} from './domain/issue'
import { ISSUE_STORAGE_KEY, loadIssues, parseStoredIssues, saveIssues } from './domain/issue-storage'
import { serializeIssuesToCsv } from './domain/issue-export'
import './App.css'
import './andon.css'
import './print.css'

const emptyDraft: IssueDraft = {
  title: '',
  description: '',
  kind: 'safety',
  severity: 'medium',
}

const kindLabels: Record<IssueDraft['kind'], string> = {
  safety: 'Safety',
  quality: 'Quality',
  kaizen: 'Kaizen idea',
}

function App() {
  const [draft, setDraft] = useState<IssueDraft>(emptyDraft)
  const [errors, setErrors] = useState<IssueDraftErrors>({})
  const [editingIssueId, setEditingIssueId] = useState<string | null>(null)
  const [editDraft, setEditDraft] = useState<IssueDraft>(emptyDraft)
  const [editErrors, setEditErrors] = useState<IssueDraftErrors>({})
  const [recentlyRemovedIssues, setRecentlyRemovedIssues] = useState<LineIssue[]>([])
  const [issues, setIssues] = useState<LineIssue[]>(loadIssues)
  const [kindFilter, setKindFilter] = useState<IssueDraft['kind'] | 'all'>('all')
  const [statusFilter, setStatusFilter] = useState<LineIssue['status'] | 'all'>('all')
  const [severityFilter, setSeverityFilter] = useState<IssueDraft['severity'] | 'all'>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest' | 'severity'>('newest')
  const openIssuesCount = issues.filter((issue) => issue.status === 'open').length
  const resolvedIssuesCount = issues.length - openIssuesCount
  const highPriorityCount = issues.filter(
    (issue) => issue.status === 'open' && issue.severity === 'high',
  ).length
  const visibleIssues = issues.filter(
    (issue) =>
      (kindFilter === 'all' || issue.kind === kindFilter) &&
      (statusFilter === 'all' || issue.status === statusFilter) &&
      (severityFilter === 'all' || issue.severity === severityFilter) &&
      `${issue.title} ${issue.description}`.toLocaleLowerCase().includes(searchQuery.trim().toLocaleLowerCase()),
  ).sort((left, right) => {
    if (sortOrder === 'severity') {
      const severityRank = { high: 0, medium: 1, low: 2 }
      return severityRank[left.severity] - severityRank[right.severity]
    }

    const timeDifference = Date.parse(left.createdAt) - Date.parse(right.createdAt)
    return sortOrder === 'newest' ? -timeDifference : timeDifference
  })

  useEffect(() => {
    saveIssues(issues)
  }, [issues])

  useEffect(() => {
    function syncIssues(event: StorageEvent) {
      if (event.key !== null && event.key !== ISSUE_STORAGE_KEY) return
      if (event.storageArea !== window.localStorage) return

      setIssues(parseStoredIssues(event.newValue))
    }

    window.addEventListener('storage', syncIssues)
    return () => window.removeEventListener('storage', syncIssues)
  }, [])

  useEffect(() => {
    if (recentlyRemovedIssues.length === 0) return

    const timeoutId = window.setTimeout(() => setRecentlyRemovedIssues([]), 5000)
    return () => window.clearTimeout(timeoutId)
  }, [recentlyRemovedIssues])

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const nextErrors = validateIssueDraft(draft)
    setErrors(nextErrors)

    if (Object.keys(nextErrors).length > 0) return

    const issue: LineIssue = {
      ...draft,
      title: draft.title.trim(),
      description: draft.description.trim(),
      id: globalThis.crypto.randomUUID(),
      createdAt: new Date().toISOString(),
      status: 'open',
    }

    setIssues((current) => [issue, ...current])
    setDraft(emptyDraft)
    setErrors({})
  }

  function toggleIssueStatus(issueId: string) {
    setIssues((current) =>
      current.map((issue) =>
        issue.id === issueId
          ? {
              ...issue,
              status: issue.status === 'open' ? 'resolved' : 'open',
              resolvedAt: issue.status === 'open' ? new Date().toISOString() : undefined,
            }
          : issue,
      ),
    )
  }

  function startEditing(issue: LineIssue) {
    setEditingIssueId(issue.id)
    setEditDraft({
      title: issue.title,
      description: issue.description,
      kind: issue.kind,
      severity: issue.severity,
    })
    setEditErrors({})
  }

  function saveEditedIssue(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const nextErrors = validateIssueDraft(editDraft)
    setEditErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0 || !editingIssueId) return

    setIssues((current) => current.map((issue) =>
      issue.id === editingIssueId
        ? { ...issue, ...editDraft, title: editDraft.title.trim(), description: editDraft.description.trim() }
        : issue,
    ))
    setEditingIssueId(null)
    setEditErrors({})
  }

  function clearResolvedIssues() {
    const shouldClear = window.confirm('Remove all resolved signals? You can undo for 5 seconds.')
    if (!shouldClear) return

    const resolvedIssues = issues.filter((issue) => issue.status === 'resolved')
    setRecentlyRemovedIssues(resolvedIssues)
    setIssues((current) => current.filter((issue) => issue.status !== 'resolved'))
  }

  function undoClearResolvedIssues() {
    setIssues((current) => [...recentlyRemovedIssues, ...current])
    setRecentlyRemovedIssues([])
  }

  function exportIssues() {
    const file = new Blob([serializeIssuesToCsv(issues)], { type: 'text/csv;charset=utf-8' })
    const fileUrl = URL.createObjectURL(file)
    const link = document.createElement('a')
    link.href = fileUrl
    link.download = 'andon-99-signals.csv'
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(fileUrl), 0)
  }

  function printBoard() {
    window.print()
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="#top" aria-label="Andon 99 home">
          <span className="brand-mark" aria-hidden="true">A</span>
          <span>ANDON<span className="brand-year">’99</span></span>
        </a>
        <div className="topbar-meta">
          <span className="topbar-tag">TPS / NIGHT SHIFT</span>
          <span className="connection-status"><span className="live-dot" /> LINE 01 READY</span>
        </div>
      </header>

      <main id="top">
        <section className="intro" aria-labelledby="page-title">
          <div className="intro-copy">
            <p className="eyebrow"><span className="eyebrow-square" /> SAFETY · QUALITY · KAIZEN</p>
            <h1 id="page-title">Signal the line.<br /><span>Fix it fast.</span></h1>
            <p className="intro-description">
              A small signal now prevents a bigger stop later. Log a hazard,
              quality defect, or improvement idea for the next shift.
            </p>
          </div>
          <div className="shift-stamp" aria-label="Shift 01, December 3, 1999">
            <span className="stamp-top">FACTORY TERMINAL</span>
            <strong>SHIFT<br />01</strong>
            <span className="stamp-bottom">EST. ’99 · NO. 01</span>
          </div>
        </section>

        <section className="metrics" aria-label="Line summary">
          <article className="metric-card metric-open">
            <span className="metric-label">OPEN SIGNALS</span>
            <strong>{String(openIssuesCount).padStart(2, '0')}</strong>
            <span className="metric-note">waiting for action</span>
          </article>
          <article className="metric-card metric-high">
            <span className="metric-label">HIGH PRIORITY</span>
            <strong>{String(highPriorityCount).padStart(2, '0')}</strong>
            <span className="metric-note">check these first</span>
          </article>
          <article className="metric-card metric-kaizen">
            <span className="metric-label">SHIFT PRINCIPLE</span>
            <strong className="metric-word">KAIZEN</strong>
            <span className="metric-note">one better step at a time</span>
          </article>
        </section>

        <section className="workbench" aria-label="Issue workbench">
          <section className="panel intake-panel" aria-labelledby="intake-title">
            <div className="panel-heading">
              <div>
                <p className="panel-kicker">01 / NEW SIGNAL</p>
                <h2 id="intake-title">Log an issue</h2>
              </div>
              <span className="panel-icon" aria-hidden="true">+</span>
            </div>

            <form onSubmit={handleSubmit} noValidate>
              <div className="field-group">
                <label htmlFor="issue-title">Issue title</label>
                <input
                  id="issue-title"
                  name="title"
                  type="text"
                  maxLength={80}
                  placeholder="e.g. Loose guardrail near press"
                  value={draft.title}
                  aria-required="true"
                  aria-invalid={Boolean(errors.title)}
                  aria-describedby={errors.title ? 'title-error' : 'title-count'}
                  onChange={(event) => setDraft({ ...draft, title: event.target.value })}
                />
                {errors.title && <p className="field-error" id="title-error" role="alert">{errors.title}</p>}
                {!errors.title && <p className="field-count" id="title-count" aria-live="polite">{draft.title.length} / 80</p>}
              </div>

              <div className="field-group">
                <label htmlFor="issue-details">Details</label>
                <textarea
                  id="issue-details"
                  name="description"
                  rows={4}
                  maxLength={500}
                  placeholder="What happened? Where should the team look?"
                  value={draft.description}
                  aria-required="true"
                  aria-invalid={Boolean(errors.description)}
                  aria-describedby={errors.description ? 'details-error' : 'details-count'}
                  onChange={(event) => setDraft({ ...draft, description: event.target.value })}
                />
                {errors.description && <p className="field-error" id="details-error" role="alert">{errors.description}</p>}
                {!errors.description && <p className="field-count" id="details-count" aria-live="polite">{draft.description.length} / 500</p>}
              </div>

              <div className="field-row">
                <div className="field-group">
                  <label htmlFor="issue-category">Category</label>
                  <select
                    id="issue-category"
                    name="kind"
                    value={draft.kind}
                    onChange={(event) => setDraft({ ...draft, kind: event.target.value as IssueDraft['kind'] })}
                  >
                    <option value="safety">Safety</option>
                    <option value="quality">Quality</option>
                    <option value="kaizen">Kaizen idea</option>
                  </select>
                </div>
                <div className="field-group">
                  <label htmlFor="issue-severity">Severity</label>
                  <select
                    id="issue-severity"
                    name="severity"
                    value={draft.severity}
                    onChange={(event) => setDraft({ ...draft, severity: event.target.value as IssueDraft['severity'] })}
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                  </select>
                </div>
              </div>

              <button className="submit-button" type="submit">
                <span>LOG ISSUE</span><span className="button-arrow" aria-hidden="true">↗</span>
              </button>
              <p className="form-footnote">A clear signal helps the whole line.</p>
            </form>
          </section>

          <section className="panel board-panel" aria-labelledby="board-title">
            <div className="panel-heading board-heading">
              <div>
                <p className="panel-kicker">02 / ANDON BOARD</p>
                <h2 id="board-title">Signals from the line</h2>
              </div>
              <div className="board-actions">
                <button className="export-button" type="button" onClick={printBoard}>
                  PRINT BOARD
                </button>
                {resolvedIssuesCount > 0 && (
                  <button className="clear-resolved-button" type="button" onClick={clearResolvedIssues}>
                    CLEAR RESOLVED
                  </button>
                )}
                <button className="export-button" type="button" onClick={exportIssues}>
                  EXPORT CSV
                </button>
                <span className="board-count">{String(issues.length).padStart(2, '0')} TOTAL</span>
              </div>
            </div>

            {recentlyRemovedIssues.length > 0 && (
              <div className="undo-notice" role="status">
                <span>{recentlyRemovedIssues.length} resolved {recentlyRemovedIssues.length === 1 ? 'signal' : 'signals'} removed.</span>
                <button type="button" onClick={undoClearResolvedIssues}>UNDO</button>
              </div>
            )}

            {issues.length > 0 && (
              <div className="board-filters" aria-label="Filter reported issues">
                <label className="visually-hidden" htmlFor="filter-category">Filter by category</label>
                <select
                  id="filter-category"
                  aria-label="Filter by category"
                  value={kindFilter}
                  onChange={(event) => setKindFilter(event.target.value as IssueDraft['kind'] | 'all')}
                >
                  <option value="all">All categories</option>
                  <option value="safety">Safety</option>
                  <option value="quality">Quality</option>
                  <option value="kaizen">Kaizen idea</option>
                </select>
                <label className="visually-hidden" htmlFor="filter-status">Filter by status</label>
                <select
                  id="filter-status"
                  aria-label="Filter by status"
                  value={statusFilter}
                  onChange={(event) => setStatusFilter(event.target.value as LineIssue['status'] | 'all')}
                >
                  <option value="open">Open only</option>
                  <option value="resolved">Resolved only</option>
                  <option value="all">All statuses</option>
                </select>
                <label className="visually-hidden" htmlFor="filter-severity">Filter by severity</label>
                <select
                  id="filter-severity"
                  aria-label="Filter by severity"
                  value={severityFilter}
                  onChange={(event) => setSeverityFilter(event.target.value as IssueDraft['severity'] | 'all')}
                >
                  <option value="all">All severities</option>
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </select>
                <label className="visually-hidden" htmlFor="filter-search">Search reported issues</label>
                <input
                  id="filter-search"
                  type="search"
                  aria-label="Search reported issues"
                  placeholder="Search signals"
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                />
                <label className="visually-hidden" htmlFor="sort-issues">Sort reported issues</label>
                <select
                  id="sort-issues"
                  aria-label="Sort reported issues"
                  value={sortOrder}
                  onChange={(event) => setSortOrder(event.target.value as typeof sortOrder)}
                >
                  <option value="newest">Newest first</option>
                  <option value="oldest">Oldest first</option>
                  <option value="severity">Highest severity</option>
                </select>
              </div>
            )}

            {issues.length === 0 ? (
              <div className="empty-state">
                <div className="empty-signal" aria-hidden="true"><span /></div>
                <p className="empty-title">No issues on the line.</p>
                <p className="empty-copy">That’s good news. If you spot a risk, raise the signal here.</p>
                <span className="empty-caption">SYSTEM STANDING BY</span>
              </div>
            ) : visibleIssues.length === 0 ? (
              <div className="empty-filter-state" role="status">
                <p>No signals match these filters.</p>
                <button
                  type="button"
                  onClick={() => {
                    setKindFilter('all')
                    setStatusFilter('all')
                    setSeverityFilter('all')
                    setSearchQuery('')
                  }}
                >
                  CLEAR FILTERS
                </button>
              </div>
            ) : (
              <ul className="issue-list" aria-label="Reported issues">
                {visibleIssues.map((issue) => (
                  <li className={`issue-card severity-${issue.severity}${issue.status === 'resolved' ? ' issue-resolved' : ''}`} key={issue.id}>
                    <div className="issue-card-top">
                      <button
                        className={`issue-status${issue.status === 'resolved' ? ' issue-status-resolved' : ''}`}
                        type="button"
                        aria-label={`${issue.status === 'open' ? 'Resolve' : 'Reopen'} ${issue.title}`}
                        onClick={() => toggleIssueStatus(issue.id)}
                      >
                        <span className="status-dot" /> {issue.status.toUpperCase()}
                      </button>
                      <span className={`severity-label severity-label-${issue.severity}`}>{issue.severity.toUpperCase()}</span>
                    </div>
                    {editingIssueId === issue.id ? (
                      <form className="issue-edit-form" onSubmit={saveEditedIssue} noValidate>
                        <div className="field-group">
                          <label htmlFor={`edit-title-${issue.id}`}>Edit title</label>
                          <input
                            id={`edit-title-${issue.id}`}
                            maxLength={80}
                            value={editDraft.title}
                            aria-invalid={Boolean(editErrors.title)}
                            onChange={(event) => setEditDraft({ ...editDraft, title: event.target.value })}
                          />
                          {editErrors.title && <p className="field-error" role="alert">{editErrors.title}</p>}
                        </div>
                        <div className="field-group">
                          <label htmlFor={`edit-details-${issue.id}`}>Edit details</label>
                          <textarea
                            id={`edit-details-${issue.id}`}
                            rows={3}
                            maxLength={500}
                            value={editDraft.description}
                            aria-invalid={Boolean(editErrors.description)}
                            onChange={(event) => setEditDraft({ ...editDraft, description: event.target.value })}
                          />
                          {editErrors.description && <p className="field-error" role="alert">{editErrors.description}</p>}
                          {!editErrors.description && <p className="field-count">{editDraft.description.length} / 500</p>}
                        </div>
                        <div className="field-row">
                          <div className="field-group">
                            <label htmlFor={`edit-category-${issue.id}`}>Edit category</label>
                            <select
                              id={`edit-category-${issue.id}`}
                              value={editDraft.kind}
                              onChange={(event) => setEditDraft({ ...editDraft, kind: event.target.value as IssueDraft['kind'] })}
                            >
                              <option value="safety">Safety</option>
                              <option value="quality">Quality</option>
                              <option value="kaizen">Kaizen idea</option>
                            </select>
                          </div>
                          <div className="field-group">
                            <label htmlFor={`edit-severity-${issue.id}`}>Edit severity</label>
                            <select
                              id={`edit-severity-${issue.id}`}
                              value={editDraft.severity}
                              onChange={(event) => setEditDraft({ ...editDraft, severity: event.target.value as IssueDraft['severity'] })}
                            >
                              <option value="low">Low</option>
                              <option value="medium">Medium</option>
                              <option value="high">High</option>
                            </select>
                          </div>
                        </div>
                        <div className="issue-edit-actions">
                          <button className="issue-action-button" type="submit">SAVE CHANGES</button>
                          <button className="issue-action-button" type="button" onClick={() => setEditingIssueId(null)}>CANCEL</button>
                        </div>
                      </form>
                    ) : (
                      <>
                        <h3>{issue.title}</h3>
                        <p className="issue-description">{issue.description}</p>
                      </>
                    )}
                    <div className="issue-card-bottom">
                      <span className="category-tag">{kindLabels[issue.kind]}</span>
                      <time dateTime={issue.createdAt}>{new Date(issue.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</time>
                    </div>
                    {issue.status === 'resolved' && issue.resolvedAt && (
                      <p className="resolved-time">
                        RESOLVED <time dateTime={issue.resolvedAt}>{new Date(issue.resolvedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</time>
                      </p>
                    )}
                    {editingIssueId !== issue.id && (
                      <button className="issue-action-button" type="button" aria-label={`Edit ${issue.title}`} onClick={() => startEditing(issue)}>
                        EDIT SIGNAL
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </section>
      </main>

      <footer className="app-footer">
        <span>ANDON ’99 <span className="footer-divider">/</span> KEEP THE LINE SAFE</span>
        <span className="footer-time">A BETTER SHIFT STARTS WITH A SIGNAL</span>
      </footer>
    </div>
  )
}

export default App
