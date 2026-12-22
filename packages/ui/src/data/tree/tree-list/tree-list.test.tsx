import { fireEvent, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderTable } from '../../table/_shared/table.test-support'
import { LABELS } from '../../test-support/_shared/labels.test-support'
import {
  baseState,
  MEMBERS,
  type Member,
  memberConfig,
} from '../../test-support/ui/_shared/sample.test-support'
import {
  stubScreen,
  tooltipOf,
  unstubScreen,
} from '../../test-support/ui/_shared/sample-screen.test-support'
import { renderList, renderMenu } from '../../toolbar/_shared/toolbar.test-support'

// #613: with `config.tree.row`, the tree mode draws a tree list (`ul` of `li`), not a table, at every width.
afterEach(unstubScreen)

const at = (i: number) => MEMBERS[i] as Member
const ROWS: Member[] = [
  { ...at(0), id: 'root', name: 'Raíz', parent: null },
  { ...at(1), id: 'child', name: 'Hija', parent: 'root' },
  { ...at(2), id: 'grandchild', name: 'Nieta', parent: 'child' },
  { ...at(3), id: 'lost', name: 'Suelta', parent: 'missing' },
]

// Built apart from the call: `row` and `actions` are the contract of #613.
const treeConfig = (over: { reference?: (row: Member) => boolean } = {}) => {
  const tree = {
    parent: (member: Member) => member.parent,
    row: (...[member, , info]: [Member, unknown, { kids: number }]) => (
      <span>
        Fila de {member.name} ({info.kids} dentro)
      </span>
    ),
    actions: (member: Member) => <button type="button">Acciones de {member.name}</button>,
  }

  return memberConfig({ tree, ...over })
}

const list = () => screen.getByRole('list', { name: 'miembros' })
const items = () => within(list()).getAllByRole('listitem')
const shown = () => items().map((item) => /Fila de (\S+)/.exec(item.textContent ?? '')?.[1])
const depths = () => items().map((item) => item.getAttribute('data-depth'))
const itemOf = (name: string) =>
  items().find((item) => item.textContent?.includes(`Fila de ${name} `)) as HTMLElement

describe.each(['desktop', 'touch'] as const)('the tree list on %s', (screenKind) => {
  const draw = async (options: Parameters<typeof renderTable>[0] = {}) => {
    stubScreen(screenKind)

    return renderTable({ config: treeConfig(), rows: ROWS, mode: 'tree', ...options })
  }

  it('@id:companies-613-1 is a list with no table nor column headers, each row drawn by `row` with its depth', async () => {
    await draw()

    expect(screen.queryByRole('table')).toBeNull()
    expect(screen.queryAllByRole('columnheader')).toHaveLength(0)
    expect(list().tagName).toBe('UL')
    expect(shown()).toEqual(['Raíz', 'Hija', 'Nieta', 'Suelta'])
    expect(depths()).toEqual(['0', '1', '2', '0'])
    // The level a screen reader tells: one per step of the indent.
    expect(items().map((item) => item.getAttribute('aria-level'))).toEqual(['1', '2', '3', '1'])
  })

  it('@id:companies-613-1 gives `row` the number of children, and draws `actions` on each row', async () => {
    await draw()

    expect(itemOf('Raíz').textContent).toContain('(1 dentro)')
    expect(itemOf('Nieta').textContent).toContain('(0 dentro)')
    expect(screen.getByRole('button', { name: 'Acciones de Hija' })).toBeTruthy()
  })

  it('@id:companies-613-2 a row with children starts open, and its chevron folds the whole branch', async () => {
    await draw()
    const toggle = screen.getByRole('button', { name: LABELS.treeClose('Raíz') })
    expect(toggle.getAttribute('aria-expanded')).toBe('true')
    expect(within(itemOf('Nieta')).queryByRole('button', { expanded: true })).toBeNull()

    fireEvent.click(toggle)

    expect(shown()).toEqual(['Raíz', 'Suelta'])
    expect(
      screen.getByRole('button', { name: LABELS.treeOpen('Raíz') }).getAttribute('aria-expanded'),
    ).toBe('false')
  })

  it('@id:companies-613-3 a search shows the match and its ancestors, the ancestors marked and dimmed', async () => {
    await draw({ state: baseState({ q: 'nieta' }) })

    expect(shown()).toEqual(['Raíz', 'Hija', 'Nieta'])
    expect(items().map((item) => item.getAttribute('data-anc') === 'true')).toEqual([
      true,
      true,
      false,
    ])
  })
})

