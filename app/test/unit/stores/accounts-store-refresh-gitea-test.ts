import assert from 'node:assert'
import {
  after,
  afterEach,
  before,
  beforeEach,
  describe,
  it,
  mock,
  type Mock,
} from 'node:test'
import { isGiteaAccount } from '../../../src/models/account'

describe('AccountsStore — gitea persistence + refresh', () => {
  let AccountsStore: typeof import('../../../src/lib/stores/accounts-store').AccountsStore
  let fetchUserMock: Mock<(...args: any[]) => any>
  let fetchMock: Mock<typeof globalThis.fetch>

  const giteaUser = {
    login: 'amit',
    id: 1,
    full_name: 'Amit Haridas',
    avatar_url: 'https://git.example.com/avatars/1',
    email: 'amit@example.com',
  }

  const ok = (data: any) =>
    new Response(JSON.stringify(data), { status: 200 })

  const users = JSON.stringify([
    {
      token: '',
      login: 'amit',
      endpoint: 'https://git.example.com/api/v1',
      emails: [],
      avatarURL: '',
      id: 1,
      name: 'old name',
      provider: 'gitea',
    },
  ])

  const dataStore = {
    getItem: (key: string) => (key === 'users' ? users : null),
    setItem: mock.fn(),
  }

  const secureStore = {
    getItem: async () => 'tk',
    setItem: async () => {},
    deleteItem: async () => {},
  }

  before(async () => {
    fetchUserMock = mock.fn(async () => {
      throw new Error('fetchUser must not be called for gitea accounts')
    })

    const api = await import('../../../src/lib/api')
    mock.module('../../../src/lib/api', {
      namedExports: {
        ...api,
        API: { fromAccount: mock.fn() },
        fetchUser: fetchUserMock,
        getEnterpriseAPIURL: (endpoint: string) => endpoint,
        getDotComAPIEndpoint: () => 'https://api.github.com',
        getHTMLURL: (endpoint: string) => endpoint,
      },
    })

    ;({ AccountsStore } = await import(
      '../../../src/lib/stores/accounts-store'
    ))
  })

  beforeEach(() => {
    // The refresh flow runs through the real GiteaAPI client, so the profile
    // request is served from a stubbed global fetch (module-mocked exports
    // are call-only under node:test, so `new GiteaAPI()` can't be mocked).
    fetchMock = mock.method(globalThis, 'fetch', async () => ok(giteaUser))
  })

  afterEach(() => fetchMock.mock.restore())

  after(() => mock.restoreAll())

  it('restores the provider flag from storage (persistence round-trip)', async () => {
    const store = new AccountsStore(dataStore as any, secureStore as any)
    const accounts = await store.getAll()

    assert.strictEqual(accounts.length, 1)
    assert.strictEqual(isGiteaAccount(accounts[0]), true)
    assert.strictEqual(accounts[0].login, 'amit')
  })

  it('refreshes gitea accounts via GiteaAPI instead of fetchUser', async () => {
    const store = new AccountsStore(dataStore as any, secureStore as any)

    await store.refresh()

    const accounts = await store.getAll()
    assert.strictEqual(accounts.length, 1)
    assert.strictEqual(isGiteaAccount(accounts[0]), true)
    assert.strictEqual(accounts[0].name, 'Amit Haridas')

    assert.strictEqual(fetchUserMock.mock.callCount(), 0)
  })
})
