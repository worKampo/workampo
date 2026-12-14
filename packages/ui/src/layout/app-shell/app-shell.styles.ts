export const iconButton =
  'inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-text-1 hover:bg-nav-hover hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui max-lg:size-11'

// The list, the only part of the sidebar that scrolls: each place runs it to its panel's edges, where NavItem draws
// its mark; -my-1 py-1 keeps room for focus outlines. `.sidebar-scroll` (styles.css) is its thin bar. `*:shrink-0`: a long list scrolls, its items never shrink below their height.
export const navList =
  'sidebar-scroll relative -my-1 flex min-h-0 grow touch-pan-y flex-col gap-1 overflow-y-auto py-1 *:shrink-0'
