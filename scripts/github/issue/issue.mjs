// `pnpm issue`: the writes on tickets, as the App and never with the person's account. The texts
// come from a file and are checked first: the repo is public.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { parse } from 'yaml'
import { findNoEntra } from '../../lib/no-entra/no-entra.mjs'
import { createClient } from '../client.mjs'

const USAGE = `Uso:
  pnpm issue create --title "…" --body-file f.md [--parent <prd>] [--after <n>] [--label a --label b] [--milestone MVP]
  pnpm issue create --title "…" --body-file f.md --rest-of <n>   lo que queda de un ticket, justo detrás de él
  pnpm issue edit <n> [--title "…"] [--body-file f.md] [--label a] [--milestone MVP] [--close]
  pnpm issue comment <n> --body-file f.md
  pnpm issue move <n> --parent <prd> [--after <n>]               lo cambia de PRD o de orden; sin --after, el primero
  pnpm issue block <n> --by <n>`

const OPTIONS = {
  title: { type: 'string' },
  'body-file': { type: 'string' },
  label: { type: 'string', multiple: true },
  milestone: { type: 'string' },
  parent: { type: 'string' },
  after: { type: 'string' },
  'rest-of': { type: 'string' },
  by: { type: 'string' },
  close: { type: 'boolean' },
}

export async function run({ argv, api, list, read = readFileSync, write = writeRest }) {
  const { values, positionals } = parseArgs({
    args: argv,
    options: OPTIONS,
    allowPositionals: true,
  })
  const [command, number] = positionals
  const body = values['body-file'] && read(values['body-file'], 'utf8')
  const problems = findNoEntra(`${values.title ?? ''}\n${body ?? ''}`)
  if (problems.length) throw new Error(`No puede ir a un repo público: ${problems.join('; ')}`)

  const issue = (n) => api(`issues/${n}`)
  // `isMoved`: it leaves the PRD it is in, in the same write, so it is never without one.
  const place = async ({ id, parent, after, isMoved }) => {
    const siblings = await list(`issues/${parent}/sub_issues`)
    if (!siblings.some((s) => s.id === id)) {
      const body = { sub_issue_id: id, ...(isMoved && { replace_parent: true }) }
      await api(`issues/${parent}/sub_issues`, { method: 'POST', body })
    }
    const previous = after && siblings.find((s) => s.number === Number(after))
    if (after && !previous) throw new Error(`#${after} no está en el PRD #${parent}.`)
    const first = siblings.find((s) => s.id !== id)
    if (!previous && !first) return
    const where = previous ? { after_id: previous.id } : { before_id: first.id }
    const change = { sub_issue_id: id, ...where }
    await api(`issues/${parent}/sub_issues/priority`, { method: 'PATCH', body: change })
  }
  const block = ({ number, by }) =>
    api(`issues/${number}/dependencies/blocked_by`, { method: 'POST', body: { issue_id: by } })
  const parentOf = (n) =>
    api(`issues/${n}/parent`).then(
      (parent) => parent.number,
      (error) => {
        if (error.status !== 404) throw error
      },
    )
  /** Changes a ticket of PRD, or only its place in the one it is in. If it fails, it stays as it was. */
  const move = async ({ parent, after }) => {
    const { id } = await issue(number)
    const from = await parentOf(number)
    if (from === parent) {
      await place({ id, parent, after })
      return 'Hecho'
    }
    const siblings = await list(`issues/${parent}/sub_issues`)
    if (after && !siblings.some((s) => s.number === Number(after)))
      throw new Error(`#${after} no está en el PRD #${parent}.`)
    const before = from ? await list(`issues/${from}/sub_issues`) : []
    try {
      await place({ id, parent, after, isMoved: Boolean(from) })
    } catch (error) {
      if (from && (await parentOf(number)) !== from) {
        const previous = before[before.findIndex((s) => s.id === id) - 1]
        await place({ id, parent: from, after: previous?.number, isMoved: true })
      }
      throw error
    }
    return from
      ? `#${number} sale del PRD #${from} y entra en el PRD #${parent}`
      : `#${number} entra en el PRD #${parent}`
  }
  const milestone = async (title) => {
    const found = (await list('milestones')).find((m) => m.title === title)
    if (!found) throw new Error(`No existe el hito "${title}".`)
    return found.number
  }
  const fields = async () => ({
    ...(values.title && { title: values.title }),
    ...(body && { body }),
    ...(values.label && { labels: values.label }),
    ...(values.milestone && { milestone: await milestone(values.milestone) }),
  })

  if (command === 'create' && values.title && body) {
    const rest = values['rest-of']
    const origin = rest && (await issue(rest))
    const inherited = origin && {
      labels: origin.labels.map((label) => label.name),
      milestone: origin.milestone?.number,
    }
    const made = await api('issues', {
      method: 'POST',
      body: { ...inherited, ...(await fields()) },
    })
    if (rest) {
      write({ ticket: rest, rest: made.number })
      await block({ number: made.number, by: origin.id })
    }
    const parent = rest ? await parentOf(rest) : values.parent
    if (parent) {
      const siblings = await list(`issues/${parent}/sub_issues`)
      await place({ id: made.id, parent, after: rest ?? values.after ?? siblings.at(-1)?.number })
    }
    return made.html_url
  }
  if (!number) throw new Error(USAGE)
  if (command === 'edit') {
    const change = { ...(await fields()), ...(values.close && { state: 'closed' }) }
    return (await api(`issues/${number}`, { method: 'PATCH', body: change })).html_url
  }
  if (command === 'comment' && body)
    return (await api(`issues/${number}/comments`, { method: 'POST', body: { body } })).html_url
  if (command === 'move' && values.parent)
    return move({ parent: Number(values.parent), after: values.after })
  if (command === 'block' && values.by) {
    const { id } = await issue(values.by)
    await block({ number, by: id })
    return 'Hecho'
  }
  throw new Error(USAGE)
}

// Where `pnpm go` finds that the ticket was split, to put the rest right behind it.
function writeRest({ ticket, rest }) {
  mkdirSync(join('.work', ticket), { recursive: true })
  writeFileSync(join('.work', ticket, 'rest'), String(rest))
}

if (import.meta.main) {
  const { github } = parse(readFileSync(new URL('../../../project.yaml', import.meta.url), 'utf8'))
  await run({ argv: process.argv.slice(2), ...createClient(github.repository) }).then(
    (text) => console.log(text),
    (error) => {
      console.error(error.message)
      process.exitCode = 1
    },
  )
}
