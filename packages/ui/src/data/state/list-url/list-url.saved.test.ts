import { describe, expect, it } from 'vitest'
import {
  MINE,
  type Snapshot,
  savedConfig,
} from '../../test-support/_shared/saved-views.test-support'
import { defaultListState } from '../list-state/list-state'
import { listStateFromSearch, listStateToSearch } from './list-url'

// Ticket #356: with a saved view the URL is `view=<id>` and only what differs from its snapshot.
const config = savedConfig()
const mine = { view: 'mine', page: 1, ...MINE }

const DIFFERENCES: [string, Partial<Snapshot> & { page?: number }, Record<string, string>][] = [
  ['another search', { q: 'ana' }, { q: 'ana' }],
  ['its search cleared', { q: '' }, { q: '' }],
  ['the table’s own order', { sort: 'name' }, { sort: 'name' }],
  ['the default page size', { pageSize: 50 }, { pageSize: '50' }],
  ['the default columns', { hidden: ['joined'] }, { cols: 'name,role,status,notes' }],
  ['another page', { page: 2 }, { page: '2' }],
  ['a group cleared', { f: { role: ['admin', 'owner'] } }, { 'f.status': '' }],
  ['a group changed', { f: { ...MINE.f, role: ['member'] } }, { 'f.role': 'member' }],
]

describe('a saved view in the URL', () => {
  it.fails('@id:companies-356-1 as it was saved it is only its id', async () => {
    expect(listStateToSearch(config, mine)).toEqual({ view: 'mine' })
  })

  for (const [what, change, written] of DIFFERENCES)
    it.fails(`@id:companies-356-3 writes only what differs, and reads it back: ${what}`, async () => {
      const state = { ...mine, ...change }

      const search = listStateToSearch(config, state)

      expect(search).toEqual({ view: 'mine', ...written })
      expect(listStateFromSearch(config, search)).toEqual(state)
    })

  it.fails('@id:companies-356-6 `view=` alone opens its snapshot', async () => {
    expect(listStateFromSearch(config, { view: 'mine' })).toEqual(mine)
  })

  it.fails('@id:companies-356-7 a view with parts that no longer exist opens with the rest and writes only its id', async () => {
    const aged = savedConfig({
      f: { role: ['ghost', 'admin'], team: ['a'] },
      hidden: ['ghost', 'notes'],
      sort: '-ghost',
      pageSize: 30,
    })

    const state = listStateFromSearch(aged, { view: 'mine' })

    expect(state).toEqual({
      view: 'mine',
      page: 1,
      q: MINE.q,
      f: { role: ['admin'] },
      hidden: ['notes'],
      sort: 'name',
      pageSize: 50,
    })
    expect(listStateToSearch(aged, state)).toEqual({ view: 'mine' })
  })

  it.fails('@id:companies-356-5 a view the person does not have is the home one, beside one they have', async () => {
    const home = defaultListState(config)

    expect(listStateFromSearch(config, { view: 'somebody-elses' })).toEqual(home)
    expect(listStateToSearch(config, home)).toEqual({})
    expect(listStateFromSearch(config, { view: 'mine' }).q).toBe(MINE.q)
  })
})
