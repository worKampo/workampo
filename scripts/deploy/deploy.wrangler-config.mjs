// What deploy reads from a Worker's wrangler.jsonc: its D1 databases and the minimum client version.
import { isBuildDate } from '../build/spa-version/spa-version.mjs'

export function stripJsonComments(text) {
  return text.replace(
    /("(?:\\.|[^"\\])*")|\/\/[^\n]*|\/\*[\s\S]*?\*\//g,
    (_, string) => string ?? '',
  )
}

export function d1Databases(wranglerJsonc, env) {
  const block = JSON.parse(stripJsonComments(wranglerJsonc)).env?.[env]
  if (!block) throw new Error(`wrangler.jsonc has no env.${env} block`)
  return (block.d1_databases ?? []).map((db) => db.database_name)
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
