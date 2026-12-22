import type { ListPage } from '@workampo/protocol/list-query'
import type { ListConfig, ListFilterGroup } from '../../../config/_shared/list-config'
import type { ListState } from '../../../data-list/data-list.types'

// This ticket's own sample («Miembros»), with the names the issue uses. T1 keeps its own in
// `data/test-support/sample-list.test-support.ts`; these tests do not depend on it.
export type Member = {
  id: string
  name: string
  role: 'owner' | 'admin' | 'member'
  active: 'yes' | 'no'
  joined: string
  points: number
  email: string
  parent: string | null
}

type Seed = { n: number; name: string; role: Member['role']; active: Member['active'] }

const member = ({ n, name, role, active }: Seed): Member => ({
  id: `m${n}`,
  name,
  role,
  active,
  joined: `2024-0${n}-10`,
  points: n * 10,
  email: `m${n}@example.test`,
  parent: null,
})

export const MEMBERS: Member[] = [
  member({ n: 1, name: 'Lucía Ortega', role: 'owner', active: 'yes' }),
  member({ n: 2, name: 'Ana Pérez', role: 'admin', active: 'yes' }),
  member({ n: 3, name: 'Bruno Díaz', role: 'member', active: 'no' }),
  member({ n: 4, name: 'Carla Gil', role: 'member', active: 'yes' }),
  member({ n: 5, name: 'Diego Ruiz', role: 'admin', active: 'no' }),
  member({ n: 6, name: 'Elena Soto', role: 'member', active: 'yes' }),
]

export const COUNTS = {
  role: { owner: 1, admin: 2, member: 3 },
  active: { yes: 4, no: 2 },
}

export const page = (
  over: Partial<ListPage<Member>> & { items?: Member[] } = {},
): ListPage<Member> => ({
  items: MEMBERS,
  total: MEMBERS.length,
  counts: COUNTS,
  ...over,
})

export const baseState = (over: Partial<ListState> = {}): ListState => ({
  q: '',
  sort: 'name',
  page: 1,
  pageSize: 50,
  f: {},
  hidden: ['email'],
  ...over,
})

const ROLE_LABEL = { owner: 'Propietario', admin: 'Administrador', member: 'Miembro' }

const TEAMS = Array.from({ length: 10 }, (_, i) => ({
  value: `t${i + 1}`,
  label: `Equipo ${String.fromCharCode(65 + i)}`,
}))

// Four groups, one of ten options and one single with a default: the panel goes in two levels.
const MANY_GROUPS: ListFilterGroup<Member>[] = [
  {
    id: 'team',
    label: 'Equipo',
    options: TEAMS,
    all: 'Todos los equipos',
    of: () => 't1',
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
    test: () => true,
  },
]

const FIGURES = [
  { id: 'all', label: 'Todos', set: {} },
  { id: 'active', label: 'Activos', set: { active: ['yes'] } },
  { id: 'owners', label: 'Propietarios', set: { role: ['owner'] }, value: 1 },
]

type Config = ListConfig<Member>
// A test turns a part off with `undefined` (`search: undefined`), as a screen that leaves it out.
type ConfigOptions = { [Key in keyof Config]?: Config[Key] | undefined } & {
  manyGroups?: boolean | undefined
}

export function memberConfig({ manyGroups, ...over }: ConfigOptions = {}): Config {
  const config: ConfigOptions = {
    spec: {
      sortable: ['name', 'role', 'joined', 'points'],
      defaultSort: 'name',
      search: true,
      filters: {
        role: { options: ['owner', 'admin', 'member'] },
        active: { options: ['yes', 'no'] },
        ...(manyGroups
          ? {
              team: { options: TEAMS.map((t) => t.value) },
              period: { options: ['7d', '30d', '90d'], single: { default: '30d' } },
            }
          : {}),
      },
    },
    noun: { one: 'miembro', many: 'miembros', none: 'Ningún miembro coincide' },
    rowId: (r) => r.id,
    rowName: (r) => r.name,
    columns: [
      { id: 'name', label: 'Nombre', width: 320, sort: 'text', cell: (r) => r.name },
      { id: 'role', label: 'Rol', width: 160, sort: 'state', cell: (r) => ROLE_LABEL[r.role] },
      { id: 'joined', label: 'Alta', width: 160, sort: 'date', cell: (r) => r.joined },
      { id: 'points', label: 'Puntos', width: 120, sort: 'number', cell: (r) => r.points },
      { id: 'email', label: 'Correo', width: 240, hidden: true, cell: (r) => r.email },
    ],
    card: (r) => <span>Tarjeta de {r.name}</span>,
    search: { label: 'Buscar miembro', placeholder: 'Buscar miembro', text: (r) => r.name },
    filters: [
      {
        id: 'role',
        label: 'Rol',
        options: [
          { value: 'owner', label: 'Propietario' },
          { value: 'admin', label: 'Administrador' },
          { value: 'member', label: 'Miembro' },
        ],
        of: (r) => r.role,
      },
      {
        id: 'active',
        label: 'Estado',
        options: [
          { value: 'yes', label: 'Activo' },
          { value: 'no', label: 'Inactivo' },
        ],
        of: (r) => r.active,
      },
      ...(manyGroups ? MANY_GROUPS : []),
    ],
    main: true,
    ...over,
  }

  return config as Config
}

export const withFigures = (over: ConfigOptions = {}) => memberConfig({ figures: FIGURES, ...over })

// The same columns with no sort, as a short list or a tree has them.
export const plainColumns = () =>
  memberConfig().columns.map(({ id, label, width, cell, hidden }) => ({
    id,
    label,
    width,
    cell,
    ...(hidden ? { hidden } : {}),
  }))
