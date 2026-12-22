function Spinner() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      className="absolute size-3 animate-spin text-info motion-reduce:animate-none"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
    >
      <path d="M8 2a6 6 0 1 0 6 6" strokeLinecap="round" />
    </svg>
  )
}

function Check() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      className="size-4"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="m3.5 8.5 3 3 6-7" />
    </svg>
  )
}

export const MenuRadioIcons = { Spinner, Check }
