import { Button } from '@workampo/ui/actions'
import { AlertDialog } from '@workampo/ui/overlays'
import { useState } from 'react'

// Texts come from NewVersionPrompts, so this chunk shares nothing with the screens but packages/ui.
type Labels = { text: string; reload: string }

// Only its button reloads (R7); it stays busy until the page unloads (E6).
export function OutdatedDialog({
  labels,
  reload,
}: {
  labels: Labels & { title: string }
  reload: () => void
}) {
  const [isReloading, setIsReloading] = useState(false)

  return (
    <AlertDialog
      open
      title={labels.title}
      description={labels.text}
      actions={
        <Button
          aria-busy={isReloading}
          onClick={() => {
            setIsReloading(true)
            reload()
          }}
        >
          {labels.reload}
        </Button>
      }
    />
  )
}
