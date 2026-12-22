import type { ErrorComponentProps } from '@tanstack/react-router'
import { Button } from '@workampo/ui/actions'
import { SystemPage } from '@workampo/ui/layout'
import { useTranslation } from 'react-i18next'
import { ApiError } from '#app/use-cases/_shared/api-error/api-error'
import { useDocumentTitle } from '../document-title/document-title'
import { useLegalText } from '../legal-text'
import { useReloadAfterChunkError } from '../new-version/chunk-reload/chunk-reload'
import { HomeLink } from './system-pages.home-link'
import { Reference } from './system-pages.reference'

// Never shows error.message or the stack; the reference only when the server gave a valid one.
export function ErrorPage({ error }: ErrorComponentProps) {
  const { t } = useTranslation('common')
  useDocumentTitle(t('system_pages.error.title'))
  const legal = useLegalText()
  const isReloading = useReloadAfterChunkError(error)
  const reference = error instanceof ApiError ? error.reference : undefined
  if (isReloading) return null

  return (
    <SystemPage
      title={t('system_pages.error.title')}
      body={t('system_pages.error.body')}
      code={t('system_pages.error.code')}
      reference={reference && <Reference reference={reference} />}
      actions={
        <>
          <Button onClick={() => window.location.reload()}>{t('system_pages.error.retry')}</Button>
          <HomeLink />
        </>
      }
      legal={legal}
    />
  )
}
