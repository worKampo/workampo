import type { ListConfig, ListView } from '../../config/_shared/list-config'
import type { SampleRow } from './sample-list.test-support'
import { sampleConfig } from './sample-list.test-support'

// Ticket #356: the saved views of a person, as a page gives them to the table: in `config.views`, after the predefined
// ones, each with the snapshot of the table it keeps. The shape is the contract of `ListSnapshot`.
export type Snapshot = {
  f: Record<string, string[]>
  q: string
  sort: string
  hidden: string[]
  pageSize: number
}

// `Object.assign` and not a literal: `ListView` does not declare the snapshot until the code of the ticket does.
export function savedView({ id, label, saved }: { id: string; label: string; saved: Snapshot }) {
  const view: ListView = { id, label, set: saved.f }

  return Object.assign(view, { saved })
}

const PREDEFINED: ListView[] = [
  { id: 'all', label: 'Todos los miembros', set: {} },
  { id: 'off', label: 'De baja', set: { status: ['off'] } },
]

// A saved view that differs from the table's defaults in everything.
export const MINE: Snapshot = {
  f: { role: ['admin', 'owner'], status: ['active'] },
  q: 'núria 山田',
  sort: '-role',
  hidden: ['notes'],
  pageSize: 25,
}

// The sample list with one saved view, «Mis administradores» (`mine`), whose snapshot is `MINE` with `over`.
export function savedConfig(
  over: Partial<Snapshot> = {},
  config: Partial<ListConfig<SampleRow>> = {},
) {
  const mine = savedView({ id: 'mine', label: 'Mis administradores', saved: { ...MINE, ...over } })

  return sampleConfig({ views: [...PREDEFINED, mine], ...config })
}
