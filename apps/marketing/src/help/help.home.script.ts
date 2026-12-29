import { hasEveryWord } from '@workampo/core/domain'

// The search of the help's home: it leaves in the topics only the guides found. The index is Pagefind's, made
// with the web and read in the browser (ADR-0025); it is asked for with the first search, never before.
type Guide = { url: string; content: string; locations: number[] }
type Pagefind = {
  search: (words: string) => Promise<{ results: { data: () => Promise<Guide> }[] }>
  destroy: () => Promise<void>
}

const INDEX = '/pagefind/pagefind.js'
const TYPING_MS = 200

const form = document.querySelector<HTMLFormElement>('[data-search]')
const input = form?.querySelector('input')
const status = document.querySelector<HTMLElement>('[data-found]')
if (form && input && status) searchHome({ form, input, status })

function searchHome({
  form,
  input,
  status,
}: {
  form: HTMLFormElement
  input: HTMLInputElement
  status: HTMLElement
}) {
  let last = 0
  let typing: number | undefined

  async function search() {
    clearTimeout(typing)
    // An earlier search that answers late never replaces the last one.
    const current = ++last
    const words = input.value.trim()
    keepInAddress(words)
    if (!words) return show(status, { text: '' })
    try {
      const found = await guidesWith(words)
      if (current === last) show(status, answer(status, { words, found }))
    } catch {
      if (current === last) show(status, { text: status.dataset.failed ?? '' })
    }
  }

  input.addEventListener('input', () => {
    clearTimeout(typing)
    typing = window.setTimeout(search, input.value.trim() ? TYPING_MS : 0)
  })
  form.addEventListener('submit', (event) => {
    event.preventDefault()
    search()
  })
  // What a guide's field sent, or what was searched before going to a guide and back.
  input.value = new URLSearchParams(window.location.search).get('q') ?? ''
  if (input.value) search()
}

async function guidesWith(words: string) {
  const pagefind: Pagefind = await import(/* @vite-ignore */ INDEX)
  try {
    const { results } = await pagefind.search(words)
    if (results.length === 0) await checkIndex(pagefind)
    const guides = await Promise.all(results.map((result) => result.data()))
    const typed = { typed: words, lang: document.documentElement.lang }

    return new Set(guides.filter((guide) => hasEveryWord(typed, guide)).map(({ url }) => url))
  } catch (error) {
    // An engine that could not start never recovers: without it, the next search starts a new one.
    await pagefind.destroy()
    throw error
  }
}

// When the words of the index cannot be downloaded the engine says nothing and finds nothing, so it is asked for
// a guide that is on the page.
async function checkIndex(pagefind: Pagefind) {
  const title = document.querySelector('[data-topic] li a')?.textContent?.trim()
  if (!title) return
  const { results } = await pagefind.search(title)
  if (results.length === 0) throw new Error('The words of the search index are missing')
}

type Answer = { text: string; found?: Set<string> }

function answer(
  { dataset }: HTMLElement,
  { words, found }: { words: string; found: Set<string> },
): Answer {
  if (found.size === 0) return { text: (dataset.none ?? '').replace('{{words}}', () => words) }
  const text = found.size === 1 ? dataset.one : dataset.found

  return { text: (text ?? '').replace('{{count}}', String(found.size)), found }
}

// With no guides found to show, every topic stays. How many there are is only said: they are in sight.
function show(status: HTMLElement, { text, found }: Answer) {
  status.textContent = text
  status.classList.toggle('said', found !== undefined)
  for (const topic of document.querySelectorAll<HTMLElement>('[data-topic]')) {
    const guides = [...topic.querySelectorAll('li')]
    for (const guide of guides)
      guide.hidden =
        found !== undefined && !found.has(guide.querySelector('a')?.getAttribute('href') ?? '')
    topic.hidden = found !== undefined && guides.every((guide) => guide.hidden)
  }
}

function keepInAddress(words: string) {
  const url = new URL(window.location.href)
  if (words) url.searchParams.set('q', words)
  else url.searchParams.delete('q')
  window.history.replaceState(window.history.state, '', url)
}
