import { APP_NAME } from '@workampo/i18n'
import { useTranslation } from 'react-i18next'

// The footer text of the card screens and system pages; «Términos» and «Privacidad» stay plain text
// until the legal pages exist. `accepting` is the sign-in screens' version.
export function useLegalText(accepting = false) {
  const { t } = useTranslation('common')
  return t(accepting ? 'legal.accepting' : 'legal.signed_in', {
    year: new Date().getFullYear(),
    appName: APP_NAME,
  })
}
