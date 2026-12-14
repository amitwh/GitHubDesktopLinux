import assert from 'node:assert'
import { afterEach, beforeEach, describe, it } from 'node:test'
import * as React from 'react'

import { PatSignIn } from '../../../../src/ui/gitea/pat-sign-in'
import { render, screen, fireEvent, waitFor } from '../../../helpers/ui/render'

let restoreIpcSend: (() => void) | null = null

async function patchIpcSend() {
  const electron = await import('electron')
  const previousSend = electron.ipcRenderer.send
  electron.ipcRenderer.send = () => {}
  restoreIpcSend = () => {
    electron.ipcRenderer.send = previousSend
    restoreIpcSend = null
  }
}

afterEach(() => {
  if (restoreIpcSend !== null) {
    restoreIpcSend()
  }
})

describe('PatSignIn', () => {
  beforeEach(async () => {
    await patchIpcSend()
  })

  const fillIn = (endpoint: string, token: string) => {
    fireEvent.change(screen.getByLabelText('Server address'), {
      target: { value: endpoint },
    })
    fireEvent.change(screen.getByLabelText('Personal access token'), {
      target: { value: token },
    })
  }

  it('renders the endpoint and token fields', () => {
    render(<PatSignIn onSubmit={async () => {}} onDismissed={() => {}} />)

    assert.ok(screen.getByLabelText('Server address') !== null)
    assert.ok(screen.getByLabelText('Personal access token') !== null)
  })

  it('disables the Sign In button until both fields are non-empty', () => {
    render(<PatSignIn onSubmit={async () => {}} onDismissed={() => {}} />)

    // The app's Button component signals the disabled state via
    // aria-disabled rather than the disabled attribute.
    const okButton = screen.getByText('Sign In') as HTMLButtonElement

    assert.strictEqual(okButton.getAttribute('aria-disabled'), 'true')

    fireEvent.change(screen.getByLabelText('Server address'), {
      target: { value: 'https://gitea.example.com' },
    })

    assert.strictEqual(okButton.getAttribute('aria-disabled'), 'true')

    fireEvent.change(screen.getByLabelText('Personal access token'), {
      target: { value: 'tok' },
    })

    assert.strictEqual(okButton.getAttribute('aria-disabled'), null)
  })

  it('calls onSubmit with the normalized endpoint and token', async () => {
    const submissions: Array<{ endpoint: string; token: string }> = []
    const onSubmit = async (endpoint: string, token: string) => {
      submissions.push({ endpoint, token })
    }

    render(<PatSignIn onSubmit={onSubmit} onDismissed={() => {}} />)

    // The user enters a bare origin; the dialog is expected to hand the
    // dispatcher an API endpoint (scheme defaulted, /api/v1 base path added).
    fillIn('git.example.com', 'tok')

    const okButton = screen.getByText('Sign In') as HTMLButtonElement
    fireEvent.click(okButton)

    await waitFor(() => assert.strictEqual(submissions.length, 1))

    assert.deepStrictEqual(submissions[0], {
      endpoint: 'https://git.example.com/api/v1',
      token: 'tok',
    })
  })

  it('shows the failure reason inline when onSubmit rejects', async () => {
    const onSubmit = async () => {
      throw new Error('Gitea API request failed (401) for /user')
    }

    render(<PatSignIn onSubmit={onSubmit} onDismissed={() => {}} />)

    fillIn('https://gitea.example.com', 'bad-token')

    fireEvent.click(screen.getByText('Sign In'))

    await waitFor(() =>
      assert.ok(screen.getByText(/Gitea API request failed \(401\)/) !== null)
    )

    // The dialog stays open with the Sign In button re-enabled so the user
    // can correct the token and retry.
    const okButton = screen.getByText('Sign In') as HTMLButtonElement
    assert.strictEqual(okButton.getAttribute('aria-disabled'), null)
  })
})
