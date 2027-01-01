import { QueryClientProvider } from '@tanstack/react-query'
import { createElement, type ReactNode } from 'react'
import { ApiClientProvider } from '../../api-client-context'
import { createQueryClient } from '../../query-client/query-client'
import { fakeApi, type Sent } from './fake-api'

// What renderHook needs to run a hook of any app layer: a fresh query cache and the fake API.
export function hookWrapper(answer: (sent: Sent) => Response | Promise<Response>) {
  const { client, sent } = fakeApi(answer)
  const queryClient = createQueryClient({ retry: false })
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(
      QueryClientProvider,
      { client: queryClient },
      createElement(ApiClientProvider, { client, children }),
    )

  return { wrapper, queryClient, sent }
}
