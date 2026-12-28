import { type ReactNode, type Ref, useContext } from 'react'
import { PlaceContext } from '../../app-shell.place-context'

// The avatar and the name of the company at the top; the rail shows the avatar alone and keeps the name for assistive
// technology.
export function CompanyLabel({
  avatar,
  name,
  nameRef,
}: {
  avatar: ReactNode
  name: string
  nameRef?: Ref<HTMLSpanElement>
}) {
  const { rail } = useContext(PlaceContext)

  return (
    <>
      {avatar}
      <span className={rail ? 'sr-only' : 'flex min-w-0 grow flex-col'}>
        <span ref={nameRef} dir="auto" className="truncate text-body leading-4 font-semibold">
          {name}
        </span>
      </span>
    </>
  )
}
