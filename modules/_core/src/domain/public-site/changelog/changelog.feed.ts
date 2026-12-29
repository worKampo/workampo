type FeedItem = { title: string; description: string; url: string; date: Date }
type Feed = {
  title: string
  description: string
  language: string
  /** The page the feed follows, and the feed's own address. */
  page: string
  self: string
  items: readonly FeedItem[]
}

const ENTITIES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&apos;',
}

/** An RSS 2.0 feed. A reader tells an item it has already shown by its address, so an entry never changes its own. */
export function rssXml({ title, description, language, page, self, items }: Feed): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>
<title>${escaped(title)}</title>
<link>${escaped(page)}</link>
<description>${escaped(description)}</description>
<language>${escaped(language)}</language>
<atom:link href="${escaped(self)}" rel="self" type="application/rss+xml"/>
${items.map(itemXml).join('\n')}
</channel></rss>
`
}

function itemXml({ title, description, url, date }: FeedItem) {
  return [
    `<item><title>${escaped(title)}</title>`,
    `<link>${escaped(url)}</link>`,
    `<guid isPermaLink="true">${escaped(url)}</guid>`,
    `<pubDate>${date.toUTCString()}</pubDate>`,
    `<description>${escaped(description)}</description></item>`,
  ].join('')
}

const escaped = (text: string) => text.replace(/[&<>"']/g, (sign) => ENTITIES[sign] ?? sign)
