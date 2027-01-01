/** The first press keeps the list open, also when the hover opened it, and the second one closes it. */
export function languageMenu() {
  const button = document.querySelector<HTMLButtonElement>('[data-language]')
  const list = button?.popoverTargetElement
  if (!button || !list) return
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
}
