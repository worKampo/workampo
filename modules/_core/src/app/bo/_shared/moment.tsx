import { useTranslation } from 'react-i18next'
import { Hint } from '../../web/_shared/layout/_shared/hint'
import { exactDateTime, shortDateTime } from '../../web/_shared/short-date/short-date'

// When something happened, and the exact moment on asking.
export function Moment({ at }: { at: string | number }) {
  const { i18n } = useTranslation()
  const { language } = i18n
  const moment = new Date(at)

  return (
    <Hint content={exactDateTime(moment, language)}>
      <time dateTime={moment.toISOString()}>
        {shortDateTime(moment, { language, now: new Date() })}
      </time>
    </Hint>
  )
}
