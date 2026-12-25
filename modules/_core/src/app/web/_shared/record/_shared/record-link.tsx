import { createLink } from '@tanstack/react-router'
import type { ComponentProps } from 'react'

// A finger's room, without moving what is around.
const TOUCH = 'pointer-coarse:-my-3 pointer-coarse:py-3'
const FOCUS =
  'rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui'

// A name inside a record that goes to its own page. `path` is a whole path in one link: `Crumbs` underlines its names,
// not their avatars. `whole`: it takes all of the `CardRow` it is in, whose hover already says it.
function Anchor({
  path = false,
  whole = false,
  ...props
}: ComponentProps<'a'> & { path?: boolean; whole?: boolean }) {
  const own = whole ? 'after:absolute after:inset-0' : 'hover:underline'

  return <a {...props} className={`${FOCUS} ${TOUCH} ${path ? 'group' : own}`} />
}

export const RecordLink = createLink(Anchor)
