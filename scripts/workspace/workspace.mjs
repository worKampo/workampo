// Folders outside the repo by logical name (ADR-0093): the defaults live in project.yaml's
// `workspace` section, and a git-ignored workspace.local.yaml in the main folder overrides them.
// Every path is relative to the main folder, so it resolves the same from the ticket folder.
import { dirname, join, relative, resolve, sep } from 'node:path'
import { parse } from 'yaml'
import { z } from 'zod'

export const WORKSPACE_NAMES = ['ticket', 'ticket2', 'prototype', 'reference']
// The ticket folders are slots, in this order: a third one is one more name here and in project.yaml.
export const TICKET_FOLDERS = ['ticket', 'ticket2']
// Only the first ticket folder is required: a config without the others has one slot.
const OPTIONAL = new Set(TICKET_FOLDERS.slice(1))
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
export const workspaceSchema = z
  .object(
    Object.fromEntries(
      WORKSPACE_NAMES.map((name) => [
        name,
        OPTIONAL.has(name) ? relativePath.optional() : relativePath,
      ]),
    ),
  )
  .strict()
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
  const folders = Object.fromEntries(
    WORKSPACE_NAMES.filter((name) => paths[name] !== undefined).map((name) => {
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
  // Each ticket folder is one slot with its own ports: two names on one folder would give it two.
  const seen = new Map()
  for (const name of TICKET_FOLDERS.filter((n) => folders[n] !== undefined)) {
    const key = process.platform === 'win32' ? folders[name].toLowerCase() : folders[name]
    const other = seen.get(key)
    if (other)
      throw new Error(
        `${source(name)}: workspace.${name} is the same folder as workspace.${other} (${paths[name]}): each ticket folder needs its own.`,
      )
    seen.set(key, name)
  }
  return folders
}

export function workspaceFolder(name, { config, io }) {
  if (!WORKSPACE_NAMES.includes(name))
    throw new Error(`"${name}" is not a workspace name: ${WORKSPACE_NAMES.join(', ')}.`)
  const folder = workspaceFolders({ config, io })[name]
  if (folder === undefined)
    throw new Error(
      `workspace.${name} is not set: add it to project.yaml or ${LOCAL_FILE} (docs/procedures/work.md).`,
    )
  return folder
}
