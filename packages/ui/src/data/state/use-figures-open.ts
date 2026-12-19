import { useCallback, useState } from 'react'

const storageKey = (key: string) => `wk.figures.${key}`

// The storage can be missing or throw (privacy mode, a full disk): the preference then lives in memory only.
function read(key: string): boolean {
  try {
    return window.localStorage.getItem(storageKey(key)) === '1'
  } catch {
    return false
  }
}

function write(key: string, open: boolean) {
  try {
    window.localStorage.setItem(storageKey(key), open ? '1' : '0')
  } catch {
    // Not kept for the next visit.
  }
}

// Folded by default; open or folded is the person's preference, kept per list.
export function useFiguresOpen(key: string): [boolean, (open: boolean) => void] {
  const [local, setLocal] = useState<{ key: string; open: boolean } | null>(null)
  const open = local?.key === key ? local.open : read(key)
  const setOpen = useCallback(
    (next: boolean) => {
      setLocal({ key, open: next })
      write(key, next)
    },
    [key],
  )
  return [open, setOpen]
}
