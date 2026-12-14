import assert from 'node:assert'
import { afterEach, beforeEach, describe, it, mock, type Mock } from 'node:test'
import { GiteaAPI, mapGiteaRepository } from '../../../src/lib/gitea'

const endpoint = 'https://git.example.com/api/v1'

const giteaUser = {
  login: 'amit',
  id: 1,
  full_name: 'Amit Haridas',
  avatar_url: 'https://git.example.com/avatars/1',
  email: 'amit@example.com',
}

const giteaRepo = {
  name: 'demo',
  full_name: 'amit/demo',
  clone_url: 'https://git.example.com/amit/demo.git',
  html_url: 'https://git.example.com/amit/demo',
  private: false,
  fork: false,
  description: 'a demo repo',
  default_branch: 'main',
  archived: false,
  owner: { login: 'amit', id: 1, avatar_url: '' },
}

const ok = (data: any) =>
  new Response(JSON.stringify(data), { status: 200 })

describe('GiteaAPI', () => {
  let fetchMock: Mock<typeof globalThis.fetch>

  // node:test's mockImplementationOnce replaces rather than queues, so
  // sequential responses are served from this FIFO instead (mirroring the
  // jest mockResolvedValueOnce chains this test was ported from).
  const queuedResponses: any[] = []
  const enqueue = (response: any) => queuedResponses.push(response)

  beforeEach(() => {
    queuedResponses.length = 0
    fetchMock = mock.method(globalThis, 'fetch', async () =>
      queuedResponses.length > 0
        ? queuedResponses.shift()
        : new Response(null, { status: 500 })
    )
  })

  afterEach(() => fetchMock.mock.restore())

  describe('fetchGiteaUser', () => {
    it('GETs /user with token auth', async () => {
      enqueue(ok(giteaUser))

      const user = await new GiteaAPI(endpoint, 'tok').fetchGiteaUser()

      assert.deepStrictEqual(fetchMock.mock.calls[0].arguments, [
        `${endpoint}/user`,
        { headers: { Authorization: 'token tok' } },
      ])
      assert.strictEqual(user.login, 'amit')
      assert.strictEqual(user.full_name, 'Amit Haridas')
    })

    it('throws with the status code on non-ok responses', async () => {
      enqueue(new Response(null, { status: 401 }))

      await assert.rejects(
        new GiteaAPI(endpoint, 'tok').fetchGiteaUser(),
        /401/
      )
    })
  })

  describe('streamUserRepositories', () => {
    it('pages until a short page and maps each page', async () => {
      const fullPage = Array.from({ length: 50 }, (_, i) => ({
        ...giteaRepo,
        name: `repo-${i}`,
        full_name: `amit/repo-${i}`,
      }))
      enqueue(ok(fullPage))
      enqueue(ok([giteaRepo]))

      const pages = new Array<ReadonlyArray<any>>()
      await new GiteaAPI(endpoint, 'tok').streamUserRepositories(page =>
        pages.push(page as ReadonlyArray<any>)
      )

      assert.strictEqual(pages.length, 2)
      assert.strictEqual(pages[0].length, 50)
      assert.strictEqual(pages[1].length, 1)
      assert.deepStrictEqual(fetchMock.mock.calls[0].arguments, [
        `${endpoint}/user/repos?limit=50&page=1`,
        { headers: { Authorization: 'token tok' } },
      ])
      assert.deepStrictEqual(fetchMock.mock.calls[1].arguments, [
        `${endpoint}/user/repos?limit=50&page=2`,
        { headers: { Authorization: 'token tok' } },
      ])
    })

    it('stops after the first short page without requesting another', async () => {
      enqueue(ok([giteaRepo]))

      const pages = new Array<ReadonlyArray<any>>()
      await new GiteaAPI(endpoint, 'tok').streamUserRepositories(page =>
        pages.push(page as ReadonlyArray<any>)
      )

      assert.strictEqual(pages.length, 1)
      assert.strictEqual(fetchMock.mock.callCount(), 1)
    })
  })

  describe('mapGiteaRepository', () => {
    it('maps GitHub-compatible fields', () => {
      const mapped = mapGiteaRepository(giteaRepo)

      assert.strictEqual(mapped.name, 'demo')
      assert.ok(mapped.clone_url.includes('demo.git'))
      assert.strictEqual(mapped.html_url, 'https://git.example.com/amit/demo')
      assert.strictEqual(mapped.private, false)
      assert.strictEqual((mapped as any).owner.login, 'amit')
      assert.strictEqual((mapped as any).default_branch, 'main')
    })
  })
})
