// A unit's path holds the ids from the root down to it, each followed by '/': `r/sn/an/`. The trailing slash
// keeps an id that is a prefix of another (`s` and `sn`) from reading as its ancestor.

export type TreeUnit = { id: string; parentId: string | null; path: string; isActive: boolean }

export type MoveCheck =
  | { ok: true }
  | { ok: false; reason: 'root' | 'cycle' | 'inactive_target' | 'same_place' }

export function pathOf(parentPath: string, id: string): string {
  return `${parentPath}${id}/`
}

// Strictly inside, at any depth: a unit is not inside itself.
export function isInside(path: string, ancestorPath: string): boolean {
  return path.length > ancestorPath.length && path.startsWith(ancestorPath)
}

// The ids of a path, from the root down to the unit.
export function pathIds(path: string): string[] {
  return path.split('/').filter((id) => id !== '')
}

// The root is the only unit whose path holds one id.
export function isRootPath(path: string): boolean {
  return pathIds(path).length === 1
}

// Whether `unit` may move under `target`: never the root, never into itself or its branch, never into an
// inactive unit, and never to the place it already is.
export function checkMove(unit: TreeUnit, target: TreeUnit): MoveCheck {
  if (unit.parentId === null) return { ok: false, reason: 'root' }
  if (target.path === unit.path || isInside(target.path, unit.path)) {
    return { ok: false, reason: 'cycle' }
  }
  if (!target.isActive) return { ok: false, reason: 'inactive_target' }
  if (target.id === unit.parentId) return { ok: false, reason: 'same_place' }
  return { ok: true }
}
