import { describe, expect, it } from 'vitest'
import { signInOrigin } from './sign-in-origin'

const BLINK = 'AppleWebKit/537.36 (KHTML, like Gecko)'
const WINDOWS = `Mozilla/5.0 (Windows NT 10.0; Win64; x64) ${BLINK}`
const GALAXY = `Mozilla/5.0 (Linux; Android 16; SM-S931B) ${BLINK}`
const IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)'
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:146.0) Gecko/20100101'

describe('signInOrigin', () => {
  it.each([
    [`${WINDOWS} Chrome/143.0.0.0 Safari/537.36`, 'Chrome', 'Windows'],
    [`${WINDOWS} Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0`, 'Edge', 'Windows'],
    [
      `${GALAXY} SamsungBrowser/29.0 Chrome/136.0.0.0 Mobile Safari/537.36`,
      'Samsung Internet',
      'Android',
    ],
    [`${IPHONE} Version/26.0 Mobile/15E148 Safari/604.1`, 'Safari', 'iOS'],
    [`${IPHONE} CriOS/143.0 Mobile/15E148 Safari/604.1`, 'Chrome', 'iOS'],
    [`${MAC} Firefox/146.0`, 'Firefox', 'macOS'],
  ])('reads the browser and the system of %s', (userAgent, ...names) => {
    const { browser, os } = signInOrigin({ userAgent })

    expect([browser, os]).toEqual(names)
  })

  it('takes the city as it comes', () => {
    expect(signInOrigin({ city: 'Madrid' }).city).toBe('Madrid')
  })

  it('leaves out what it does not know', () => {
    const nothing = { browser: null, os: null, city: null }

    expect(signInOrigin({})).toEqual(nothing)
    expect(signInOrigin({ userAgent: 'curl/8.5.0', city: '' })).toEqual(nothing)
  })
})
