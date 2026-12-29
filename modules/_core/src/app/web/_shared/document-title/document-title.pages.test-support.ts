// The call is a statement of its own: written inside a comment or a text, it gives no title.
const SETS_TITLE = /^\s*useDocumentTitle\(/m
const BLOCK_COMMENT = /\/\*[\s\S]*?\*\//g
const IMPORT = /\bfrom '(\.{1,2}\/[^']+)'/g

// The pages (`*.page.tsx`) among `files`, path to source, that give the window no title. A page may leave it to a piece
// it imports (the form of the code, the page of a 403). The frame around other pages, with their <Outlet />, has none.
export function pagesWithoutTitle(files: Record<string, string>): string[] {
  const setsTitle = (path: string) =>
    !path.endsWith('/document-title.tsx') &&
    SETS_TITLE.test((files[path] ?? '').replace(BLOCK_COMMENT, ''))

  return Object.entries(files)
    .filter(([path, source]) => path.endsWith('.page.tsx') && !source.includes('<Outlet />'))
    .filter(
      ([path, source]) =>
        !setsTitle(path) &&
        ![...source.matchAll(IMPORT)].some(([, to = '']) => setsTitle(`${resolve(path, to)}.tsx`)),
    )
    .map(([path]) => path)
    .sort()
}

function resolve(from: string, to: string) {
  return new URL(to, `file://${from}`).pathname
}
