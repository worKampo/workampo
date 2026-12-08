import { Toast } from '@workampo/ui/feedback'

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
