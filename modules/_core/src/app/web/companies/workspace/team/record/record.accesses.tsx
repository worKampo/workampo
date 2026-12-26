import { Button } from '@workampo/ui/actions'
import { Avatar, CardList, Text } from '@workampo/ui/content'
import { useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { useUnits } from '#app/use-cases/companies/units/list-units/list-units.hook'
import { CardRow } from '../../../../_shared/layout/_shared/card-row'
import { Row } from '../../../../_shared/layout/_shared/row'
import { Stack } from '../../../../_shared/layout/_shared/stack'
import { LoadError } from '../../../../_shared/load-error'
import { RecordName } from '../../../../_shared/record/_shared/record-name'
import { RecordSection } from '../../../../_shared/record/_shared/record-section'
import { RoleBadge } from '../../../../_shared/roles/role-badge/role-badge'
import { unitPath } from '../_shared/unit-path/unit-path'
import {
  type Access,
  type AccessNote,
  accessNote,
  strongestFirst,
} from './access-notes/access-notes'

const FIRST = 5

const keyOf = ({ roleKey, unit }: Access) => `${roleKey}-${unit.id}`

// The accesses of a person, read-only: the role, where, and what each one adds to the others. An access in a unit also
// covers everything inside it.
export function RecordAccesses({
  slug,
  accesses,
  isOwn,
}: {
  slug: string
  accesses: Access[]
  isOwn: boolean
}) {
  const { t } = useTranslation('team')
  const tree = useUnits(slug)
  const units = tree.data?.items
  const [all, setAll] = useState(false)
  const ordered = strongestFirst(units ?? [], accesses)
  const visible = all ? ordered : ordered.slice(0, FIRST)
  const hidden = accesses.length - visible.length
  const isOwner = accesses.some(({ roleKey }) => roleKey === 'owner')
  const others = isOwn ? 'record.own_help' : 'record.sum_help'

  return (
    <RecordSection title={t('record.accesses')}>
      {accesses.length === 0 ? (
        <Text tone="muted">{t('record.none')}</Text>
      ) : (
        <>
          {tree.isError && !units && (
            <LoadError
              title={t('record.units_error')}
              detail={t('record.units_error_detail')}
              error={tree.error}
              onRetry={() => void tree.refetch()}
            />
          )}
          <CardList>
            {visible.map((access) => (
              <CardRow key={keyOf(access)}>
                <Row gap="md">
                  <Avatar kind="company" name={access.unit.name ?? undefined} />
                  <Stack gap="xs">
                    <Row wrap>
                      <RoleBadge value={access.roleKey} />
                      <RecordName>
                        {access.unit.isRoot
                          ? t('list.whole_company')
                          : unitPath(units ?? [], access.unit)}
                      </RecordName>
                    </Row>
                    {/* What an access adds is not known without the tree. */}
                    {units && (
                      <Text size="xs" tone="muted">
                        <Note note={accessNote(units, { access, all: accesses })} />
                      </Text>
                    )}
                  </Stack>
                </Row>
              </CardRow>
            ))}
          </CardList>
          {hidden > 0 && (
            <Row>
              <Button variant="subtle" size="small" onClick={() => setAll(true)}>
                {t('record.see_more', { count: hidden })}
              </Button>
            </Row>
          )}
        </>
      )}
      <Text size="xs" tone="muted">
        {t(isOwner ? 'record.owner_help' : others)}
      </Text>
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
