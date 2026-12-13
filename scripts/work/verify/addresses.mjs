// The ports and URLs of one ticket folder's check: its app, Vite with --live, and wrangler's inspector.
// Slot 0 (the `ticket` folder and the main folder) is app 8787, Vite 5173, inspector 9229; each
// following ticket folder adds one to each, so two checks run at once.
const APP_PORT = 8787
// shortcut: Vite's default port plus the slot, fixed with --strictPort, so --live refuses when it is taken.
const VITE_PORT = 5173
const INSPECTOR_PORT = 9229

export function portsOf(slot = 0) {
  const app = APP_PORT + slot
  const vite = VITE_PORT + slot
  return {
    slot,
    app,
    vite,
    inspector: INSPECTOR_PORT + slot,
    appUrl: `http://127.0.0.1:${app}`,
    viteUrl: `http://localhost:${vite}`,
  }
}
