import type { ListSpec } from '@workampo/protocol/list-query'
import type { ListConfig } from '../../config/_shared/list-config'

// The sample list of the table package's pure logic tests (ticket #395): a team's members. The spec has the shape of
// a `defineList` result (`@workampo/protocol/list-query`).
export type SampleRow = {
  id: string
  name: string
  role: 'owner' | 'admin' | 'member'
  status: 'active' | 'invited' | 'off'
  joined: string
  parent: string | null
}

const SAMPLE_SPEC: ListSpec = {
  sortable: ['name', 'role', 'status', 'joined'],
  defaultSort: 'name',
  search: true,
  filters: {
    role: { options: ['owner', 'admin', 'member'] },
    status: { options: ['active', 'invited', 'off'] },
    period: { options: ['7d', '30d', '90d'], single: { default: '30d' } },
  },
}

// The columns: `name` is the identity (the first, locked by default), `joined` is off by default, `notes` cannot sort.
export function sampleConfig(
  overrides: Partial<ListConfig<SampleRow>> = {},
): ListConfig<SampleRow> {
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
