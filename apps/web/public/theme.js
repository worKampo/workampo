// Classic synchronous script in <head>: sets the theme before first paint (CSP script-src 'self' rules out inline).
// The choice is kept under `workampo:theme` ('light' | 'dark' | 'system'); anything else, or a refusing storage, is «system».
const media = window.matchMedia('(prefers-color-scheme: dark)')
const apply = () => {
  let choice
  try {
    choice = localStorage.getItem('workampo:theme')
  } catch {}
  const dark = choice === 'dark' || (choice !== 'light' && media.matches)
  document.documentElement.classList.toggle('dark', dark)
}

apply()
media.addEventListener('change', apply)
