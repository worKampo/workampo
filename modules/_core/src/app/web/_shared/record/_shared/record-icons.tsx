// The arrow between a value and the one it became, the one of a button that goes to another page, the history of a datum
// and the arrow back, in the colour of its button or, in «Deshacer», the only red of it. The design system has no such
// sign on its own.
const back = (colour: string) => (
  <svg
    aria-hidden="true"
    viewBox="0 0 24 24"
    className={`size-4 shrink-0 rtl:-scale-x-100 ${colour}`}
    fill="none"
    stroke="currentColor"
    strokeWidth={1.5}
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
  </svg>
)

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
  history: (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="size-4 shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M3 12a9 9 0 1 0 3-6.7M3 4v5h5M12 7v5l3 2" />
    </svg>
  ),
  back: back(''),
  undo: back('text-neg'),
}
