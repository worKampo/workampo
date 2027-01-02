export function isBuildDate(value: string): boolean

export function buildVersion(options: {
  env: Record<string, string | undefined>
  run?: (command: string, args: string[]) => string
  root?: string
  // The app whose version it is; apps/web without it.
  dir?: string
}): { version: string; buildDate: string }
