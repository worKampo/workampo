import { describe, expect, it } from 'vitest'
import { pagesWithoutTitle } from './document-title.pages.test-support'

// Every module's web, as text: a page is never loaded here. Keys are paths from the root, `/modules/…`.
const sources = import.meta.glob<string>('../../../../../../*/src/app/web/**/*.tsx', {
  query: '?raw',
  import: 'default',
  eager: true,
})
const files = Object.fromEntries(
  Object.entries(sources).map(([path, source]) => [
    new URL(path, 'file:///modules/_core/src/app/web/_shared/document-title/').pathname,
    source,
  ]),
)

describe('the window title of every page', () => {
  it('@id:companies-167-8 every page of every module gives the window its title', () => {
    const missing = pagesWithoutTitle(files)

    expect(Object.keys(files).filter((path) => path.endsWith('.page.tsx'))).not.toEqual([])
    expect(missing, `pages with no useDocumentTitle: ${missing.join(', ')}`).toEqual([])
  })

  it('@id:companies-167-8 a page with no title is named; one whose piece sets it, or a frame, is not', () => {
    const missing = pagesWithoutTitle({
      '/web/new/new.page.tsx': "import { Form } from './new.form'",
      '/web/new/new.form.tsx': 'export function Form() {}',
      '/web/code/code.page.tsx': "import { Form } from '../form/code.form'",
      '/web/form/code.form.tsx': "useDocumentTitle(t('code.title'))",
      '/web/shell/shell.page.tsx': '<Outlet />',
      '/web/home/home.page.tsx': "useDocumentTitle(t('home'))",
    })

    expect(missing).toEqual(['/web/new/new.page.tsx'])
  })
})
