import { Fragment } from 'react'
import { useTranslation } from 'react-i18next'

// Who of the team made a change and why. `team` says they are support, where the customer's people are beside them.
export function ChangeBy({
  by,
  reason,
  team,
}: {
  by: string | null
  reason: string | null
  team?: string
}) {
  const { t } = useTranslation('backoffice')
  const parts = [
    { id: 'by', text: by && <bdi>{by}</bdi> },
    { id: 'team', text: team },
    {
      id: 'reason',
      text: reason && (
        <>
          {t('platform_settings.history.reason')} <bdi>{reason}</bdi>
        </>
      ),
    },
  ].filter(({ text }) => text)

  return (
    <span>
      {parts.map(({ id, text }, index) => (
        <Fragment key={id}>
          {index > 0 && ' · '}
          {text}
        </Fragment>
      ))}
    </span>
  )
}
