export type IssueKind = 'safety' | 'quality' | 'kaizen'
export type IssueSeverity = 'low' | 'medium' | 'high'
export type IssueStatus = 'open' | 'resolved'

export interface IssueDraft {
  title: string
  description: string
  kind: IssueKind
  severity: IssueSeverity
}

export interface LineIssue extends IssueDraft {
  id: string
  createdAt: string
  status: IssueStatus
}

export type IssueDraftErrors = Partial<
  Record<'title' | 'description', string>
>

const TITLE_MAX_LENGTH = 80

export function validateIssueDraft(draft: IssueDraft): IssueDraftErrors {
  const errors: IssueDraftErrors = {}

  if (!draft.title.trim()) {
    errors.title = 'Enter a short title.'
  } else if (draft.title.trim().length > TITLE_MAX_LENGTH) {
    errors.title = 'Keep the title to 80 characters or fewer.'
  }

  if (!draft.description.trim()) {
    errors.description = 'Add details so the issue can be acted on.'
  }

  return errors
}
