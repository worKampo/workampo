import { lazy, Suspense } from 'react'
import { useTranslation } from 'react-i18next'
import { PlainReference } from './system-pages.plain-reference'

// Lazy to keep its tooltip out of the entry bundle: a reference means the API answered, so the code
// was loading; a failed code load has no reference and needs none.
const CopyableReference = lazy(() =>
  import('./system-pages.error-reference').then(
    ({ CopyableReference }) => ({ default: CopyableReference }),
    () => ({ default: PlainReference }),
  ),
)

export function Reference({ reference }: { reference: string }) {
  const { t } = useTranslation('common')
  const labels = {
    line: t('system_pages.reference.label', { reference }),
    copy: t('system_pages.reference.copy_label'),
    copied: t('system_pages.reference.copied'),
    copiedStatus: t('system_pages.reference.copied_status'),
    copyFailed: t('system_pages.reference.copy_failed'),
  }

  return (
    <Suspense fallback={<PlainReference reference={reference} labels={labels} />}>
      <CopyableReference reference={reference} labels={labels} />
    </Suspense>
  )
}
