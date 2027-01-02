// The icons of the table, from the approved prototype: 24 px grid, 1.5 stroke, as the other families.
const svg = {
  viewBox: '0 0 24 24',
  className: 'size-4 shrink-0',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: '1.5',
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const

export const DataIcons = {
  // Filters.
  funnel: (
    <svg aria-hidden="true" {...svg}>
      <path d="M4 5h16l-6 7.5V18l-4 2v-7.5z" />
    </svg>
  ),
  // Clear.
  x: (
    <svg aria-hidden="true" {...svg}>
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  ),
  // The views button.
  eye: (
    <svg aria-hidden="true" {...svg}>
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  ),
  // Sort: turned for descending.
  chevronUp: (
    <svg aria-hidden="true" {...svg}>
      <path d="m6 15 6-6 6 6" />
    </svg>
  ),
  // A submenu, an index row.
  chevronRight: (
    <svg aria-hidden="true" {...svg} className="size-4 shrink-0 rtl:-scale-x-100">
      <path d="m9 6 6 6-6 6" />
    </svg>
  ),
  // «‹ Filtros», the previous page.
  chevronLeft: (
    <svg aria-hidden="true" {...svg} className="size-4 shrink-0 rtl:-scale-x-100">
      <path d="m15 6-6 6 6 6" />
    </svg>
  ),
  // The table menu «…».
  dots: (
    <svg aria-hidden="true" {...svg}>
      <circle cx="5" cy="12" r="1" />
      <circle cx="12" cy="12" r="1" />
      <circle cx="19" cy="12" r="1" />
    </svg>
  ),
  // Columnas visibles.
  columns: (
    <svg aria-hidden="true" {...svg}>
      <path d="M4 4h16v16H4z M9.5 4v16 M14.5 4v16" />
    </svg>
  ),
  // Ordenar por.
  sort: (
    <svg aria-hidden="true" {...svg}>
      <path d="M7 4v16 M3 8l4-4 4 4 M17 20V4 M13 16l4 4 4-4" />
    </svg>
  ),
  // Imprimir las marcadas.
  print: (
    <svg aria-hidden="true" {...svg}>
      <path d="M7 9V3h10v6 M7 18H4v-8h16v8h-3 M7 14h10v7H7z" />
    </svg>
  ),
  // Restablecer tabla.
  reset: (
    <svg aria-hidden="true" {...svg}>
      <path d="M3 12a9 9 0 1 0 3-6.7 M3 4v5h5" />
    </svg>
  ),
  // Guardar vista, guardar cambios.
  save: (
    <svg aria-hidden="true" {...svg}>
      <path d="M5 3h11l3 3v15H5z M8 3v5h7V3 M8 21v-7h8v7" />
    </svg>
  ),
  // Guardar como nueva.
  saveAs: (
    <svg aria-hidden="true" {...svg}>
      <path d="M12 21H5V3h11l3 3v6 M8 3v5h7V3 M18 15v6 M15 18h6" />
    </svg>
  ),
  // Renombrar vista.
  rename: (
    <svg aria-hidden="true" {...svg}>
      <path d="M4 20h4L19 9l-4-4L4 16z M14 6l4 4" />
    </svg>
  ),
  // Eliminar vista.
  remove: (
    <svg aria-hidden="true" {...svg}>
      <path d="M4 7h16 M10 11v6 M14 11v6 M6 7l1 13h10l1-13 M9 7V4h6v3" />
    </svg>
  ),
  // The magnifier.
  search: (
    <svg aria-hidden="true" {...svg}>
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20l-3.5-3.5" />
    </svg>
  ),
  // Fold or unfold a branch of a tree list: down, turned up while open.
  treeFold: (
    <svg aria-hidden="true" {...svg}>
      <path d="m6 9 6 6 6-6" />
    </svg>
  ),
  // Matrix: yes.
  check: (
    <svg aria-hidden="true" {...svg}>
      <path d="m5 12 5 5 9-10" />
    </svg>
  ),
  // Matrix: only in part.
  halfCircle: (
    <svg aria-hidden="true" {...svg}>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor" />
    </svg>
  ),
  // Expand or collapse a tree row: turned by its state.
  treeToggle: (
    <svg aria-hidden="true" {...svg}>
      <path d="m9 6 6 6-6 6" />
    </svg>
  ),
}
