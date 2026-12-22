import { ErrorBlock } from '@workampo/ui/layout'
import { Trans, useTranslation } from 'react-i18next'

// What a drawer opened by link shows when the record is not for the person: the same block as the page, inside
// the drawer. 403: the section is theirs but not this action; 404: the record is outside their branch, and it
// does not say that it exists. `place` is the company (or area) name, in any script.
export function DrawerAccess({ kind, place }: { kind: 'forbidden' | 'not_found'; place: string }) {
  const { t } = useTranslation('common')
  const name = <bdi />

  return kind === 'forbidden' ? (
    <ErrorBlock
      level="h2"
      status="warning"
      title={t('no_access.title')}
      body={
        <Trans t={t} i18nKey="no_access.record_body" values={{ place }} components={{ name }} />
      }
      code={t('no_access.code')}
    />
  ) : (
    <ErrorBlock
      level="h2"
      status="info"
      title={
        <Trans t={t} i18nKey="no_access.not_found_title" values={{ place }} components={{ name }} />
      }
      body={t('no_access.not_found_body')}
      code={t('no_access.not_found_code')}
    />
  )
}
