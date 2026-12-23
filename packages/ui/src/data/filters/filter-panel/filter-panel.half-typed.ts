export const FIRST_YEAR = '1000'

// A year goes through 0002 as it is typed, and an incomplete day reads as empty.
export const isHalfTyped = ({ value, validity }: HTMLInputElement): boolean =>
  value ? value < FIRST_YEAR : validity.badInput

// Whether a day of the panel is half typed, so what it shows is not what the draft has: the browser says so on it.
export function reportHalfTyped(panel: HTMLElement | null): boolean {
  const days = panel?.querySelectorAll<HTMLInputElement>('input[type="date"]') ?? []
  const half = [...days].find(isHalfTyped)
  half?.reportValidity()

  return half !== undefined
}
