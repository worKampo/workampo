import type { APIRoute } from 'astro'
import { sitemapXml } from '../_shared/addresses'

export const GET: APIRoute = ({ site }) =>
  new Response(sitemapXml(site), { headers: { 'Content-Type': 'application/xml' } })
