// The countries the app works in, by their ISO 3166 code, each with its time zones by their IANA name, the usual one
// first. The only list: the API, the web and the modules read it here. A company starts in the one its table gives by
// default (`core_company_config`).
const COUNTRIES = {
  ES: { timeZones: ['Europe/Madrid', 'Atlantic/Canary'] },
} as const

export type Country = keyof typeof COUNTRIES
export type TimeZone = (typeof COUNTRIES)[Country]['timeZones'][number]

export const timeZonesOf = (country: Country): readonly TimeZone[] => COUNTRIES[country].timeZones

// Names of zones are compared as they are written: «europe/madrid» is not one.
export const isTimeZoneOf = (country: Country, timeZone: string): timeZone is TimeZone =>
  timeZonesOf(country).some((candidate) => candidate === timeZone)
