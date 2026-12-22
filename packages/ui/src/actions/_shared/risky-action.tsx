import type { ComponentProps } from 'react'
import { Button } from '../button/button'

// Danger outline by default; neutral (Secondary) for what destroys nothing, as transferring the ownership.
export function RiskyAction({
  tone = 'danger',
  ...props
}: Omit<ComponentProps<typeof Button>, 'variant' | 'size'> & { tone?: 'danger' | 'neutral' }) {
  return (
    <Button
      variant={tone === 'danger' ? 'destructive-outline' : 'secondary'}
      size="small"
      aria-haspopup="dialog"
      {...props}
    />
  )
}
