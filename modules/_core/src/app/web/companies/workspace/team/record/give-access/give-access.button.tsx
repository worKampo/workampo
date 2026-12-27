import { Button } from '@workampo/ui/actions'
import { Tooltip } from '@workampo/ui/overlays'
import { useTranslation } from 'react-i18next'
import { WorkspaceIcons } from '../../../_shared/workspace-icons'
import type { Giving } from './give-access.hook'

// The «+» beside the sentence of the accesses: it opens the block and is not there while it is open.
export function GiveAccessButton({ giving: { isOpen, open, buttonRef } }: { giving: Giving }) {
  const { t } = useTranslation('team')
  if (isOpen) return null

  return (
    <Tooltip content={t('access.give')} hideOnTouch>
      <Button
        ref={buttonRef}
        variant="subtle"
        size="icon"
        aria-label={t('access.give')}
        onClick={open}
      >
        {WorkspaceIcons.plus}
      </Button>
    </Tooltip>
  )
}
