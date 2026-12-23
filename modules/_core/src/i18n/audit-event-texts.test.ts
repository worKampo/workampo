import { LANGUAGES } from '@workampo/i18n'
import { expect, it } from 'vitest'
import { coreModule } from '#module'
import { resources } from './resources'

// Ticket #75: the history shows each event with the text its module declares.

it('every event of the core has its text in every language', () => {
  for (const language of LANGUAGES)
    for (const { key, textKey } of Object.values(coreModule.auditEvents)) {
      const [namespace = '', path = ''] = textKey.split(':')
      const text = path
        .split('.')
        .reduce<unknown>(
          (texts, part) => (texts as Record<string, unknown> | undefined)?.[part],
          (resources[language] as Record<string, unknown>)[namespace],
        )

      expect(text, `${language} ${key}`).toEqual(expect.stringMatching(/\S/))
    }
})
