import { Button } from '@workampo/ui/actions'
import { Tooltip } from '@workampo/ui/overlays'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { RowIcons } from '../../../../../_shared/layout/_shared/row-icons'
import { useSavedDatum } from '../../../_shared/saved-field/saved-field.hook'
import type { Access } from '../access-notes/access-notes'
import type { AccessEditing } from './access-line.types'

// docs/design/patterns.md, "Focus after removing": the ✕ of the next line or, with none, of the one before.
const besideOf = (button: HTMLElement) => {
  const line = button.closest('li')
  const beside = line?.nextElementSibling ?? line?.previousElementSibling

  // The last button of its line: before it is the one that tells the role.
  return [...(beside?.querySelectorAll('button') ?? [])].at(-1)
}

// ✕: takes the access away at once, with no question, since its toast offers «Deshacer». The only one a person has stays,
// and the button says why.
export function AccessRemove({
  slug,
  access,
  place,
  editing: { remove, onlyOne },
}: {
  slug: string
  access: Access
  place: string
  editing: AccessEditing
}) {
  const { t } = useTranslation(['team', 'companies'])
  const save = useSavedDatum(slug)
  const [isBusy, setBusy] = useState(false)
  const role = t(`companies:shell.roles.${access.roleKey}`, { defaultValue: access.roleKey })

  async function press(button: HTMLElement) {
    if (onlyOne !== undefined || isBusy) return
    const beside = besideOf(button)
    setBusy(true)
    await save(remove(access))
    setBusy(false)
    // Only when the line took the focus away with it.
    requestAnimationFrame(() => {
      if (!button.isConnected && document.activeElement === document.body) beside?.focus()
    })
  }

  return (
    // On touch there is no tooltip, but a tap on the one that does nothing has to say why.
    <Tooltip
      content={onlyOne ?? t('access.remove')}
      {...(onlyOne === undefined ? { hideOnTouch: true } : { openOnPress: true })}
    >
      <Button
        variant="secondary"
        size="icon"
        aria-label={t('access.remove_in', { role, place })}
        aria-disabled={onlyOne !== undefined || undefined}
        aria-busy={isBusy || undefined}
        onClick={(event) => void press(event.currentTarget)}
      >
        {!isBusy && RowIcons.remove}
      </Button>
    </Tooltip>
  )
}
