import { Button } from '@workampo/ui/actions'
import { Banner } from '@workampo/ui/feedback'
import { useTranslation } from 'react-i18next'
import { ApiError } from '#app/use-cases/_shared/api-error/api-error'
import { Stack } from './layout/_shared/stack'
import { Reference } from './system-pages/system-pages.reference'

// The notice that a page's data could not be loaded, with what is safe, the reference of the failure and a retry.
export function LoadError({
  title,
  detail,
  error,
  onRetry,
}: {
  title: string
  detail: string
  error: unknown
  onRetry: () => void
}) {
  const { t } = useTranslation('common')
  const reference = error instanceof ApiError ? error.reference : undefined

  return (
    <Banner
      variant="negative"
      action={
        <Button variant="secondary" size="small" onClick={onRetry}>
          {t('system_pages.error.retry')}
        </Button>
      }
    >
      <Stack>
        <span>
          <strong>{title}</strong> {detail}
        </span>
        {reference && <Reference reference={reference} />}
      </Stack>
    </Banner>
  )
}
