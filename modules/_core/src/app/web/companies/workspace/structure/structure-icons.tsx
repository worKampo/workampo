const SVG = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.75,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const

export const StructureIcons = {
  // «Nueva»: the plus at the start of the head's button.
  plus: (
    <svg aria-hidden="true" {...SVG} width={16} height={16}>
      <path d="M12 5v14M5 12h14" />
    </svg>
  ),
  // The tree of units, the context's icon of the empty state.
  tree: (
    <svg aria-hidden="true" {...SVG} width={24} height={24}>
      <rect x="9" y="3" width="6" height="5" rx="1" />
      <rect x="3" y="16" width="6" height="5" rx="1" />
      <rect x="15" y="16" width="6" height="5" rx="1" />
      <path d="M12 8v4M6 16v-2h12v2" />
    </svg>
  ),
}
