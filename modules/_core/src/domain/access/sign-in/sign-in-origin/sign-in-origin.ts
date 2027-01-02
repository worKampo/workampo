/** From where someone enters, as far as it is known. Never the IP. */
export type SignInOrigin = { browser: string | null; os: string | null; city: string | null }

// The first that matches: most browsers also name the ones they are made from.
const BROWSERS: readonly [RegExp, string][] = [
  [/\bEdg(?:e|A|iOS)?\//, 'Edge'],
  [/\b(?:OPR|OPiOS|OPT)\//, 'Opera'],
  [/\bSamsungBrowser\//, 'Samsung Internet'],
  [/\b(?:Firefox|FxiOS)\//, 'Firefox'],
  [/\b(?:Chrome|CriOS)\//, 'Chrome'],
  [/\bVersion\/.*\bSafari\//, 'Safari'],
]

const SYSTEMS: readonly [RegExp, string][] = [
  [/\biPad\b/, 'iPadOS'],
  [/\b(?:iPhone|iPod)\b/, 'iOS'],
  [/\bAndroid\b/, 'Android'],
  [/\bWindows\b/, 'Windows'],
  [/\bCrOS\b/, 'ChromeOS'],
  [/\bMac OS X\b/, 'macOS'],
  [/\bLinux\b/, 'Linux'],
]

// Only the names are kept, never the whole text of the browser, which tells one device from another.
export function signInOrigin({
  userAgent = '',
  city,
}: {
  userAgent?: string | undefined
  city?: string | undefined
}): SignInOrigin {
  return {
    browser: nameIn(BROWSERS, userAgent),
    os: nameIn(SYSTEMS, userAgent),
    city: city || null,
  }
}

function nameIn(names: readonly [RegExp, string][], text: string) {
  return names.find(([pattern]) => pattern.test(text))?.[1] ?? null
}
