import type { ReactNode } from 'react'
import { Wordmark } from '../../../../brand/_shared/wordmark'
import { LogoMark } from '../../../../brand/logo-mark/logo-mark'

// Inside a quiet item: the product, its logo and its name, over a line of small print such as its version.
export function MenuProduct({ children }: { children: ReactNode }) {
  return (
    <>
      <LogoMark size={28} tight />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-body text-text">
          <Wordmark />
        </span>{' '}
        <span>{children}</span>
      </span>
    </>
  )
}
