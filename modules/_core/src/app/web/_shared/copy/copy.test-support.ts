import { vi } from 'vitest'

export type UseCopy = () => {
  copyText: (text: string, done?: string) => Promise<void>
  copyLink: (url?: string) => Promise<void>
}

export const loadCopyHook = () => import('./copy.hook') as Promise<{ useCopy: UseCopy }>

// jsdom has no clipboard. `allow` records what is written; `refuse` rejects as a browser without permission does; `missing` has no clipboard at all (an insecure page).
export function stubClipboard(mode: 'allow' | 'refuse' | 'missing' = 'allow') {
  const writeText = vi.fn(async (text: string) => {
    if (mode === 'refuse') throw new DOMException('Write permission denied.', 'NotAllowedError')
    return void text
  })
  Object.defineProperty(navigator, 'clipboard', {
    value: mode === 'missing' ? undefined : { writeText },
    configurable: true,
  })

  return writeText
}
