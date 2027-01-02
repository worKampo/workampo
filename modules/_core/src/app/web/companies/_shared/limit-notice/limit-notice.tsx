import { Text } from '@workampo/ui/content'
import { Banner } from '@workampo/ui/feedback'

// What is shown instead of a form that adds something, when there are already as many as allowed: how many there are, and
// what can still be done. Never before, nor where nothing is added.
export function LimitNotice({ title, text }: { title: string; text: string }) {
  return (
    <Banner variant="warning" role="status">
      <Text weight="medium">{title}</Text>
      <Text>{text}</Text>
    </Banner>
  )
}
