import type { ReactNode } from 'react'

const SVG = {
  viewBox: '0 0 24 24',
  width: 12,
  height: 12,
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const

// Each role's icon, the same on every screen (docs/design/components.md, «Role badge»): crown, shield, person,
// eye. Decorative: the role's name is what is read.
export const RoleIcons: Record<string, ReactNode> = {
  owner: (
    <svg aria-hidden="true" {...SVG}>
      <path d="M3 8l4 4 5-7 5 7 4-4-2 11H5z" />
    </svg>
  ),
  admin: (
    <svg aria-hidden="true" {...SVG}>
      <path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" />
    </svg>
  ),
  member: (
    <svg aria-hidden="true" {...SVG}>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c0-4 4-6 8-6s8 2 8 6" />
    </svg>
  ),
  viewer: (
    <svg aria-hidden="true" {...SVG}>
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  ),
}
