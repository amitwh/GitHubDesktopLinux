import * as React from 'react'

import { Dialog, DialogError, DialogContent, DialogFooter } from '../dialog'
import { OkCancelButtonGroup } from '../dialog/ok-cancel-button-group'
import { TextBox } from '../lib/text-box'
import { PasswordTextBox } from '../lib/password-text-box'
import { Row } from '../lib/row'

interface IPatSignInProps {
  /**
   * Called when the user submits the dialog with the normalized Gitea API
   * endpoint (origin plus /api/v1) and the entered personal access token.
   *
   * Rejections are reported inline on the dialog; the dialog stays open so
   * the user can correct the values and retry.
   */
  readonly onSubmit: (endpoint: string, token: string) => Promise<void>

  /** The function to call when the user dismisses the dialog. */
  readonly onDismissed: () => void
}

interface IPatSignInState {
  readonly endpoint: string
  readonly token: string
  readonly inProgress: boolean
  readonly error: string | null
}

/**
 * Normalizes a user-entered Gitea server address into the API endpoint the
 * GiteaAPI client expects: an origin with the `/api/v1` base path and no
 * trailing slash. A scheme is defaulted to https, and an `/api/v1` suffix
 * typed by the user is kept instead of being appended twice.
 */
export function normalizeGiteaEndpoint(input: string): string {
  let url = input.trim()

  if (!/^https?:\/\//i.test(url)) {
    url = `https://${url}`
  }

  url = url.replace(/\/+$/, '')

  if (!/\/api\/v1$/i.test(url)) {
    url = `${url}/api/v1`
  }

  return url
}

/** The dialog used to sign in to a Gitea server with a personal access token. */
export class PatSignIn extends React.Component<
  IPatSignInProps,
  IPatSignInState
> {
  public constructor(props: IPatSignInProps) {
    super(props)

    this.state = {
      endpoint: '',
      token: '',
      inProgress: false,
      error: null,
    }
  }

  public render() {
    const disabled =
      this.state.endpoint.trim().length === 0 ||
      this.state.token.length === 0 ||
      this.state.inProgress

    return (
      <Dialog
        id="gitea-sign-in"
        title="Sign in to Gitea"
        onSubmit={this.onSubmit}
        onDismissed={this.props.onDismissed}
        loading={this.state.inProgress}
        disabled={this.state.inProgress}
      >
        {this.state.error !== null && (
          <DialogError>{this.state.error}</DialogError>
        )}

        <DialogContent>
          <p>
            Enter the address of your Gitea server and a personal access token
            (PAT) with read access to your account and repositories.
          </p>

          <Row>
            <TextBox
              label="Server address"
              placeholder="https://gitea.example.com"
              value={this.state.endpoint}
              onValueChanged={this.onEndpointChange}
            />
          </Row>

          <Row>
            <PasswordTextBox
              label="Personal access token"
              value={this.state.token}
              onValueChanged={this.onTokenChange}
            />
          </Row>
        </DialogContent>

        <DialogFooter>
          <OkCancelButtonGroup
            okButtonText="Sign In"
            okButtonDisabled={disabled}
          />
        </DialogFooter>
      </Dialog>
    )
  }

  private onEndpointChange = (value: string) => {
    this.setState({ endpoint: value, error: null })
  }

  private onTokenChange = (value: string) => {
    this.setState({ token: value, error: null })
  }

  private onSubmit = async () => {
    const endpoint = normalizeGiteaEndpoint(this.state.endpoint)
    const { token } = this.state

    this.setState({ inProgress: true, error: null })

    try {
      // On success the dispatcher closes this popup; the dialog does not
      // dismiss itself.
      await this.props.onSubmit(endpoint, token)
    } catch (e) {
      this.setState({
        error: e instanceof Error ? e.message : 'Sign in failed',
        inProgress: false,
      })
    }
  }
}
