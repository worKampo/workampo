// `pnpm work screens <n>` (note 618): the screenshots the reviewer's `ui` pass compares, taken by a
// command any agent or tool can run (the contract of T#621), never by one app's browser. It starts
// the folder's local app as `pnpm work run` does, or uses the one already running on the folder's
// port, signs in, takes the screen and its mockup at every size and theme, and leaves them in the
// folder's git-ignored .work/screens-<n>/, where the person sees them too. An app it started is
// stopped at the end.
import { join } from 'node:path'
import { tryRun } from '../github-cli/github-cli.mjs'
import { refuseToServe, serve, stopHint } from '../verify/serve/serve.mjs'
import { checkVerifyArgs, currentFolder } from '../verify/verify.mjs'
import { NAME, takeShots } from './shots/shots.mjs'

export const SCREENS_HELP = `  screens <n> --name <screen-state> --path <app path> [--mockup <prototype url>]
          [--email <e>] [--fresh-data | --keep-data] [--dry-run]
                          Screenshots of the app's screen at <app path> and of its mockup, at
                          desktop, tablet and mobile, light and dark, in .work/screens-<n>/ for the
                          reviewer's ui pass. Uses the folder's running app, or starts it as run does
                          (then --fresh-data or --keep-data) and stops it at the end`

export const screensDirOf = (number) => `.work/screens-${number}`

// The leading slash is optional: Git Bash turns /c/northwind into a drive path.
function appPath({ name, path }) {
  if (!NAME.test(name ?? ''))
    throw new Error('screens needs --name <screen>-<state> in lower case with hyphens.')
  if (!path)
    throw new Error('screens needs --path, the screen in the app: --path c/northwind/structure.')
  if (/^[a-z]:/i.test(path))
    throw new Error(
      `--path ${path} is a path on disk (Git Bash rewrites /c/…): write it without the first slash, c/northwind/structure.`,
    )
  return path.startsWith('/') ? path : `/${path}`
}

export async function screens(io, { args, config, shoot = takeShots }) {
  const path = appPath(args)
  const [number] = args.numbers
  const { dir, ports } = currentFolder(io, config)
  const out = join(dir, screensDirOf(number))
  let pid = null
  if (await io.isServing(`${ports.appUrl}/health`))
    io.log(`Using the app already running at ${ports.appUrl}.`)
  else {
    if (!(args.freshData || args.keepData))
      throw new Error(
        `No app at ${ports.appUrl}: give --fresh-data (a new seeded database) or --keep-data to start it.`,
      )
    checkVerifyArgs({ ...args, command: 'screens' })
    const again = `pnpm work screens ${number}`
    await refuseToServe(io, { args, dir, again, ports })
    pid = await serve(io, { args, dir, again, mark: { screens: number }, ports })
  }
  const app = new URL(path, ports.appUrl).href
  if (args.dryRun) return io.log(`Would take the screenshots of ${app} into ${out}`)
  try {
    const files = await shoot({
      dir: out,
      name: args.name,
      app,
      mockup: args.mockup,
      email: args.email,
    })
    for (const file of files) io.log(file)
    io.log(
      `${files.length} screenshots in ${screensDirOf(number)}/: the reviewer's ui pass compares them.`,
    )
  } finally {
    if (pid) {
      const [stop, ...stopArgs] = stopHint(io.platform, pid).split(' ')
      if (tryRun(io, { command: stop, args: stopArgs }) === null)
        io.warn(`The app this command started is still running: ${stopHint(io.platform, pid)}`)
    }
  }
}
