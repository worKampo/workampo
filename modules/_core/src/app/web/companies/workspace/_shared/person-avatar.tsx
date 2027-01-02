import { getRouteApi } from '@tanstack/react-router'
import { Avatar, Text } from '@workampo/ui/content'
import { PersonCard, PersonSummary } from '@workampo/ui/overlays'
import { useTranslation } from 'react-i18next'
import type { HistoryPerson } from '#app/use-cases/companies/history/_shared/history.types'
import { usePersonSummary } from '#app/use-cases/companies/members/person-summary/person-summary.hook'
import { useCopy } from '../../../_shared/copy/copy.hook'
import { personText } from '../../../_shared/history-names'
import { Badge } from '../../../_shared/layout/_shared/badge'
import { LineSkeleton } from '../../../_shared/layout/_shared/line-skeleton'
import { RecordLink } from '../../../_shared/record/_shared/record-link'

const companyRoute = getRouteApi('/c/$slug')

// A person's avatar, which opens who they are. A deleted account, or someone only invited, has no one behind to tell of.
export function PersonAvatar({
  person,
  size = 'md',
}: {
  person: HistoryPerson
  size?: 'sm' | 'md' | 'lg'
}) {
  const { t } = useTranslation('history')
  const name = personText(t, person)
  const avatarName = person.name ?? undefined
  if (person.state === 'deleted' || person.state === 'invited')
    return <Avatar kind="person" name={avatarName} size={size} />

  return (
    <PersonCard name={avatarName} size={size} label={t('person.card', { name })}>
      {person.state === 'left' ? (
        <GoneSummary person={person} />
      ) : (
        <MemberSummary person={person} />
      )}
    </PersonCard>
  )
}

function GoneSummary({ person }: { person: HistoryPerson }) {
  const { t } = useTranslation('history')

  return (
    <PersonSummary
      name={personText(t, person)}
      avatarName={person.name ?? undefined}
      status={<Badge>{t('person.gone')}</Badge>}
    />
  )
}

// Asked for when the card opens. Whoever may not see the people of the company gets the name, which the entry has.
function MemberSummary({ person }: { person: HistoryPerson }) {
  const { t } = useTranslation(['history', 'companies'])
  const { slug } = companyRoute.useParams()
  const { copyText } = useCopy()
  const { data, isPending, isDenied, isGone } = usePersonSummary({ slug, userId: person.userId })
  const name = personText(t, person)
  const avatarName = person.name ?? undefined
  if (isGone) return <GoneSummary person={person} />
  if (isDenied) return <PersonSummary name={name} avatarName={avatarName} />
  if (isPending)
    return (
      <PersonSummary
        name={name}
        avatarName={avatarName}
        status={<LineSkeleton label={t('person.loading')} />}
      />
    )
  if (!data)
    return (
      <PersonSummary
        name={name}
        avatarName={avatarName}
        status={<Text size="xs">{t('person.load_error')}</Text>}
      />
    )
  const isActive = data.status === 'active'

  return (
    <PersonSummary
      name={data.name ?? name}
      avatarName={data.name ?? avatarName}
      roles={data.roles
        .map(({ roleKey, unit }) =>
          t('person.role_in', {
            role: t(`companies:shell.roles.${roleKey}`, { defaultValue: roleKey }),
            unit: unit.isRoot ? t('person.whole_company') : unit.name,
          }),
        )
        .join('; ')}
      status={
        <Badge tone={isActive ? 'positive' : 'plain'}>
          {t(isActive ? 'person.active' : 'person.suspended')}
        </Badge>
      }
      email={{
        address: data.email,
        copyLabel: t('person.copy_email'),
        onCopy: () => void copyText(data.email, t('person.email_copied')),
      }}
      // Whoever may read this may open them in Equipo.
      footer={
        <RecordLink
          to="/c/$slug/team"
          params={{ slug }}
          search={{ member: person.userId } as never}
        >
          {t('person.see_in_team')}
        </RecordLink>
      }
    />
  )
}
