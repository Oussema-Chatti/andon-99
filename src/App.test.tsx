import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import App from './App'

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
    await user.selectOptions(screen.getByLabelText(/severity/i), 'high')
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

    expect(screen.getByText('RESOLVED')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Reopen Loose guardrail' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Reopen Loose guardrail' }))

    expect(screen.getByText('OPEN')).toBeInTheDocument()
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
})
