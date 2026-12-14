import assert from 'node:assert'
import { after, before, describe, it, mock } from 'node:test'
import { AccountsStore } from '../../../src/lib/stores/accounts-store'
import { Account } from '../../../src/models/account'

describe('ApiRepositoriesStore — gitea dispatch', () => {
  let ApiRepositoriesStore: typeof import('../../../src/lib/stores/api-repositories-store').ApiRepositoriesStore
  let giteaFromAccountMock: ReturnType<typeof mock.fn>
  let apiFromAccountMock: ReturnType<typeof mock.fn>

  const dataStore = {
    getItem: (key: string) => (key === 'users' ? '' : null),
    setItem: () => {},
  }

  const secureStore = {
    getItem: async () => 'tk',
    setItem: async () => {},
    deleteItem: async () => {},
  }

  const giteaAccount = new Account(
    'amit',
    'https://git.example.com/api/v1',
    'tk',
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

  before(async () => {
    giteaFromAccountMock = mock.fn(() => ({
      streamUserRepositories: async (
        onPage: (page: ReadonlyArray<any>) => void
      ) => {
        onPage([
          { name: 'one', clone_url: 'https://git.example.com/amit/one.git' },
          { name: 'two', clone_url: 'https://git.example.com/amit/two.git' },
        ])
      },
    }))
    apiFromAccountMock = mock.fn()

    mock.module('../../../src/lib/gitea', {
      namedExports: { GiteaAPI: { fromAccount: giteaFromAccountMock } },
    })

    const api = await import('../../../src/lib/api')
    mock.module('../../../src/lib/api', {
      namedExports: {
        ...api,
        API: { fromAccount: apiFromAccountMock },
        fetchUser: mock.fn(),
        getEnterpriseAPIURL: (endpoint: string) => endpoint,
        getDotComAPIEndpoint: () => 'https://api.github.com',
        getHTMLURL: (endpoint: string) => endpoint,
      },
    })

    ;({ ApiRepositoriesStore } = await import(
      '../../../src/lib/stores/api-repositories-store'
    ))
  })

  after(() => mock.restoreAll())

  it('loads repositories through GiteaAPI for gitea accounts', async () => {
    const accountsStore = new AccountsStore(
      dataStore as any,
      secureStore as any
    )
    const store = new ApiRepositoriesStore(accountsStore)

    await store.loadRepositories(giteaAccount)

    assert.ok(giteaFromAccountMock.mock.callCount() >= 1)
    assert.strictEqual(apiFromAccountMock.mock.callCount(), 0)

    const state = store.getState().get(giteaAccount)
    assert.strictEqual(state?.loading, false)
    assert.strictEqual(state?.repositories.length, 2)
    assert.strictEqual(
      state?.repositories[0].clone_url,
      'https://git.example.com/amit/one.git'
    )
  })
})