describe('the tree list', () => {
  const draw = (options: Parameters<typeof renderTable>[0] = {}) =>
    renderTable({ config: treeConfig(), rows: ROWS, mode: 'tree', ...options })

  it('@id:companies-613-2 the chevron has a tooltip with its name', async () => {
    await draw()
    expect(list()).toBeTruthy()

    expect(await tooltipOf(screen.getByRole('button', { name: LABELS.treeClose('Raíz') }))).toBe(
      LABELS.treeClose('Raíz'),
    )
  }, 15_000)

  it('@id:companies-613-1 the reference row cannot be folded, and its children start at the first indent level', async () => {
    await draw({ config: treeConfig({ reference: (row) => row.id === 'root' }) })

    expect(depths()).toEqual(['0', '0', '1', '0'])
    expect(within(itemOf('Raíz')).queryByRole('button', { expanded: true })).toBeNull()
    expect(screen.queryByRole('button', { name: LABELS.treeClose('Raíz') })).toBeNull()
    expect(screen.getByRole('button', { name: LABELS.treeClose('Hija') })).toBeTruthy()
  })

  it('@id:companies-613-1 a click on a row opens it, not one on its chevron or its actions', async () => {
    const onRowOpen = vi.fn()
    await draw({ onRowOpen })

    fireEvent.click(screen.getByRole('button', { name: 'Acciones de Hija' }))
    fireEvent.click(screen.getByRole('button', { name: LABELS.treeClose('Hija') }))
    expect(onRowOpen).not.toHaveBeenCalled()

    fireEvent.click(within(itemOf('Hija')).getByText(/Fila de Hija/))

    expect(onRowOpen).toHaveBeenCalledExactlyOnceWith(ROWS[1])
  })

  it('@id:companies-613-1 the reference row opens nothing', async () => {
    const onRowOpen = vi.fn()
    await draw({ config: treeConfig({ reference: (row) => row.id === 'root' }), onRowOpen })

    fireEvent.click(within(itemOf('Raíz')).getByText(/Fila de Raíz/))

    expect(onRowOpen).not.toHaveBeenCalled()
  })
})

describe('the table menu of a tree list', () => {
  const open = async (screenKind: 'desktop' | 'touch') => {
    stubScreen(screenKind)
    await renderMenu({ config: treeConfig(), state: baseState({ q: 'a' }), mode: 'tree' })
    fireEvent.keyDown(screen.getByRole('button', { name: LABELS.tableOptions }), { key: 'Enter' })
    await screen.findByRole('menu')
    expect(screen.getByRole('menuitem', { name: LABELS.resetTable })).toBeTruthy()
  }

  it('@id:companies-613-4 has no «Columnas visibles»', async () => {
    await open('desktop')

    expect(screen.queryByRole('menuitem', { name: LABELS.visibleColumns })).toBeNull()
  })

  it('@id:companies-613-4 has no «Ordenar por» on touch', async () => {
    await open('touch')

    expect(screen.queryByRole('menuitem', { name: LABELS.sortBy })).toBeNull()
  })
})

describe('the count under a tree list', () => {
  it('@id:companies-613-3 counts the matches, never the reference row nor the ancestors', async () => {
    stubScreen('desktop')
    await renderList({
      config: treeConfig({ reference: (row) => row.id === 'root' }),
      data: { items: ROWS, total: ROWS.length, counts: {} },
      mode: 'tree',
      state: baseState({ q: 'nieta' }),
    })

    expect(screen.getByText('1 miembro')).toBeTruthy()
  })
})
