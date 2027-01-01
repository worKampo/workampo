import { Button } from '@workampo/ui/actions'
import { focusDrawerTitle } from '@workampo/ui/overlays'
import { type MouseEvent, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { RecordEnd } from '../../../../_shared/record/_shared/record-end'
import { RecordIcons } from '../../../../_shared/record/_shared/record-icons'
import { useUndo } from '../../_shared/undo.hook'

// «Deshacer» of the change of this record: it acts at once, asking nothing, since the undo can be undone too. It goes with
// the press, so the focus moves to the title; it is back only if the undo failed, not if the record could not be read again.
export function RecordUndo({ slug, id }: { slug: string; id: string }) {
  const { t } = useTranslation('common')
  const undo = useUndo(slug)
  const [isUndoing, setUndoing] = useState(false)
  const [isUndone, setUndone] = useState(false)
  if (isUndoing || isUndone) return null

  const press = async (event: MouseEvent<HTMLElement>) => {
    focusDrawerTitle(event.currentTarget)
    setUndoing(true)
    await undo(id, { onUndone: () => setUndone(true) })
    setUndoing(false)
  }

  return (
    <RecordEnd>
      <Button variant="secondary" size="small" onClick={(event) => void press(event)}>
        {RecordIcons.undo}
        {t('undo.action')}
      </Button>
    </RecordEnd>
  )
}
