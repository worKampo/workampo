import { describe, expect, it } from 'vitest'
import { nameSchema } from './name-schema'

describe('nameSchema', () => {
  it('trims the name and takes 1 to 80 characters', () => {
    expect(nameSchema.parse('  Ana Ruiz ')).toBe('Ana Ruiz')
    expect(nameSchema.safeParse('ñ'.repeat(80)).success).toBe(true)
    for (const name of ['', '   ', 'a'.repeat(81), null])
      expect(nameSchema.safeParse(name).success, String(name)).toBe(false)
  })

  it('refuses what could reorder or hide the text around it', () => {
    for (const char of ['\u0000', '\n', '\u200F', '\u202E', '\u2066'])
      expect(nameSchema.safeParse(`A${char}na`).success, char.codePointAt(0)?.toString(16)).toBe(
        false,
      )
  })
})
