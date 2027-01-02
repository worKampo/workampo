import { Button } from '@workampo/ui/actions'
import { Text } from '@workampo/ui/content'
import { Banner } from '@workampo/ui/feedback'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { daysAgo } from '../../../../_shared/short-date/short-date'
import { RequestForm } from '../request-form/request-form'
import type { Ask, AskableLimit, LimitOf } from './limit-notice.types'

// What is shown instead of a form that adds something, when there are already as many as allowed: how many there are, and
// what can still be done. Never before, nor where nothing is added. From it more is asked for in place; while that
// waits it says who asked, and when it was left as it is, why.
export function LimitNotice({
  of,
  limit,
  title,
  text,
  ask,
}: {
  of: LimitOf
  limit: AskableLimit | undefined
  title: string
  text: string
  ask: Ask
}) {
  const { t, i18n } = useTranslation('asking')
  const [isAsking, setIsAsking] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const request = limit?.request ?? null

  // What had the focus goes away with the form, so the notice takes it.
  const close = () => {
    setIsAsking(false)
    box.current?.focus()
  }

  if (request?.status === 'waiting') {
    const { by, at } = request
    const when = daysAgo(new Date(at), { language: i18n.language, now: new Date() })
    const byOther = by.name
      ? t('limit_notice.asked_by', { name: by.name, when })
      : t('limit_notice.asked_by_someone', { when })

    return (
      <Banner ref={box} tabIndex={-1} variant="info">
        <Text weight="medium">{by.isMe ? t('limit_notice.asked_by_me', { when }) : byOther}</Text>
        <Text>{t('limit_notice.asked_text')}</Text>
      </Banner>
    )
  }
  const isKept = request?.status === 'declined' && !isAsking

  return (
    <Banner
      ref={box}
      tabIndex={-1}
      variant="warning"
      role="status"
      foot={
        isAsking && limit ? (
          <RequestForm of={of} max={limit.max ?? 0} ask={ask} onClose={close} />
        ) : (
          <Button size="small" onClick={() => setIsAsking(true)}>
            {t('limit_notice.ask')}
          </Button>
        )
      }
    >
      <Text weight="medium">
        {isKept ? t(`limit_notice.kept.${of}`, { count: limit?.max ?? 0 }) : title}
      </Text>
      <Text>{isKept ? t('limit_notice.answer', { answer: request.answer }) : text}</Text>
    </Banner>
  )
}
