// Folders outside the repo by logical name (ADR-0093): the defaults live in project.yaml's
// `workspace` section, and a git-ignored workspace.local.yaml in the main folder overrides them.
// Every path is relative to the main folder, so it resolves the same from the ticket folder.
import { dirname, join, relative, resolve, sep } from 'node:path'
import { parse } from 'yaml'
import { z } from 'zod'

export const WORKSPACE_NAMES = ['ticket', 'prototype', 'reference']
export const LOCAL_FILE = 'workspace.local.yaml'

// A drive letter, a leading slash or backslash (also a network share) or a home path.
const ABSOLUTE = /^(?:[A-Za-z]:|[\\/]|~)/
// Windows drops a trailing dot or space from a segment, so `.. ` or `x.` would name another folder.
const TRAILING = (segment) => segment !== '..' && /[. ]$/.test(segment)
const relativePath = z
  .string()
  .min(1)
  .refine((path) => !ABSOLUTE.test(path), 'must be a path relative to the main folder')
  .refine(
    (path) => !path.split(/[\\/]/).some(TRAILING),
    'a segment ends in a dot or a space (only .. may)',
  )

const names = (path) => Object.fromEntries(WORKSPACE_NAMES.map((name) => [name, path]))
export const workspaceSchema = z.object(names(relativePath)).strict()
const localSchema = z.object({ workspace: z.object(names(relativePath.optional())).strict() })

function problems(error, prefix) {
  return error.issues.map((i) => `${[prefix, ...i.path].join('.')}: ${i.message}`).join('; ')
}

// The folder of the main worktree: the git common dir is the same from every linked worktree.
export function mainFolder(io) {
  const common = io.run('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'])
  return dirname(common.trim())
}

function localOverrides(main, io) {
  const path = join(main, LOCAL_FILE)
  if (!io.exists(path)) return {}
  let data
  try {
    data = parse(io.readFile(path))
  } catch (error) {
    throw new Error(`${LOCAL_FILE} is not valid YAML: ${error.message}`)
  }
  const result = localSchema.safeParse(data)
  if (!result.success) throw new Error(`${LOCAL_FILE} is invalid: ${problems(result.error)}`)
  return result.data.workspace
}

export function workspaceFolders({ config, io }) {
  const defaults = workspaceSchema.safeParse(config.workspace)
  if (!defaults.success)
    throw new Error(`project.yaml is invalid: ${problems(defaults.error, 'workspace')}`)
  const main = mainFolder(io)
  const overrides = localOverrides(main, io)
  const paths = { ...defaults.data, ...overrides }
  const source = (name) => (name in overrides ? LOCAL_FILE : 'project.yaml')
  return Object.fromEntries(
    WORKSPACE_NAMES.map((name) => {
      const folder = resolve(main, paths[name])
      // Inside the repo, start would switch the main folder and the server would serve .git.
      const rel = relative(main, folder)
      if (rel === '' || !(rel === '..' || rel.startsWith(`..${sep}`)))
        throw new Error(
          `${source(name)}: workspace.${name} must be outside the main folder, not ${paths[name]}.`,
        )
      return [name, folder]
    }),
  )
}

export function workspaceFolder(name, { config, io }) {
  if (!WORKSPACE_NAMES.includes(name))
    throw new Error(`"${name}" is not a workspace name: ${WORKSPACE_NAMES.join(', ')}.`)
  return workspaceFolders({ config, io })[name]
}
