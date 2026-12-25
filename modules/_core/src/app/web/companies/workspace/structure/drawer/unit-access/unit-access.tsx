import { Button } from '@workampo/ui/actions'
import { Avatar, CardList, Text } from '@workampo/ui/content'
import { EditSurface, Field, Input } from '@workampo/ui/forms'
import { Tooltip } from '@workampo/ui/overlays'
import { type ReactNode, useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { useUnits } from '#app/use-cases/companies/units/list-units/list-units.hook'
import { useUnitAccess } from '#app/use-cases/companies/units/unit-access/unit-access.hook'
import { CardRow } from '../../../../../_shared/layout/_shared/card-row'
import { Row } from '../../../../../_shared/layout/_shared/row'
import { Stack } from '../../../../../_shared/layout/_shared/stack'
import { RecordButton } from '../../../../../_shared/record/_shared/record-button'
import { RecordLink } from '../../../../../_shared/record/_shared/record-link'
import { RoleBadge } from '../../../../../_shared/roles/role-badge/role-badge'
import { PersonAvatar } from '../../../_shared/person-avatar'

const FIRST = 5

const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()

type Person = {
  memberId: string
  userId: string
  name: string | null
  email: string
  role: string
}

// A person's card: their avatar, which opens who they are, their name (and where the access comes from) and the role
// they have there. All of it but the avatar opens their record in Equipo. Whoever administers only some units does not
// see there someone whose access is above them: that one is only told of (`isSeen`).
function PersonCard({
  slug,
  person,
  isSeen = true,
  note,
}: {
  slug: string
  person: Person
  isSeen?: boolean
  note?: ReactNode
}) {
  const shown = person.name || person.email

  return (
    <CardRow linked={isSeen}>
      <Row gap="md">
        {isSeen ? (
          <PersonAvatar person={{ userId: person.userId, name: shown, state: 'member' }} />
        ) : (
          <Avatar kind="person" name={shown} />
        )}
        <Stack>
          {isSeen ? (
            <RecordLink
              to="/c/$slug/team"
              params={{ slug }}
              search={{ member: person.userId } as never}
              whole
            >
              <bdi>{shown}</bdi>
            </RecordLink>
          ) : (
            <bdi>{shown}</bdi>
          )}
          {note && (
            <Text size="xs" tone="muted">
              {note}
            </Text>
          )}
        </Stack>
      </Row>
      <RoleBadge value={person.role} />
    </CardRow>
  )
}

// «Accesos»: who has access only to this unit (the first five, a search, «Ver N más») and who reaches it from a
// unit above. There is no way to change them here: «Gestionar» goes to Equipo, with the people of this unit.
export function UnitAccess({ slug, id }: { slug: string; id: string }) {
  const { t } = useTranslation('structure')
  const access = useUnitAccess({ slug, id })
  const units = useUnits(slug).data?.items
  const [q, setQ] = useState('')
  const [all, setAll] = useState(false)

  if (access.isError) return <Text tone="negative">{t('access.load_error')}</Text>
  if (!access.data) return null

  const typed = plain(q.trim())
  const here = access.data.here.filter(
    (person) => !typed || plain(`${person.name ?? ''} ${person.email}`).includes(typed),
  )
  const visible = all || typed ? here : here.slice(0, FIRST)
  const hidden = here.length - visible.length

  return (
    <Stack gap="md">
      <Text>{t('access.only_here')}</Text>
      {access.data.here.length === 0 ? (
        <Text tone="muted">{t('access.none')}</Text>
      ) : (
        <>
          <EditSurface type="form">
            <Field label={t('access.search')}>
              {(control) => (
                <Input
                  {...control}
                  type="search"
                  placeholder={t('access.placeholder')}
                  value={q}
                  onChange={(event) => setQ(event.target.value)}
                />
              )}
            </Field>
          </EditSurface>
          {here.length === 0 && <Text tone="muted">{t('access.no_match')}</Text>}
          <CardList>
            {visible.map((person) => (
              <PersonCard key={person.memberId} slug={slug} person={person} />
            ))}
          </CardList>
          {hidden > 0 && (
            <Row>
              <Button variant="subtle" size="small" onClick={() => setAll(true)}>
                {t('access.see_more', { count: hidden })}
              </Button>
            </Row>
          )}
        </>
      )}
      {access.data.above.length > 0 && (
        <Stack gap="sm">
          <Text>{t('access.above')}</Text>
          <CardList>
            {access.data.above.map(({ person, via }) => (
              <PersonCard
                key={`${person.memberId}-${via.id}`}
                slug={slug}
                person={person}
                isSeen={units?.some((unit) => unit.id === via.id && unit.manageInside) === true}
                note={
                  <Trans
                    t={t}
                    i18nKey="access.via"
                    values={{ unit: via.name }}
                    components={{ name: <bdi /> }}
                  />
                }
              />
            ))}
          </CardList>
        </Stack>
      )}
      <Row>
        <Tooltip content={t('access.manage_label')}>
          <RecordButton
            to="/c/$slug/team"
            params={{ slug }}
            search={{ 'f.unit': id } as never}
            aria-label={t('access.manage_label')}
            onwards
          >
            {t('access.manage')}
          </RecordButton>
        </Tooltip>
      </Row>
    </Stack>
  )
}
