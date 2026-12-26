const SVG = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.75,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const

export const WorkspaceIcons = {
  // «Nueva», «Invitar»: the plus at the start of the head's button.
  plus: (
    <svg aria-hidden="true" {...SVG} width={16} height={16}>
      <path d="M12 5v14M5 12h14" />
    </svg>
  ),
  // «Descargar enlaces (CSV)»: an arrow to a tray.
  download: (
    <svg aria-hidden="true" {...SVG} width={16} height={16}>
      <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />
    </svg>
  ),
}
