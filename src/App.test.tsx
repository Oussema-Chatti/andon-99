import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from './App'

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('Andon 99 issue intake', () => {
  it('logs a safety issue onto the line', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.type(screen.getByLabelText(/issue title/i), 'Loose guardrail')
    await user.type(
      screen.getByLabelText(/details/i),
      'Guardrail is loose beside the press line.',
    )
    await user.selectOptions(screen.getByLabelText('Category', { exact: true }), 'safety')
    await user.selectOptions(screen.getByLabelText('Severity', { exact: true }), 'high')
    await user.click(screen.getByRole('button', { name: /log issue/i }))

    expect(screen.getByRole('link', { name: /andon 99 home/i })).toBeInTheDocument()
    expect(screen.getByText('Loose guardrail')).toBeInTheDocument()
    expect(screen.getByText('OPEN')).toBeInTheDocument()
    expect(screen.getByText('HIGH')).toBeInTheDocument()
  })

  it('shows field errors instead of logging a blank issue', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.click(screen.getByRole('button', { name: /log issue/i }))

    expect(screen.getByText('Enter a short title.')).toBeInTheDocument()
    expect(
      screen.getByText('Add details so the issue can be acted on.'),
    ).toBeInTheDocument()
    expect(screen.getByText(/no issues on the line/i)).toBeInTheDocument()
  })

  it('shows the title limit as the operator types', async () => {
    const user = userEvent.setup()
    render(<App />)

    const title = screen.getByLabelText(/issue title/i)
    expect(title).toHaveAttribute('maxLength', '80')
    await user.type(title, 'Guardrail')

    expect(screen.getByText('9 / 80')).toBeInTheDocument()
  })

  it('shows the details limit as the operator types', async () => {
    const user = userEvent.setup()
    render(<App />)

    const details = screen.getByLabelText(/details/i)
    expect(details).toHaveAttribute('maxLength', '500')
    await user.type(details, 'Loose bracket')

    expect(screen.getByText('13 / 500')).toBeInTheDocument()
  })

  it('restores logged issues after a page reload', async () => {
    const user = userEvent.setup()
    const { unmount } = render(<App />)

    await user.type(screen.getByLabelText(/issue title/i), 'Loose guardrail')
    await user.type(screen.getByLabelText(/details/i), 'Beside the press line.')
    await user.click(screen.getByRole('button', { name: /log issue/i }))
    await waitFor(() => expect(localStorage.getItem('andon-99:issues')).not.toBeNull())

    unmount()
    render(<App />)

    expect(screen.getByText('Loose guardrail')).toBeInTheDocument()
    expect(screen.getByText('OPEN')).toBeInTheDocument()
  })

  it('resolves and reopens an issue on the board', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.type(screen.getByLabelText(/issue title/i), 'Loose guardrail')
    await user.type(screen.getByLabelText(/details/i), 'Beside the press line.')
    await user.click(screen.getByRole('button', { name: /log issue/i }))
    await user.click(screen.getByRole('button', { name: 'Resolve Loose guardrail' }))

    expect(document.querySelector('.resolved-time time')).toHaveAttribute('dateTime', expect.any(String))
    expect(screen.getByRole('button', { name: 'Reopen Loose guardrail' })).toBeInTheDocument()
    expect(JSON.parse(localStorage.getItem('andon-99:issues') ?? '[]')[0].resolvedAt).toBeTruthy()

    await user.click(screen.getByRole('button', { name: 'Reopen Loose guardrail' }))

    expect(screen.getByText('OPEN')).toBeInTheDocument()
    expect(JSON.parse(localStorage.getItem('andon-99:issues') ?? '[]')[0].resolvedAt).toBeUndefined()
  })

  it('filters the board by category and status', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.type(screen.getByLabelText(/issue title/i), 'Loose guardrail')
    await user.type(screen.getByLabelText(/details/i), 'Beside the press line.')
    await user.selectOptions(screen.getByLabelText(/category/i), 'safety')
    await user.click(screen.getByRole('button', { name: /log issue/i }))

    await user.type(screen.getByLabelText(/issue title/i), 'Label mismatch')
    await user.type(screen.getByLabelText(/details/i), 'The carton label does not match.')
    await user.selectOptions(screen.getByLabelText('Category', { exact: true }), 'quality')
    await user.click(screen.getByRole('button', { name: /log issue/i }))

    await user.selectOptions(screen.getByLabelText('Filter by category', { exact: true }), 'quality')

    expect(screen.getByText('Label mismatch')).toBeInTheDocument()
    expect(screen.queryByText('Loose guardrail')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Resolve Label mismatch' }))
    await user.selectOptions(screen.getByLabelText('Filter by status', { exact: true }), 'resolved')

    expect(screen.getByText('Label mismatch')).toBeInTheDocument()
  })

  it('searches issue titles and details and can clear the search', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.type(screen.getByLabelText(/issue title/i), 'Loose guardrail')
    await user.type(screen.getByLabelText(/details/i), 'Beside the press line.')
    await user.click(screen.getByRole('button', { name: /log issue/i }))

    const search = screen.getByRole('searchbox', { name: 'Search reported issues' })
    await user.type(search, 'press line')
    expect(screen.getByText('Loose guardrail')).toBeInTheDocument()

    await user.clear(search)
    await user.type(search, 'conveyor')
    expect(screen.getByText('No signals match these filters.')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'CLEAR FILTERS' }))
    expect(screen.getByText('Loose guardrail')).toBeInTheDocument()
  })

  it('sorts reported issues by severity', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.type(screen.getByLabelText(/issue title/i), 'Routine check')
    await user.type(screen.getByLabelText(/details/i), 'A low priority check.')
    await user.selectOptions(screen.getByLabelText('Severity', { exact: true }), 'low')
    await user.click(screen.getByRole('button', { name: /log issue/i }))

    await user.type(screen.getByLabelText(/issue title/i), 'Guardrail risk')
    await user.type(screen.getByLabelText(/details/i), 'An urgent safety concern.')
    await user.selectOptions(screen.getByLabelText('Severity', { exact: true }), 'high')
    await user.click(screen.getByRole('button', { name: /log issue/i }))

    await user.selectOptions(screen.getByLabelText('Sort reported issues'), 'severity')

    const cards = screen.getByRole('list', { name: 'Reported issues' }).querySelectorAll('h3')
    expect(cards[0]).toHaveTextContent('Guardrail risk')
    expect(cards[1]).toHaveTextContent('Routine check')
  })

  it('downloads a CSV export of the reported signals', async () => {
    const user = userEvent.setup()
    const createObjectURL = vi.fn(() => 'blob:andon-export')
    const revokeObjectURL = vi.fn()
    vi.stubGlobal('URL', { createObjectURL, revokeObjectURL })
    const clickLink = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    render(<App />)

    await user.type(screen.getByLabelText(/issue title/i), 'Guardrail risk')
    await user.type(screen.getByLabelText(/details/i), 'Near the press.')
    await user.click(screen.getByRole('button', { name: /log issue/i }))
    await user.click(screen.getByRole('button', { name: 'EXPORT CSV' }))

    expect(createObjectURL).toHaveBeenCalledWith(expect.any(Blob))
    expect(clickLink).toHaveBeenCalled()
    const downloadLink = clickLink.mock.contexts[0] as HTMLAnchorElement
    expect(downloadLink.download).toBe('andon-99-signals.csv')
    expect(downloadLink.href).toBe('blob:andon-export')
  })

  it('syncs signals when another tab changes browser storage', async () => {
    render(<App />)
    const otherTabIssue = {
      id: 'signal-from-other-tab',
      title: 'Guardrail reopened elsewhere',
      description: 'A second station updated this signal.',
      kind: 'safety',
      severity: 'high',
      status: 'open',
      createdAt: '2026-12-04T08:00:00.000Z',
    }

    window.dispatchEvent(new StorageEvent('storage', {
      key: 'andon-99:issues',
      newValue: JSON.stringify([otherTabIssue]),
      storageArea: window.localStorage,
    }))

    expect(await screen.findByText('Guardrail reopened elsewhere')).toBeInTheDocument()
  })

  it('edits a reported signal and persists the updated details', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.type(screen.getByLabelText(/issue title/i), 'Loose guardrail')
    await user.type(screen.getByLabelText(/details/i), 'Beside the press line.')
    await user.click(screen.getByRole('button', { name: /log issue/i }))
    await user.click(screen.getByRole('button', { name: 'Edit Loose guardrail' }))

    await user.clear(screen.getByLabelText('Edit title'))
    await user.type(screen.getByLabelText('Edit title'), 'Guardrail inspection')
    await user.selectOptions(screen.getByLabelText('Edit severity'), 'high')
    await user.click(screen.getByRole('button', { name: 'SAVE CHANGES' }))

    expect(screen.getByText('Guardrail inspection')).toBeInTheDocument()
    expect(screen.getByText('HIGH')).toBeInTheDocument()
    expect(JSON.parse(localStorage.getItem('andon-99:issues') ?? '[]')[0]).toMatchObject({
      title: 'Guardrail inspection',
      severity: 'high',
    })
  })

  it('filters the board by severity', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.type(screen.getByLabelText(/issue title/i), 'Routine check')
    await user.type(screen.getByLabelText(/details/i), 'A low priority check.')
    await user.selectOptions(screen.getByLabelText('Severity', { exact: true }), 'low')
    await user.click(screen.getByRole('button', { name: /log issue/i }))

    await user.type(screen.getByLabelText(/issue title/i), 'Guardrail risk')
    await user.type(screen.getByLabelText(/details/i), 'An urgent safety concern.')
    await user.selectOptions(screen.getByLabelText('Severity', { exact: true }), 'high')
    await user.click(screen.getByRole('button', { name: /log issue/i }))

    await user.selectOptions(screen.getByLabelText('Filter by severity'), 'high')

    expect(screen.getByText('Guardrail risk')).toBeInTheDocument()
    expect(screen.queryByText('Routine check')).not.toBeInTheDocument()
  })

  it('keeps resolved signals when cleanup is cancelled and supports undo after cleanup', async () => {
    const user = userEvent.setup()
    const confirm = vi.spyOn(window, 'confirm')
    render(<App />)

    await user.type(screen.getByLabelText(/issue title/i), 'Repaired guardrail')
    await user.type(screen.getByLabelText(/details/i), 'The bolt was tightened.')
    await user.click(screen.getByRole('button', { name: /log issue/i }))
    await user.click(screen.getByRole('button', { name: 'Resolve Repaired guardrail' }))

    confirm.mockReturnValue(false)
    await user.click(screen.getByRole('button', { name: 'CLEAR RESOLVED' }))
    expect(screen.getByText('Repaired guardrail')).toBeInTheDocument()

    confirm.mockReturnValue(true)
    await user.click(screen.getByRole('button', { name: 'CLEAR RESOLVED' }))
    expect(screen.queryByText('Repaired guardrail')).not.toBeInTheDocument()
    expect(localStorage.getItem('andon-99:issues')).toBe('[]')

    await user.click(screen.getByRole('button', { name: 'UNDO' }))
    expect(screen.getByText('Repaired guardrail')).toBeInTheDocument()
    expect(localStorage.getItem('andon-99:issues')).toContain('Repaired guardrail')
  })

  it('opens the browser print dialog for a board handover', async () => {
    const user = userEvent.setup()
    const print = vi.spyOn(window, 'print').mockImplementation(() => {})
    render(<App />)

    await user.click(screen.getByRole('button', { name: 'PRINT BOARD' }))

    expect(print).toHaveBeenCalledOnce()
  })
})
