// What the console says of a ticket before its diary: what it is about and its plan, once each.
export function createIntro({ files, view, count, state }) {
  const shown = {}
  /** Shows what is new, and gives the steps as they are now. */
  return () => {
    const steps = count()
    // With its plan the first step begins: until then it was only being prepared.
    if (steps.all && state.status === 'preparando') {
      state.status = 'construyendo'
      view.rename('Construyendo')
    }
    const block = (title, text) => {
      if (!text || shown[title]) return
      shown[title] = true
      view.gap()
      view.title(title)
      view.log(text.replace(/\n\s*\n\s*\n/g, '\n\n'))
      view.gap()
    }
    block('De qué trata', files.read('about.md').trim())
    block('Plan', steps.text?.intro)
    if (steps.text && !shown.steps) {
      shown.steps = true
      view.gap()
      view.steps({ ...steps.text, isDelivering: steps.isCodeDone })
      view.gap()
    }
    return steps
  }
}
