// Classic synchronous script in <head>: sets the theme before first paint (CSP script-src 'self' rules out inline).
// The choice ('light' | 'dark' | 'system') is read from <html data-theme> (kept by the app for this visit even if
// storage is refused), else from storage under `workampo:theme`; anything else, or a refusing storage, is «system».
const media = window.matchMedia('(prefers-color-scheme: dark)')
const apply = () => {
  let choice = document.documentElement.dataset.theme
  if (choice !== 'light' && choice !== 'dark' && choice !== 'system') {
    try {
      choice = localStorage.getItem('workampo:theme')
    } catch {}
  }
  const dark = choice === 'dark' || (choice !== 'light' && media.matches)
  document.documentElement.classList.toggle('dark', dark)
}

apply()
media.addEventListener('change', apply)
