// The tooltip (Radix) stays out of the first load of the screens that use this control (ticket 304, ADR-0073):
// it loads on the first pointer or focus over the group, and once loaded every later mount has it at once.
export type TooltipComponent = typeof import('../../overlays/tooltip').Tooltip
let loadedTooltip: TooltipComponent | undefined
let loadingTooltip: Promise<TooltipComponent> | undefined

export function getLoadedTooltip(): TooltipComponent | undefined {
  return loadedTooltip
}

export function loadTooltip(): Promise<TooltipComponent> {
  loadingTooltip ??= import('../../overlays/tooltip').then(
    (module) => {
      loadedTooltip = module.Tooltip
      return module.Tooltip
    },
    (error: unknown) => {
      // A failed load (offline) is not kept: the next pointer or focus tries again.
      loadingTooltip = undefined
      throw error
    },
  )
  return loadingTooltip
}
