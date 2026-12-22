import { useState } from 'react'
import { Checkbox } from '../../../forms/forms'
import type { ListFilterGroup } from '../../config/_shared/list-config'
import { DataIcons } from '../../data-icons'
import type { DataListLabels } from '../../data-list/data-list.types'
import { chosenOf, type Draft, hasSearch, withValue } from './filter-panel.filter-model'

// One filter's options: checkboxes, or radios in a group of one choice; a search over 6 options and a box that scrolls.
export function FilterGroup<Row>({
  group,
  draft,
  onDraft,
  counts,
  labels,
  title,
}: {
  group: ListFilterGroup<Row>
  draft: Draft
  onDraft: (next: Draft) => void
  counts?: Record<string, Record<string, number>> | undefined
  labels: DataListLabels
  title?: boolean
}) {
  const [query, setQuery] = useState('')
  const needle = query.trim().toLowerCase()
  const options = group.options.filter((option) => option.label.toLowerCase().includes(needle))
  const chosen = chosenOf(group, draft)
  const radio = group.single !== undefined
  const picked = radio ? (draft[group.id]?.[0] ?? group.single?.def) : undefined
  const pick = (value: string, on: boolean) => onDraft(withValue({ group, draft, value, on }))

  return (
    <fieldset aria-label={group.label} className="m-0 flex min-w-0 flex-col gap-1 border-0 p-0">
      {title && <span className="px-1 text-xs font-semibold text-text">{group.label}</span>}
      {hasSearch(group) && (
        <div className="relative flex items-center">
          <span className="pointer-events-none absolute start-2.5 text-text-3">
            {DataIcons.search}
          </span>
          <input
            type="search"
            aria-label={labels.searchOptions(group.label)}
            placeholder={group.search}
            value={query}
            autoComplete="off"
            onChange={(event) => setQuery(event.target.value)}
            className="h-9 w-full rounded-lg border border-field-line bg-surface ps-8 pe-2 text-body text-text hover:border-field-hover-border focus:border-ui focus:shadow-(--shadow-field-focus) focus:outline-hidden pointer-coarse:h-11 pointer-coarse:text-base"
          />
        </div>
      )}
      <div className="flex max-h-(--filter-options-max) flex-col overflow-y-auto">
        {options.map((option) => {
          const count = counts?.[group.id]?.[option.value]

          return (
            // biome-ignore lint/a11y/noLabelWithoutControl: the checkbox is this package's own input.
            <label
              key={option.value}
              className="flex min-h-8 cursor-pointer items-center gap-2 rounded-lg px-1 text-body hover:bg-text/7 pointer-coarse:min-h-11"
            >
              {radio ? (
                <input
                  type="radio"
                  name={group.id}
                  checked={picked === option.value}
                  onChange={() => pick(option.value, true)}
                  className="size-4 shrink-0 cursor-pointer appearance-none rounded-full border border-field-border bg-field-bg checked:border-4 checked:border-ui checked:bg-on-ui focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui"
                />
              ) : (
                <Checkbox
                  checked={chosen.includes(option.value)}
                  onCheckedChange={(on) => pick(option.value, on)}
                />
              )}
              {option.avatar}
              {option.badge ?? <span className="flex-1">{option.label}</span>}
              {count !== undefined && (
                <span className="ms-auto text-text-2 tabular-nums">{count}</span>
              )}
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}
