const line = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const

// A circle with a glyph inside, in the tone its owner gives through the class.
const banner = (glyph: string) => (className: string) => (
  <svg aria-hidden="true" {...line} strokeWidth="1.5" className={className}>
    <circle cx="12" cy="12" r="9" />
    <path d={glyph} />
  </svg>
)

// Each takes the class that sizes and tints it: its owner picks them by tone.
export const FeedbackIcons = {
  bannerNegative: banner('M12 8v5M12 16h.01'),
  bannerInfo: banner('M12 11v5M12 8h.01'),
  bannerMail: (className: string) => (
    <svg aria-hidden="true" {...line} strokeWidth="1.5" className={className}>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="m3 7 9 6 9-6" />
    </svg>
  ),
  bannerWarning: (className: string) => (
    <svg aria-hidden="true" {...line} strokeWidth="1.5" className={className}>
      <path d="M12 9v4M12 17h.01" />
      <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />
    </svg>
  ),
  // A paper plane: something to send.
  send: (className: string) => (
    <svg aria-hidden="true" {...line} strokeWidth="1.5" className={className}>
      <path d="M22 2 11 13" />
      <path d="M22 2l-7 20-4-9-9-4z" />
    </svg>
  ),
  toastSuccess: (className: string) => (
    <svg aria-hidden="true" {...line} strokeWidth="2" className={className}>
      <path d="m5 12 5 5 9-10" />
    </svg>
  ),
  toastError: (className: string) => (
    <svg aria-hidden="true" {...line} strokeWidth="2" className={className}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v6M12 16.5h.01" />
    </svg>
  ),
  // The reload glyph: something the page offers (the new version, ticket 313).
  toastInfo: (className: string) => (
    <svg aria-hidden="true" {...line} strokeWidth="2" className={className}>
      <path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8M21 3v5h-5" />
    </svg>
  ),
  toastClose: (
    <svg aria-hidden="true" {...line} strokeWidth="2" className="size-4">
      <path d="M18 6 6 18M6 6l12 12" />
    </svg>
  ),
  copy: (
    <svg aria-hidden="true" {...line} strokeWidth="1.5" className="size-4">
      <rect x="9" y="9" width="11" height="11" rx="2" />
      <path d="M5 15V6a2 2 0 0 1 2-2h8" />
    </svg>
  ),
  copied: (
    <svg aria-hidden="true" {...line} strokeWidth="1.5" className="size-4 text-pos">
      <path d="m5 12 5 5 9-10" />
    </svg>
  ),
}
