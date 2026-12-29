import { describe, expect, it } from 'vitest'
import { rssXml } from './changelog.feed'

const PAGE = 'https://web.example/es/docs/changelog/'
const FEED = {
  title: 'Novedades',
  description: 'Lo que cambia',
  language: 'es',
  page: PAGE,
  self: `${PAGE}rss.xml`,
}
const item = (name: string, day: string) => ({
  title: `Entrada ${name}`,
  description: 'Qué cambia',
  url: `${PAGE}#${name}`,
  date: new Date(`${day}T00:00:00Z`),
})

describe('@id:public-site-439-3 the feed of the changelog', () => {
  it('has each entry with its address and its day, in the order given', () => {
    const xml = rssXml({ ...FEED, items: [item('b', '2027-02-10'), item('a', '2027-01-15')] })

    expect(
      [...xml.matchAll(/<guid isPermaLink="true">(.+?)<\/guid>/g)].map(([, id]) => id),
    ).toEqual([`${PAGE}#b`, `${PAGE}#a`])
    expect([...xml.matchAll(/<pubDate>(.+?)<\/pubDate>/g)].map(([, day]) => day)).toEqual([
      'Wed, 10 Feb 2027 00:00:00 GMT',
      'Fri, 15 Jan 2027 00:00:00 GMT',
    ])
  })

  it('stays well formed whatever an entry says', () => {
    const xml = rssXml({
      ...FEED,
      items: [{ ...item('a', '2027-01-15'), title: `Lotes & «crías» <b> "1" 'x' ]]>` }],
    })

    expect(xml).toContain(
      '<title>Lotes &amp; «crías» &lt;b&gt; &quot;1&quot; &apos;x&apos; ]]&gt;</title>',
    )
  })
})
