import { MutationObserver, onlineManager, QueryObserver } from '@tanstack/react-query'
import { afterEach, expect, it } from 'vitest'
import { createQueryClient } from './query-client'

afterEach(() => onlineManager.setOnline(true))

it('a mutation offline runs and fails at once instead of staying paused', async () => {
  onlineManager.setOnline(false)
  const queryClient = createQueryClient({ retry: false })
  const observer = new MutationObserver(queryClient, {
    mutationFn: () => Promise.reject(new TypeError('Failed to fetch')),
  })

  const outcome = await Promise.race([
    observer.mutate().then(
      () => 'saved',
      () => 'failed',
    ),
    new Promise((resolve) => setTimeout(() => resolve('hung'), 500)),
  ])

  expect(outcome).toBe('failed')
  expect(observer.getCurrentResult().isPaused).toBe(false)
})

it('a query offline stays paused: a read waits for the network', () => {
  onlineManager.setOnline(false)
  const queryClient = createQueryClient({ retry: false })
  const observer = new QueryObserver(queryClient, {
    queryKey: ['read'],
    queryFn: () => Promise.resolve('data'),
  })
  const unsubscribe = observer.subscribe(() => undefined)

  expect(observer.getCurrentResult().fetchStatus).toBe('paused')
  unsubscribe()
})
