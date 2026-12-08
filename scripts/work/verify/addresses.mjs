// The ports and URLs of the check's two servers: the app on port 8787, and Vite with --live.
export const VERIFY_PORT = 8787
export const VERIFY_URL = `http://127.0.0.1:${VERIFY_PORT}`
// shortcut: Vite's default port, fixed with --strictPort, so --live refuses when it is taken; make
// it configurable if two checks or another dev server ever need it at once.
export const VITE_PORT = 5173
export const VITE_URL = `http://localhost:${VITE_PORT}`
