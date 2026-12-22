import { QueryClient } from '@tanstack/react-query'
import { shouldRetry } from '../error-key/error-key'

type Options = { retry?: false | typeof shouldRetry }

// The app's query cache. Offline, TanStack Query would pause a mutation and leave isPending true until the
// network returns, so a button stays busy with no outcome (#316): a mutation runs and fails at once, and each
// flow shows its error. Queries keep the default: a read waits for the network.
export function createQueryClient({ retry = shouldRetry }: Options = {}) {
  return new QueryClient({
    defaultOptions: { queries: { retry }, mutations: { networkMode: 'always' } },
  })
}
