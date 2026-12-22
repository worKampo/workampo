import { Button } from '@workampo/ui/actions'
import { Banner } from '@workampo/ui/feedback'
import { useTranslation } from 'react-i18next'
import { ApiError } from '#app/use-cases/_shared/api-error/api-error'
import { Stack } from '../../../_shared/layout/_shared/stack'
import { Reference } from '../../../_shared/system-pages/system-pages.reference'

// The notice that the structure could not be loaded, with the reference of the failure and a retry.
export function LoadError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const { t } = useTranslation('structure')
  const reference = error instanceof ApiError ? error.reference : undefined

  return (
    <Banner
      variant="negative"
      action={
        <Button variant="secondary" size="small" onClick={onRetry}>
          {t('page.retry')}
        </Button>
      }
    >
      <Stack>
        <span>
          <strong>{t('page.load_error')}</strong> {t('page.load_error_detail')}
        </span>
        {reference && <Reference reference={reference} />}
      </Stack>
    </Banner>
  )
}
