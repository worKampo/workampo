import { Button } from '@workampo/ui/actions'
import { Toast } from '@workampo/ui/feedback'
import { AlertDialog } from '@workampo/ui/overlays'
import { useState } from 'react'

// Texts come from NewVersionPrompts, so this chunk shares nothing with the screens but packages/ui.
type Labels = { text: string; reload: string }

// An ink toast like the others, at the same place and with the same behaviour as the banner it replaced (ticket 313).
// Inside the status that NewVersionPrompts always renders, so it takes no role of its own (E5); the toast follows an open modal and takes its own status there.
export function NewVersionNotice({ labels, reload }: { labels: Labels; reload: () => void }) {
  return (
    <Toast tone="info" action={{ label: labels.reload, onAction: reload }}>
      {labels.text}
    </Toast>
  )
}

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
