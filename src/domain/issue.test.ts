import { describe, expect, it } from 'vitest'
import { validateIssueDraft, type IssueDraft } from './issue'

const validDraft: IssueDraft = {
  title: 'Loose guardrail near press line',
  description: 'The guardrail is loose and needs inspection.',
  kind: 'safety',
  severity: 'high',
}

describe('validateIssueDraft', () => {
  it('requires a non-blank title and description', () => {
    expect(
      validateIssueDraft({ ...validDraft, title: '   ', description: '  ' }),
    ).toEqual({
      title: 'Enter a short title.',
      description: 'Add details so the issue can be acted on.',
    })
  })

  it('rejects a title longer than 80 characters', () => {
    expect(
      validateIssueDraft({ ...validDraft, title: 'a'.repeat(81) }),
    ).toEqual({ title: 'Keep the title to 80 characters or fewer.' })
  })

  it('rejects details longer than 500 characters', () => {
    expect(
      validateIssueDraft({ ...validDraft, description: 'a'.repeat(501) }),
    ).toEqual({ description: 'Keep details to 500 characters or fewer.' })
  })

  it('accepts a complete issue draft', () => {
    expect(validateIssueDraft(validDraft)).toEqual({})
  })
})
