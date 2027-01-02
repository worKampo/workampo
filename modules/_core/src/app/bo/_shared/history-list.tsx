import { Button } from '@workampo/ui/actions'
import { History } from '@workampo/ui/content'
import { type ComponentProps, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Stack } from '../../web/_shared/layout/_shared/stack'

// Shown before «Ver N más».
const SHOWN = 5

// What happened, the latest first, and the older ones on asking.
export function HistoryList({ label, items }: ComponentProps<typeof History>) {
  const { t } = useTranslation('backoffice')
  const [all, setAll] = useState(false)
  const more = all ? 0 : items.length - SHOWN

  return (
    <Stack gap="sm">
      <History label={label} items={all ? items : items.slice(0, SHOWN)} />
      {more > 0 && (
        <Button variant="ghost" size="small" onClick={() => setAll(true)}>
          {t('platform_settings.history.more', { count: more })}
        </Button>
      )}
    </Stack>
  )
}
