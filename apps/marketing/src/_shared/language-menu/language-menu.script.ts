// The same waits as interest-delay (language-menu.astro).
const OPEN_MS = 120
const CLOSE_MS = 300

/** The first press keeps the list open, also when the hover opened it, and the second one closes it. */
export function languageMenu() {
  const button = document.querySelector<HTMLButtonElement>('[data-language]')
  const list = button?.popoverTargetElement
  if (!button || !(list instanceof HTMLElement)) return
  let wasClosed = false
  button.addEventListener('click', () => {
    // After the click, once the browser has already acted on the list.
    setTimeout(() => {
      button.popoverTargetAction = list.matches(':popover-open') ? 'hide' : 'show'
    })
  })
  list.addEventListener('toggle', (event) => {
    if ((event as ToggleEvent).newState !== 'closed') return
    wasClosed = true
    button.popoverTargetAction = 'show'
  })
  // The hover opens the list a moment later: never one already closed while the pointer is still there.
  button.addEventListener('pointerenter', () => {
    wasClosed = false
  })
  list.addEventListener('interest', (event) => {
    if (wasClosed) event.preventDefault()
  })
  if (!('interestForElement' in HTMLButtonElement.prototype)) openOnHover(button, list)
}

// The hover of the browsers that do not know interestfor, such as Firefox. Only with a mouse: a touch presses.
function openOnHover(button: HTMLButtonElement, list: HTMLElement) {
  let openedByHover = false
  let waiting: number | undefined
  const stay = () => clearTimeout(waiting)
  // Pressed or closed, the list no longer depends on where the pointer is.
  const forget = () => {
    stay()
    openedByHover = false
  }
  // Never under the mouse, nor with the keyboard on one of its languages.
  const close = () => {
    const inUse =
      button.matches(':hover') || list.matches(':hover') || list.contains(document.activeElement)
    if (!inUse) list.hidePopover()
  }
  const closeSoon = () => {
    stay()
    if (openedByHover) waiting = window.setTimeout(close, CLOSE_MS)
  }
  const leave = ({ pointerType }: PointerEvent) => {
    if (pointerType === 'mouse') closeSoon()
  }
  button.addEventListener('pointerenter', ({ pointerType }) => {
    if (pointerType !== 'mouse') return
    stay()
    if (list.matches(':popover-open')) return
    waiting = window.setTimeout(() => {
      list.showPopover()
      openedByHover = true
    }, OPEN_MS)
  })
  button.addEventListener('pointerleave', leave)
  button.addEventListener('click', forget)
  list.addEventListener('pointerenter', stay)
  list.addEventListener('pointerleave', leave)
  list.addEventListener('focusout', closeSoon)
  list.addEventListener('toggle', (event) => {
    if ((event as ToggleEvent).newState === 'closed') forget()
  })
}
