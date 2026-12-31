import { env } from 'cloudflare:workers'
import { createApp } from '@workampo/server/http/create-app'
import { newIp } from '@workampo/server/testing/api-requests'
import { coreApi } from '../../../contract'
import { parseCoreEnv } from '../../../env'
import { recordingQueue } from '../../copies/_shared/copies.test-support'
import { ORIGIN } from '../../creation/create-company/create-company.test-support'

type Options = { fail?: boolean; bindings?: Record<string, string> }

// The settings of a company as a browser changes them, with the messages its copies leave in the queue.
export function settingsApi(slug: string, { fail = false, bindings = {} }: Options = {}) {
  const app = createApp({ parseEnv: parseCoreEnv, routes: coreApi, pages: [] })
  const { queue, sent } = recordingQueue({ fail })

  return {
    sent,
    update: (token: string | undefined, body: unknown) =>
      app.request(
        `${ORIGIN}/api/t/${slug}/`,
        {
          method: 'PATCH',
          headers: {
            'CF-Connecting-IP': newIp(),
            'Content-Type': 'application/json',
            Origin: ORIGIN,
            ...(token && { Cookie: `__Host-session=${token}` }),
          },
          body: JSON.stringify(body),
        },
        { ...env, COPIES: queue, ...bindings },
      ),
  }
}
