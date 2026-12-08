// The App token travels only in the environment of the push (GIT_CONFIG_*), never in argv,
// a remote, a log or an error message: argv is visible to every process on the machine.
export function pushEnv(token) {
  const basic = Buffer.from(`x-access-token:${token}`).toString('base64')
  return {
    GIT_CONFIG_COUNT: '1',
    GIT_CONFIG_KEY_0: 'http.https://github.com/.extraheader',
    GIT_CONFIG_VALUE_0: `AUTHORIZATION: basic ${basic}`,
  }
}

// A git call over HTTPS with the App token in its environment; its error never shows the token.
export function gitWithToken(run, { gitArgs, token }) {
  const env = pushEnv(token)
  try {
    return run('git', gitArgs, { env })
  } catch (error) {
    const secrets = [token, env.GIT_CONFIG_VALUE_0.split(' ').at(-1)]
    throw new Error(secrets.reduce((text, s) => text.replaceAll(s, '***'), error.message))
  }
}

// The App works over HTTPS: origin is the person's SSH remote.
export function remoteOf(config) {
  return `https://github.com/${config.github.repository}.git`
}

// Explicit refspecs: a narrowed remote.origin.fetch would leave origin/* stale.
export function fetchRef({ ref, config, io, act }) {
  const refspec = `${ref}:${ref.replace('refs/heads/', 'refs/remotes/origin/')}`
  return gitWithToken(act, {
    gitArgs: ['fetch', remoteOf(config), refspec],
    token: io.env.GH_TOKEN,
  })
}

export function push(io, { branch, args, config }) {
  const url = remoteOf(config)
  if (args.dryRun)
    return io.log(`Would run: GIT_CONFIG_VALUE_0=<GH_TOKEN header> git push ${url} ${branch}`)
  gitWithToken(io.run, { gitArgs: ['push', url, branch], token: io.env.GH_TOKEN })
}
