import { CopyButton } from '@workampo/ui/actions'
import { Text } from '@workampo/ui/content'
import { useTranslation } from 'react-i18next'
import { CardRow } from '../../../../_shared/layout/_shared/card-row'
import { Stack } from '../../../../_shared/layout/_shared/stack'
import { useAppAddress } from '../../_shared/app-address/app-address.hook'

// The address of the company, only to be seen and copied: plain text, not a field that is off.
export function CompanyAddress({ slug }: { slug: string }) {
  const { t } = useTranslation(['settings', 'companies'])
  const { address, copy } = useAppAddress(slug)

  return (
    <CardRow>
      <Stack grow>
        <Text size="xs" tone="muted">
          {t('address.label')}
        </Text>
        <Text weight="medium" dir="ltr">
          {address}
        </Text>
      </Stack>
      <CopyButton label={t('companies:company_home.copy_address')} onCopy={copy} />
    </CardRow>
  )
}
