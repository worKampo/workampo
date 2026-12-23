import type { ListConfig, ListFilterGroup } from '../../config/_shared/list-config'
import type { DataListLabels } from '../../data-list/data-list.types'
import { EMPTY_RANGE } from '../../state/list-state/list-state'

export type Draft = Record<string, string[]>

// Past 3 filters, or a group of more than 8 options: an index and one filter at a time.
export function isTwoLevels<Row>(config: ListConfig<Row>): boolean {
  const groups = config.filters ?? []
  return groups.length > 3 || groups.some((group) => group.options.length > 8)
}

export const hasSearch = <Row>(group: ListFilterGroup<Row>): boolean => group.options.length > 6

// What the group has chosen: a single group's default is no choice, nor a range with no day yet.
export function chosenOf<Row>(group: ListFilterGroup<Row>, draft: Draft): string[] {
  const values = (draft[group.id] ?? []).filter((value) => value !== EMPTY_RANGE)
  return group.single ? values.filter((value) => value !== group.single?.def) : values
}

export const optionLabel = <Row>(group: ListFilterGroup<Row>, value: string): string =>
  group.options.find((option) => option.value === value)?.label ?? group.nameOf?.(value) ?? value

// The index row's text: «Todos», the default's label, the first chosen and «y N más».
export function summaryOf<Row>({
  group,
  draft,
  labels,
}: {
  group: ListFilterGroup<Row>
  draft: Draft
  labels: DataListLabels
}): { text: string; chosen: boolean } {
  const chosen = chosenOf(group, draft)
  const [first] = chosen
  if (first === undefined) {
    const def = group.single?.def
    return {
      text: def === undefined ? (group.all ?? labels.allOptions) : optionLabel(group, def),
      chosen: false,
    }
  }
  const name = optionLabel(group, first)

  return { text: chosen.length > 1 ? labels.andMore(name, chosen.length - 1) : name, chosen: true }
}

export function withValue<Row>({
  group,
  draft,
  value,
  on,
}: {
  group: ListFilterGroup<Row>
  draft: Draft
  value: string
  on: boolean
}): Draft {
  const { [group.id]: current = [], ...rest } = draft
  if (group.single) return value === group.single.def ? rest : { ...rest, [group.id]: [value] }
  const next = on ? [...current, value] : current.filter((taken) => taken !== value)

  return next.length > 0 ? { ...rest, [group.id]: next } : rest
}

// Whether the group's choice is a range of days, with its days or still without them.
export const isRange = <Row>(group: ListFilterGroup<Row>, draft: Draft): boolean =>
  group.range !== undefined && (draft[group.id]?.[0]?.includes('..') ?? false)
