import { Avatar } from '@workampo/ui/content'
import { useTranslation } from 'react-i18next'
import type {
  HistoryEntry,
  HistoryRecord,
} from '#app/use-cases/companies/history/_shared/history.types'
import { useCompanyContext } from '#app/use-cases/companies/workspace/read-context/read-context.hook'
import { personText, targetText, unitText } from '../../../../_shared/history-names'
import { Hint } from '../../../../_shared/layout/_shared/hint'
import { Row } from '../../../../_shared/layout/_shared/row'
import { Stack } from '../../../../_shared/layout/_shared/stack'
import { Crumbs } from '../../../../_shared/record/_shared/crumbs'
import { Facts } from '../../../../_shared/record/_shared/facts'
import { RecordLink } from '../../../../_shared/record/_shared/record-link'
import { RecordName } from '../../../../_shared/record/_shared/record-name'
import { exactDateTime, timeAgo } from '../../../../_shared/short-date/short-date'
import { PersonAvatar } from '../../_shared/person-avatar'
import { SupportBadge } from '../../_shared/support-badge'
import { AreaBadge } from '../_shared/area-badge'
import { RecordMore } from './record.more'

// Who, when, about what and where. `paths` comes after the rest, with the record: until then, only the units.
// A unit goes to its record in Estructura; a person's card, from their avatar, goes to theirs in Equipo.
export function RecordFacts({
  slug,
  entry,
  paths,
}: {
  slug: string
  entry: HistoryEntry
  paths: HistoryRecord['paths'] | undefined
}) {
  const { t, i18n } = useTranslation('history')
  const { actor, target } = entry
  const more = moreOf(entry)
  const date = new Date(entry.createdAt)

  return (
    <Facts
      items={[
        {
          term: t('list.who'),
          details:
            actor.type === 'support' ? (
              <SupportBadge />
            ) : (
              <Row>
                <PersonAvatar person={actor} />
                <RecordName>{personText(t, actor)}</RecordName>
              </Row>
            ),
        },
        {
          term: t('list.when'),
          details: (
            <Hint content={timeAgo(date, { language: i18n.language, now: new Date() })}>
              <RecordName>
                <time dateTime={entry.createdAt}>{exactDateTime(date, i18n.language)}</time>
              </RecordName>
            </Hint>
          ),
        },
        {
          term: t('list.about'),
          details: (
            <Row>
              {target.type === 'member' ? (
                <PersonAvatar person={target} />
              ) : (
                <Avatar kind="company" name={target.name ?? undefined} size="sm" />
              )}
              {target.type === 'unit' ? (
                <RecordLink to="/c/$slug/structure" params={{ slug }} search={{ unit: target.id }}>
                  <RecordName>{targetText(t, target)}</RecordName>
                </RecordLink>
              ) : (
                <RecordName>{targetText(t, target)}</RecordName>
              )}
              <RecordMore slug={slug} person={more.person} unit={more.targetUnit} />
            </Row>
          ),
        },
        {
          term: t('list.area'),
          details: <AreaBadge area={entry.area} />,
        },
        {
          term: t('list.where'),
          wide: true,
          details: <Places slug={slug} entry={entry} paths={paths} />,
        },
      ]}
    />
  )
}

// The whole path of each unit, one per line. A change of the company itself, or of no unit, is of the whole of it.
function Places({
  slug,
  entry,
  paths,
}: {
  slug: string
  entry: HistoryEntry
  paths: HistoryRecord['paths'] | undefined
}) {
  const { t } = useTranslation('history')
  const { units } = entry
  const { placeUnit } = moreOf(entry)
  const company = useCompanyContext(slug)
  if (units.length === 0)
    return (
      <RecordLink path to="/c/$slug/structure" params={{ slug }}>
        <Crumbs
          items={[
            {
              id: slug,
              image: <Avatar kind="company" name={company.data?.name} size="sm" />,
              name: t('where.company'),
            },
          ]}
        />
      </RecordLink>
    )

  return (
    <Stack gap="links">
      {units.map((unit, index) => (
        <Row key={unit.id} gap="xs">
          <RecordLink path to="/c/$slug/structure" params={{ slug }} search={{ unit: unit.id }}>
            <Crumbs
              items={(paths?.[index] ?? [unit]).map((step) => ({
                id: step.id,
                image: <Avatar kind="company" name={step.name ?? undefined} size="sm" />,
                name: unitText(t, step),
              }))}
            />
          </RecordLink>
          {unit === placeUnit && <RecordMore slug={slug} unit={unit} />}
        </Row>
      ))}
    </Stack>
  )
}

// Whose history a record leads to: the person it is about, and the first unit it touches, beside the target when the
// change is about that same unit and beside its path when not. A deleted account has nobody behind to look for, and the
// whole company is the list itself.
function moreOf({ target, units }: HistoryEntry) {
  const unit = units.find(({ isRoot }) => !isRoot)
  const isTarget = target.type === 'unit' && target.id === unit?.id

  return {
    person: target.type === 'member' && target.state !== 'deleted' ? target : undefined,
    targetUnit: isTarget ? unit : undefined,
    placeUnit: isTarget ? undefined : unit,
  }
}
