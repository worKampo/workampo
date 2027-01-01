import { BackofficeName } from '@workampo/ui/brand'
import { AppLoader } from '@workampo/ui/feedback'
import { useTranslation } from 'react-i18next'

// The app's loading screen with the backoffice's name, as the static copy in apps/bo/index.html. The name's label is
// not translated: its texts may not be here yet.
export function BackofficeLoader() {
  const { t } = useTranslation('common')

  return (
    <AppLoader label={t('states.loading')} name={<BackofficeName label="Backoffice" large />} />
  )
}
