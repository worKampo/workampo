import { env } from 'cloudflare:workers'
import { createApp } from '@workampo/server/http/create-app'
import { newIp } from '@workampo/server/testing/api-requests'
import { expect } from 'vitest'
import { coreApi } from '../../../contract'
import { parseCoreEnv } from '../../../env'
import { ORIGIN } from '../../creation/create-company/create-company.test-support'

// Ticket #361: the first steps of a company as a browser reads them and says that one is right as it is.

type Options = { bindings?: Record<string, string> }

export function firstStepsApi(slug: string, { bindings = {} }: Options = {}) {
  const app = createApp({ parseEnv: parseCoreEnv, routes: coreApi, pages: [] })
  const call = async (
    token: string | undefined,
    { method, path }: { method: string; path: string },
  ) =>
    app.request(
      `${ORIGIN}/api/t/${slug}/first-steps${path}`,
      {
        method,
        headers: {
          'CF-Connecting-IP': newIp(),
          Origin: ORIGIN,
          ...(token && { Cookie: `__Host-session=${token}` }),
        },
      },
      { ...env, ...bindings },
    )
  const read = (token?: string) => call(token, { method: 'GET', path: '' })

  return {
    read,
    confirm: (token?: string) => call(token, { method: 'POST', path: '/confirm' }),
    confirmStructure: (token?: string) =>
      call(token, { method: 'POST', path: '/confirm-structure' }),
    // The steps already done, by their key.
    done: async (token: string) => {
      const response = await read(token)
      expect(response.status).toBe(200)
      const { items } = await response.json<{ items: { key: string; isDone: boolean }[] }>()

      return items.filter(({ isDone }) => isDone).map(({ key }) => key)
    },
  }
}
