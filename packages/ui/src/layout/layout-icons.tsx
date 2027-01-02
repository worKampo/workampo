const svg = {
  viewBox: '0 0 24 24',
  className: 'size-5',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.75,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const

export const LayoutIcons = {
  // The glyph of a system page by status; the `warning` one is the lock below.
  negative: (
    <svg aria-hidden="true" {...svg}>
      <path d="M12 3.5 2.8 19.5h18.4z" />
      <path d="M12 10v4.5M12 17.2v.1" />
    </svg>
  ),
  // The same sign, small, beside the name of a tab that has something to look at.
  notice: (
    <svg aria-hidden="true" {...svg} className="size-4">
      <path d="M12 3.5 2.8 19.5h18.4z" />
      <path d="M12 10v4.5M12 17.2v.1" />
    </svg>
  ),
  // Something waits for an answer there.
  dot: <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />,
  info: (
    <svg aria-hidden="true" {...svg}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="m15.5 8.5-2 5-5 2 2-5z" />
    </svg>
  ),
  // The lock of a page the person's role does not use (the in-app 403).
  lock: (
    <svg aria-hidden="true" {...svg}>
      <rect x="5" y="11" width="14" height="9.5" rx="2" />
      <path d="M8 11V7.5a4 4 0 0 1 8 0V11" />
    </svg>
  ),
  // The question mark of the page's help link.
  help: (
    <svg aria-hidden="true" {...svg} className="size-4" strokeWidth={1.5}>
      <circle cx="12" cy="12" r="9" />
      <path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5v.7M12 17h.01" />
    </svg>
  ),
}
