// What deploy reads from a Worker's wrangler.jsonc: the minimum client version. Its databases: d1.mjs.
import { isBuildDate } from '../build/spa-version/spa-version.mjs'

export function stripJsonComments(text) {
  return text.replace(
    /("(?:\\.|[^"\\])*")|\/\/[^\n]*|\/\*[\s\S]*?\*\//g,
    (_, string) => string ?? '',
  )
}

// A minimum later than the build would block every client of this very deploy.
export function assertMinClientVersion(wranglerJsonc, { env, buildDate }) {
  const minimum = JSON.parse(stripJsonComments(wranglerJsonc)).env?.[env]?.vars?.MIN_CLIENT_VERSION
  if (minimum === undefined) return
  if (typeof minimum !== 'string' || !isBuildDate(minimum))
    throw new Error(`MIN_CLIENT_VERSION of env.${env} is not a YYYY-MM-DDTHH:MM:SSZ date`)
  if (Date.parse(minimum) > Date.parse(buildDate))
    throw new Error(
      `MIN_CLIENT_VERSION of env.${env} is later than the SPA build date ${buildDate}`,
    )
}
