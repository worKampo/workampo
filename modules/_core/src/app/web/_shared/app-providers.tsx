import { type QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { type RegisteredRouter, RouterProvider } from '@tanstack/react-router'
import { StrictMode } from 'react'
import type { ApiClient } from '#app/use-cases/_shared/api-client'
import { ApiClientProvider } from '#app/use-cases/_shared/api-client-context'
import { ForbiddenActionWatch } from './no-access/forbidden-action-watch/forbidden-action-watch'
import { ToastProvider } from './toast/toast'

// Library providers only (ADR-0073 point 5): the query cache, the API client, the toast and the router.
// i18next needs none: react-i18next reads the instance initI18n set up.
export function AppProviders({
  queryClient,
  apiClient,
  router,
}: {
  queryClient: QueryClient
  apiClient: ApiClient
  router: RegisteredRouter
}) {
  return (
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <ApiClientProvider client={apiClient}>
          <ToastProvider>
            <ForbiddenActionWatch router={router} />
            <RouterProvider router={router} />
          </ToastProvider>
        </ApiClientProvider>
      </QueryClientProvider>
    </StrictMode>
  )
}
