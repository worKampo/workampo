import { Button } from '@workampo/ui/actions'
import { CardList, Text } from '@workampo/ui/content'
import { Trans, useTranslation } from 'react-i18next'
import { useUnits } from '#app/use-cases/companies/units/list-units/list-units.hook'
import { Row } from '../../../../_shared/layout/_shared/row'
import { LoadError } from '../../../../_shared/load-error'
import { RecordSection } from '../../../../_shared/record/record-section/record-section'
import { useRetry } from '../../_shared/retry/retry.hook'
import { useSeeMore } from '../../_shared/see-more/see-more.hook'
import { namesAbove } from '../_shared/unit-path/unit-path'
import { AccessLine } from './access-line/access-line'
import type { AccessEditing } from './access-line/access-line.types'
import {
  type Access,
  type AccessNote,
  accessNote,
  strongestFirst,
} from './access-notes/access-notes'
import { GiveAccess, type GiveAccessChange } from './give-access/give-access'
import { GiveAccessButton } from './give-access/give-access.button'
import type { Giving } from './give-access/give-access.hook'

const FIRST = 5

// The accesses of a person, or the ones an invitation gives: where, what each one adds to the others and, at the end of
// the line, the role. An access in a unit also covers everything inside it. Only read, without `editing`; with `adding`,
// one more is given with the «+».
export function RecordAccesses({
  slug,
  title,
  lead,
  accesses,
  help,
  editing,
  adding,
}: {
  slug: string
  title: string
  lead?: string
  accesses: Access[]
  help?: string
  editing?: AccessEditing | undefined
  adding?: { giving: Giving; give: GiveAccessChange } | undefined
}) {
  const { t } = useTranslation('team')
  const tree = useUnits(slug)
  const units = tree.data?.items
  const { all, showAll, seeMore, list } = useSeeMore(FIRST)
  const retry = useRetry(tree, () => list.current?.firstElementChild)
  const ordered = strongestFirst(units ?? [], accesses)
  const visible = all ? ordered : ordered.slice(0, FIRST)
  const hidden = accesses.length - visible.length
  const givesHere = units?.some((unit) => unit.isActive && unit.manageInside) === true

  return (
    <RecordSection
      title={title}
      lead={lead}
      action={adding && givesHere && <GiveAccessButton giving={adding.giving} />}
    >
      {accesses.length === 0 ? (
        <Text tone="muted">{t('record.none')}</Text>
      ) : (
        <>
          {retry.failure && !units && (
            <LoadError
              title={t('record.units_error')}
              detail={t('record.units_error_detail')}
              error={retry.failure.error}
              {...retry.notice}
            />
          )}
          <CardList ref={list}>
            {visible.map((access) => (
              // One access per unit: with another role it is the same line, and its select keeps the focus.
              <AccessLine
                key={access.unit.id}
                slug={slug}
                access={access}
                above={namesAbove(units ?? [], access.unit.id)}
                // What an access adds is not known without the tree.
                note={units && <Note note={accessNote(units, { access, all: accesses })} />}
                editing={editing}
              />
            ))}
          </CardList>
          {hidden > 0 && (
            <Row>
              <Button variant="subtle" size="small" onClick={seeMore}>
                {t('record.see_more', { count: hidden })}
              </Button>
            </Row>
          )}
        </>
      )}
      {adding?.giving.isOpen && units && (
        <GiveAccess
          slug={slug}
          units={units}
          accesses={accesses}
          {...adding}
          // The new one may fall among the ones not shown.
          onGiven={showAll}
        />
      )}
      {help && (
        <Text size="xs" tone="muted">
          {help}
        </Text>
      )}
    </RecordSection>
  )
}

function Note({ note }: { note: AccessNote }) {
  const { t } = useTranslation(['team', 'companies'])
  if (note.kind === 'owner') return t('record.owner_note')
  if (note.kind === 'in_company') return t('record.in_company')
  if (note.kind === 'inside')
    return note.count === 0 ? t('record.only_here') : t('record.inside', { count: note.count })
  const { roleKey, unit } = note.by

  return (
    <Trans
      t={t}
      i18nKey="record.covered"
      values={{
        role: t(`companies:shell.roles.${roleKey}`, { defaultValue: roleKey }),
        unit: unit.isRoot ? t('record.the_company') : unit.name,
      }}
      components={{ name: <bdi /> }}
    />
  )
}
