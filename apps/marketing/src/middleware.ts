import { defineMiddleware } from 'astro:middleware'

// Starlight writes every page as dark and corrects it with an inline script, which the CSP forbids. Without
// the attribute, /theme.js reads the theme the person chose in the app.
export const onRequest = defineMiddleware(async ({ url }, next) => {
  const response = await next()
  if (!/\/(docs|legal)\//.test(url.pathname)) return response

  return new Response((await response.text()).replace(' data-theme="dark"', ''), response)
})
