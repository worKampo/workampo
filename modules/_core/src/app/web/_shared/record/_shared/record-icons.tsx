// The arrow between a value and the one it became, and the one of a button that goes to another page. The design system
// has no such sign on its own.
export const RecordIcons = {
  becomes: (label: string) => (
    <svg
      role="img"
      aria-label={label}
      viewBox="0 0 24 24"
      className="size-4 shrink-0 text-text-3 rtl:-scale-x-100"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  ),
  onwards: (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="size-4 shrink-0 rtl:-scale-x-100"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  ),
}
