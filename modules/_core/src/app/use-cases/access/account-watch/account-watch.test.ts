import { MutationObserver, onlineManager } from '@tanstack/react-query'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApiClient } from '../../_shared/api-client'
import { ApiError } from '../../_shared/api-error/api-error'
import { createQueryClient } from '../../_shared/query-client/query-client'
import { meQueryOptions, replaceSession } from '../me.hook'
import { watchAccount } from './account-watch'

const ANA = { id: 'u1', email: 'ana@example.com', name: 'Ana' }
const LUIS = { id: 'u2', email: 'luis@example.com', name: 'Luis' }

const stops: (() => void)[] = []
afterEach(() => {
  for (const stop of stops.splice(0)) stop()
  onlineManager.setOnline(true)
  vi.useRealTimers()
})

// A tab of Ana's; `session` is who the browser's cookie says, and `answer` holds the question until it is released.
async function tabOfAna() {
  const session: { me: typeof ANA | null; answer: Promise<void>; asked: number } = {
    me: ANA,
    answer: Promise.resolve(),
    asked: 0,
  }
  const queryClient = createQueryClient({ retry: false })
  const client = createApiClient({
    baseUrl: 'https://app.test',
    clientVersion: 'test',
    fetch: async () => {
      session.asked++
      await session.answer

      return session.me ? Response.json(session.me) : new Response(null, { status: 401 })
    },
  })
  const onChanged = vi.fn(async (_me: { id: string; email: string }) => {})
  const { check, stop } = watchAccount({ client, queryClient, onChanged })
  stops.push(stop)
  await queryClient.fetchQuery(meQueryOptions(client))
  const ask = () => queryClient.fetchQuery(meQueryOptions(client))
  const save = vi.fn(async () => 'saved')
  const mutate = () => new MutationObserver(queryClient, { mutationFn: save }).mutate()

  return { session, queryClient, onChanged, check, ask, save, mutate }
}

const aMoment = () => new Promise((resolve) => setTimeout(resolve, 20))

describe('the account of a tab', () => {
  it('@id:access-778-3 another account is told once, with who it is', async () => {
    const { session, check, onChanged } = await tabOfAna()
    session.me = LUIS

    check()

    await vi.waitFor(() => expect(onChanged).toHaveBeenCalledTimes(1))
    expect(onChanged.mock.calls[0]?.[0]).toMatchObject({ id: 'u2', email: 'luis@example.com' })
    check()
    await aMoment()
    expect(onChanged).toHaveBeenCalledTimes(1)
  })

  it('@id:access-778-4 the same account tells nothing', async () => {
    const { check, onChanged, session } = await tabOfAna()

    check()
    await aMoment()

    expect(session.asked).toBe(2)
    expect(onChanged).not.toHaveBeenCalled()
  })

  it('no session tells nothing, and another account that comes later is still another one', async () => {
    const { session, check, onChanged } = await tabOfAna()
    session.me = null
    check()
    await aMoment()
    expect(onChanged).not.toHaveBeenCalled()

    session.me = LUIS
    check()

    await vi.waitFor(() => expect(onChanged).toHaveBeenCalledTimes(1))
  })

  it('it is told too when the answer comes from any other read of who is signed in', async () => {
    const { session, ask, onChanged } = await tabOfAna()
    session.me = LUIS

    await ask()

    await vi.waitFor(() => expect(onChanged).toHaveBeenCalledTimes(1))
  })

  it('signing out and in with another account in this same tab tells nothing', async () => {
    const { session, queryClient, check, onChanged } = await tabOfAna()
    await replaceSession(queryClient, null)
    session.me = LUIS
    await replaceSession(queryClient, LUIS)

    check()
    await aMoment()

    expect(onChanged).not.toHaveBeenCalled()
  })

  it('@id:access-778-3 a change sent while it asks is never saved in the other account', async () => {
    const { session, check, save, mutate, onChanged } = await tabOfAna()
    let release = () => {}
    session.answer = new Promise((resolve) => {
      release = resolve
    })
    session.me = LUIS
    // The pages of the previous account are leaving for as long as this takes.
    onChanged.mockImplementation(() => new Promise(() => {}))

    check()
    void mutate()
    await aMoment()
    expect(save).not.toHaveBeenCalled()
    release()
    await vi.waitFor(() => expect(onChanged).toHaveBeenCalled())
    await aMoment()

    expect(save).not.toHaveBeenCalled()
  })

  it('@id:access-778-4 a change sent while it asks is saved when the account is the same', async () => {
    const { check, mutate } = await tabOfAna()

    check()

    expect(await mutate()).toBe('saved')
  })

  it('a question nobody answers fails the change that waits, unsent, and the next return asks again', async () => {
    const { session, check, save, mutate, onChanged } = await tabOfAna()
    session.answer = new Promise(() => {})
    vi.useFakeTimers()
    check()
    let failure: unknown
    mutate().catch((error: unknown) => {
      failure = error
    })

    await vi.advanceTimersByTimeAsync(10_000)
    vi.useRealTimers()

    expect(failure).toBeInstanceOf(ApiError)
    expect(save).not.toHaveBeenCalled()

    session.answer = Promise.resolve()
    session.me = LUIS
    check()
    await vi.waitFor(() => expect(onChanged).toHaveBeenCalledTimes(1))
  })

  it('offline it does not ask, and a change does not wait', async () => {
    const { session, check, mutate } = await tabOfAna()
    onlineManager.setOnline(false)

    check()

    expect(await mutate()).toBe('saved')
    expect(session.asked).toBe(1)
  })
})
