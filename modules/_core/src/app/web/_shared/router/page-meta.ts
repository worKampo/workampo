// What a route says about its page head, in `staticData` (ticket #359).
// help: the help article's key, optionally with a section ('team#roles'), or false for no help link.
// link: false for no copy-link button. tabs: the page's tabs; the first is the default.
export type PageMeta = {
  help?: string | false
  link?: false
  tabs?: readonly [string, ...string[]]
}

declare module '@tanstack/react-router' {
  interface StaticDataRouteOption extends PageMeta {}
}
