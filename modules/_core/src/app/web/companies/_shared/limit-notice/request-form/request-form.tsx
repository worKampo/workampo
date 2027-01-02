import { Button } from '@workampo/ui/actions'
import { Field, Form, FormActions, Input } from '@workampo/ui/forms'
import type { FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { PURPOSE_MAX_LENGTH } from '#domain/companies/platform-settings/limit-request/limit-request'
import type { Ask, LimitOf } from '../limit-notice/limit-notice.types'
import { useRequestForm } from './request-form.hook'

// Opened by whoever pressed «Pedir más», so it takes the focus also inside a record, where a form does not.
const takeFocus = (field: HTMLInputElement | null) => field?.focus()

// Asks for more without leaving the notice: how many in total and what for.
export function RequestForm({
  of,
  max,
  ask,
  onClose,
}: {
  of: LimitOf
  max: number
  ask: Ask
  onClose: () => void
}) {
  const { t, i18n } = useTranslation('asking')
  const form = useRequestForm({ of, max, ask, onClose })
  const figure = (value: number) => new Intl.NumberFormat(i18n.language).format(value)
  const submit = (event: FormEvent) => {
    event.preventDefault()

    return form.submit()
  }

  return (
    <Form onSubmit={submit}>
      <Field
        label={t(`limit_notice.total.${of}`)}
        help={t('limit_notice.more_than', { max: figure(max) })}
        error={form.isWrong && t('limit_notice.at_most', { max: figure(form.most) })}
      >
        {(control) => (
          <Input
            {...control}
            short
            ref={takeFocus}
            inputMode="numeric"
            autoComplete="off"
            required
            maxLength={6}
            value={form.total}
            onChange={(event) => form.setTotal(event.target.value)}
          />
        )}
      </Field>
      <Field label={t('limit_notice.purpose')}>
        {(control) => (
          <Input
            {...control}
            dir="auto"
            autoComplete="off"
            maxLength={PURPOSE_MAX_LENGTH}
            value={form.purpose}
            onChange={(event) => form.setPurpose(event.target.value)}
          />
        )}
      </Field>
      <FormActions start>
        <Button type="submit" size="small" disabled={!form.isReady} aria-busy={ask.isPending}>
          {t('limit_notice.send')}
        </Button>
        <Button variant="secondary" size="small" onClick={onClose}>
          {t('limit_notice.cancel')}
        </Button>
      </FormActions>
    </Form>
  )
}
