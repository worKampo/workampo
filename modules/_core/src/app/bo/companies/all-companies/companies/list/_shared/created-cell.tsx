import { useTranslation } from 'react-i18next'
import { Hint } from '../../../../../../web/_shared/layout/_shared/hint'
import { exactDateTime, shortDateTime } from '../../../../../../web/_shared/short-date/short-date'

// When the company was created, and the exact moment on asking.
export function CreatedCell({ at }: { at: string | number }) {
  const { i18n } = useTranslation()
  const { language } = i18n
  const created = new Date(at)

  return (
    <Hint content={exactDateTime(created, language)}>
      <time dateTime={created.toISOString()}>
        {shortDateTime(created, { language, now: new Date() })}
      </time>
    </Hint>
  )
}
