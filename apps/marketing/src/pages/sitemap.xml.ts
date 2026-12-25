import type { APIRoute } from 'astro'
import { sitemapXml } from '../landing/landing.addresses'

export const GET: APIRoute = ({ site }) =>
  new Response(sitemapXml(site), { headers: { 'Content-Type': 'application/xml' } })
