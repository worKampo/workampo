export type AutoAvatarResult =
  | { status: 'saved' }
  | { status: 'invalid'; error: string }
  | { status: 'failed' }

export type AutoAvatarLabels = {
  change: string
  remove: string
  saved: string
  wrongType: string
  tooBig: string
}

export type AutoAvatarSave = (file: File | null) => Promise<AutoAvatarResult> | AutoAvatarResult
