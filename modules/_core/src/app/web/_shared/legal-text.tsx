import { useRouter } from '@tanstack/react-router'
import { APP_NAME } from '@workampo/i18n'
import { useTranslation } from 'react-i18next'
import type { RouterContext } from './router/_shared/router-context'

const NAMES = /<(terms|privacy)>(.*?)<\/\1>/

// The footer of the card screens and system pages. «Términos» and «Privacidad» link each to its page, which answers
// in the person's language, only when the web of this build publishes it. `accepting` is the sign-in screens' version.
// Split by hand: <Trans> would add 5 kB to the first load of every screen (web-size-budget).
export function useLegalText(accepting = false) {
  const { t } = useTranslation('common')
  const { legalPublished }: RouterContext = useRouter().options.context
  const parts = t(accepting ? 'legal.accepting' : 'legal.signed_in', {
    year: new Date().getFullYear(),
    appName: APP_NAME,
  }).split(NAMES)

  // split() gives text, key, name, text, key, name, text.
  return parts.map((part, index) => {
    if (index % 3 === 1) return null
    const text = legalPublished.find((key) => index % 3 === 2 && key === parts[index - 1])
    if (!text) return part

    return (
      // In another tab: what was typed on this screen stays.
      <a
        key={text}
        href={`/legal/${text}`}
        target="_blank"
        rel="noopener"
        className="underline underline-offset-2 hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui"
      >
        {part}
      </a>
    )
  })
}
