import { useTranslation } from 'react-i18next'
import { Hint } from '../../../../../web/_shared/layout/_shared/hint'
import { exactDateTime, shortDateTime } from '../../../../../web/_shared/short-date/short-date'

// When a setting was changed, and the exact moment on asking.
export function ChangeTime({ at }: { at: string | number }) {
  const { i18n } = useTranslation()
  const { language } = i18n
  const date = new Date(at)

  return (
    <Hint content={exactDateTime(date, language)}>
      <time dateTime={date.toISOString()}>
        {shortDateTime(date, { language, now: new Date() })}
      </time>
    </Hint>
  )
}
