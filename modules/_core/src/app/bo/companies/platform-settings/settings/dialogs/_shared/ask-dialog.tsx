import { Button } from '@workampo/ui/actions'
import { Form } from '@workampo/ui/forms'
import { AlertDialog } from '@workampo/ui/overlays'
import { type ReactNode, useId } from 'react'
import { useTranslation } from 'react-i18next'
import { pageTitle } from '../../../../../../web/_shared/page-title-focus/page-title-focus'
import { menuButtonOf } from '../../../../../../web/_shared/row-focus'

// What every change of a limit asks before it is done: its fields, and a button that waits for them to be right.
export function AskDialog({
  settingId,
  title,
  description,
  confirm,
  ready,
  busy,
  onConfirm,
  onClose,
  children,
}: {
  settingId: string
  title: string
  description: string
  confirm: { label: string; danger?: boolean }
  ready: boolean
  busy: boolean
  onConfirm: () => void
  onClose: () => void
  children: ReactNode
}) {
  const { t } = useTranslation('backoffice')
  const form = useId()
  // While the request is out the dialog stays: what comes after belongs to its answer.
  const close = () => {
    if (!busy) onClose()
  }

  return (
    <AlertDialog
      open
      title={title}
      description={description}
      onCancel={close}
      returnFocus={() => menuButtonOf(settingId) ?? pageTitle()}
      actions={
        <>
          <Button variant="secondary" onClick={close}>
            {t('platform_settings.form.cancel')}
          </Button>
          <Button
            type="submit"
            form={form}
            variant={confirm.danger ? 'danger' : 'primary'}
            disabled={!ready}
            aria-busy={busy || undefined}
          >
            {confirm.label}
          </Button>
        </>
      }
    >
      <Form
        id={form}
        focusFirstField={false}
        onSubmit={(event) => {
          event.preventDefault()
          if (ready && !busy) onConfirm()
        }}
      >
        {children}
      </Form>
    </AlertDialog>
  )
}
