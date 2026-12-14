import assert from 'node:assert'
import { describe, it } from 'node:test'
import {
  Account,
  isGiteaAccount,
} from '../../../src/models/account'

const giteaAccount = () =>
  new Account(
    'amit',
    'https://git.concreteinfo.co.in/api/v1',
    'tok',
    [],
    '',
    1,
    'Amit'
  )

const giteaAccountWithProvider = () =>
  new Account(
    'amit',
    'https://git.concreteinfo.co.in/api/v1',
    'tok',
    [],
    '',
    1,
    'Amit',
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    'gitea'
  )

describe('Account provider discriminator', () => {
  it('defaults to GitHub (not Gitea) when provider is absent', () => {
    assert.strictEqual(isGiteaAccount(giteaAccount()), false)
  })

  it('marks provider=gitea accounts as Gitea', () => {
    assert.strictEqual(isGiteaAccount(giteaAccountWithProvider()), true)
  })

  it('withToken preserves provider', () => {
    const refreshed = giteaAccountWithProvider().withToken('tok2')

    assert.strictEqual(refreshed.provider, 'gitea')
    assert.strictEqual(isGiteaAccount(refreshed), true)
    assert.strictEqual(refreshed.token, 'tok2')
  })

  it('withToken on a GitHub account yields a non-gitea account', () => {
    const refreshed = giteaAccount().withToken('tok2')

    assert.strictEqual(refreshed.provider, undefined)
    assert.strictEqual(isGiteaAccount(refreshed), false)
  })
})
