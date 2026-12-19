import type { TestConfig, TestSpec } from './list-test-types.test-support'

// The sample list of the table package's tests (ticket #395): a team's members. The spec has the shape of a
// `defineList` result (`@workampo/protocol/list-query`); `@workampo/ui` has no dependency on the protocol until T4,
// so it is written out here and T3 can swap it for `defineList(...)`.
export type SampleRow = {
  id: string
  name: string
  role: 'owner' | 'admin' | 'member'
  status: 'active' | 'invited' | 'off'
  joined: string
  parent: string | null
}

export const SAMPLE_SPEC: TestSpec = {
  sortable: ['name', 'role', 'status', 'joined'],
  defaultSort: 'name',
  search: true,
  filters: {
    role: { options: ['owner', 'admin', 'member'] },
    status: { options: ['active', 'invited', 'off'] },
    period: { options: ['7d', '30d', '90d'], single: { default: '30d' } },
  },
}

export const SAMPLE_ROWS: SampleRow[] = [
  {
    id: 'm1',
    name: 'Lucía Ortega',
    role: 'owner',
    status: 'active',
    joined: '2026-01-10',
    parent: null,
  },
  {
    id: 'm2',
    name: 'Álvaro Peña',
    role: 'admin',
    status: 'active',
    joined: '2026-03-02',
    parent: 'm1',
  },
  {
    id: 'm3',
    name: 'Núria Puig',
    role: 'member',
    status: 'invited',
    joined: '2026-05-20',
    parent: 'm2',
  },
  {
    id: 'm4',
    name: 'Zoë Ångström',
    role: 'member',
    status: 'off',
    joined: '2026-06-15',
    parent: 'm2',
  },
  {
    id: 'm5',
    name: '山田 太郎',
    role: 'member',
    status: 'active',
    joined: '2026-08-01',
    parent: 'm1',
  },
]

// The columns: `name` is the identity (the first, locked by default), `joined` is off by default, `notes` cannot sort.
export function sampleConfig(
  overrides: Partial<TestConfig<SampleRow>> = {},
): TestConfig<SampleRow> {
  return {
    spec: SAMPLE_SPEC,
    noun: {
      one: 'miembro',
      many: 'miembros',
      none: 'Ningún miembro coincide',
      all: 'Todos los miembros',
    },
    rowId: (row) => row.id,
    columns: [
      { id: 'name', label: 'Nombre', width: 280, cell: (row) => row.name, sort: 'text' },
      { id: 'role', label: 'Rol', width: 140, cell: (row) => row.role, sort: 'text' },
      { id: 'status', label: 'Estado', width: 120, cell: (row) => row.status, sort: 'state' },
      {
        id: 'joined',
        label: 'Alta',
        width: 140,
        cell: (row) => row.joined,
        sort: 'date',
        hidden: true,
      },
      { id: 'notes', label: 'Notas', width: 200, cell: () => '' },
    ],
    filters: [
      {
        id: 'role',
        label: 'Rol',
        options: [
          { value: 'owner', label: 'Propietario' },
          { value: 'admin', label: 'Administrador' },
          { value: 'member', label: 'Miembro' },
        ],
      },
      {
        id: 'status',
        label: 'Estado',
        options: [
          { value: 'active', label: 'Activo' },
          { value: 'invited', label: 'Invitado' },
          { value: 'off', label: 'Inactivo' },
        ],
      },
      {
        id: 'period',
        label: 'Periodo',
        single: { def: '30d' },
        options: [
          { value: '7d', label: 'Últimos 7 días' },
          { value: '30d', label: 'Últimos 30 días' },
          { value: '90d', label: 'Últimos 90 días' },
        ],
      },
    ],
    ...overrides,
  }
}
