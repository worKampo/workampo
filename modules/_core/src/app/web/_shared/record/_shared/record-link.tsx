import { createLink } from '@tanstack/react-router'
import type { ComponentProps } from 'react'

const FOCUS =
  'rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui'

// A name inside a record that goes to its own page. `path` is a whole path in one link: `Crumbs` underlines its names,
// not their avatars.
function Anchor({ path = false, ...props }: ComponentProps<'a'> & { path?: boolean }) {
  return <a {...props} className={`${FOCUS} ${path ? 'group' : 'hover:underline'}`} />
}

export const RecordLink = createLink(Anchor)
