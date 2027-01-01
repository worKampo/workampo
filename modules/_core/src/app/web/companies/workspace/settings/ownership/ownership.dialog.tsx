import { Link } from '@tanstack/react-router'
import { Button, buttonClassName } from '@workampo/ui/actions'
import { Text } from '@workampo/ui/content'
import { Banner } from '@workampo/ui/feedback'
import { PlainDialog } from '@workampo/ui/overlays'
import { useTranslation } from 'react-i18next'
import { useOwnerCandidates } from '#app/use-cases/companies/settings/list-owner-candidates/list-owner-candidates.hook'
import { firstName } from '../../../../_shared/first-name/first-name'
import { LoadError } from '../../../../_shared/load-error'
import { pageTitle } from '../../../../_shared/page-title-focus/page-title-focus'
import { RecordSkeleton } from '../../../../_shared/record/_shared/record-skeleton'
import { OwnershipChoice } from './ownership.choice'
import { usePassing } from './ownership.hook'

// «Transferir la propiedad»: choose one of the administrators of the whole company. With none, where to make one.
export function OwnershipDialog({
  slug,
  company,
  onClose,
  onPassed,
  onNotOwner,
}: {
  slug: string
  company: string
  onClose: () => void
  onPassed: (to: string) => void
  // It was already someone else's.
  onNotOwner: () => void
}) {
  const { t } = useTranslation('settings')
  const candidates = useOwnerCandidates(slug)
  const people = candidates.data?.items
  const isEmpty = people?.length === 0
  const passing = usePassing({ slug, people, onPassed, onNotOwner })
  const { chosen, refused, busy } = passing
  // While the request is out the dialog stays: what comes after belongs to its answer.
  const close = () => {
    if (!busy) onClose()
  }

  return (
    <PlainDialog
      title={t('transfer.title')}
      closeLabel={t('transfer.close')}
      staysOpen
      onCancel={close}
      returnFocus={pageTitle}
      actions={
        <>
          <Button variant="secondary" onClick={close}>
            {t('transfer.cancel')}
          </Button>
          {isEmpty ? (
            <Link to="/c/$slug/team" params={{ slug }} className={buttonClassName()}>
              {t('transfer.team')}
            </Link>
          ) : (
            <Button
              disabled={!chosen}
              aria-busy={busy || undefined}
              onClick={() => void passing.submit()}
            >
              {chosen ? t('transfer.submit_to', { name: firstName(chosen) }) : t('transfer.submit')}
            </Button>
          )}
        </>
      }
    >
      {refused && <Banner variant="warning">{t('transfer.unavailable', { name: refused })}</Banner>}
      {people && !isEmpty && (
        <OwnershipChoice
          people={people}
          chosen={chosen}
          company={company}
          onChoose={passing.choose}
        />
      )}
      {isEmpty && <Text tone="muted">{t('transfer.nobody')}</Text>}
      {!people && candidates.isError && (
        <LoadError
          title={t('transfer.load_error')}
          detail={t('transfer.load_error_detail')}
          error={candidates.error}
          busy={candidates.isFetching}
          onRetry={() => void candidates.refetch()}
        />
      )}
      {!people && !candidates.isError && <RecordSkeleton label={t('transfer.loading')} />}
    </PlainDialog>
  )
}
