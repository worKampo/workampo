const svg = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  className: 'size-5',
} as const

export const AppShellIcons = {
  // The mark of a button that opens a menu above it.
  chevronUp: (
    <svg aria-hidden="true" {...svg} className="size-4 shrink-0 text-text-2">
      <path d="m6 15 6-6 6 6" />
    </svg>
  ),
  // The mark of the account button of a card screen's top bar, whose menu opens downwards.
  chevronDown: (
    <svg aria-hidden="true" {...svg} className="size-4 shrink-0 text-text-2 max-sm:hidden">
      <path d="m6 9 6 6 6-6" />
    </svg>
  ),
  // The end of a menu section's button: it points down and turns when the options are open.
  chevron: (
    <svg aria-hidden="true" {...svg} className="size-4 shrink-0 text-text-2">
      <path d="m6 9 6 6 6-6" />
    </svg>
  ),
  about: (
    <svg aria-hidden="true" {...svg} className="size-5 shrink-0">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5M12 8h.01" />
    </svg>
  ),
  menu: (
    <svg aria-hidden="true" {...svg}>
      <path d="M4 6h16M4 12h16M4 18h16" />
    </svg>
  ),
  close: (
    <svg aria-hidden="true" {...svg}>
      <path d="M18 6 6 18M6 6l12 12" />
    </svg>
  ),
  panel: (
    <svg aria-hidden="true" {...svg} className="size-5 rtl:-scale-x-100">
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M9 4v16" />
    </svg>
  ),
  pin: (
    <svg aria-hidden="true" {...svg}>
      <path d="M12 17v5" />
      <path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z" />
    </svg>
  ),
  // The pinned sidebar's «Soltar»: the pin crossed out.
  pinOff: (
    <svg aria-hidden="true" {...svg}>
      <path d="M12 17v5" />
      <path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z" />
      <path d="m3 3 18 18" />
    </svg>
  ),
}
