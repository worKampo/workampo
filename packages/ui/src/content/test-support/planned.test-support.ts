import type { ComponentType } from 'react'

// Ticket #542: `AutoAvatar` (planned module `content/auto-avatar.tsx`), loaded at run time through a computed
// path so a missing module fails only the `it.fails` test that needs it. The shape is the contract.
export type AutoAvatarResult =
  | { status: 'saved' }
  | { status: 'invalid'; error: string }
  | { status: 'failed' }

type AutoAvatarLabels = {
  change: string
  remove: string
  saved: string
  wrongType: string
  tooBig: string
}

type AutoAvatarProps = {
  kind: 'person' | 'company'
  name: string
  src?: string | undefined
  size?: 'md' | 'lg'
  onSave: (file: File | null) => Promise<AutoAvatarResult> | AutoAvatarResult
  readOnly?: boolean | undefined
  labels: AutoAvatarLabels
}

const AUTO_AVATAR = '../auto-avatar'

export async function loadAutoAvatar() {
  const module: unknown = await import(/* @vite-ignore */ AUTO_AVATAR)
  const { AutoAvatar } = module as {
    AutoAvatar?: ComponentType<AutoAvatarProps>
  }
  if (!AutoAvatar) throw new Error('auto-avatar is not built yet')
  return AutoAvatar
}
