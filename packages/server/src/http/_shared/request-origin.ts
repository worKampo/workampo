// What a request tells of who makes it: its IP and its browser, and the city Cloudflare gives that IP.
export type RequestOrigin = {
  ipAddress: string
  userAgent?: string | undefined
  city?: string | undefined
}
