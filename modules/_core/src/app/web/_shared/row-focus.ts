const rows = () => [...document.querySelectorAll<HTMLElement>('[data-row]:not([data-removing])')]

// docs/design/patterns.md, "Focus after removing": the name of the next row or, with none, of the one before.
export function nameBesideRow(id: string) {
  const all = rows()
  const index = all.findIndex((row) => row.dataset.row === id)
  if (index === -1) return null

  return (all[index + 1] ?? all[index - 1])?.querySelector<HTMLElement>('a[href]') ?? null
}

// The «…» button of a row: a dialog opened from its menu gives the focus back to it, since the menu is gone.
export const menuButtonOf = (id: string) =>
  rows()
    .find((row) => row.dataset.row === id)
    ?.querySelector<HTMLElement>('button[aria-haspopup="menu"]') ?? null
