import { LANGUAGES } from '@workampo/i18n'
import { expect, it } from 'vitest'
import { coreAuditEvents } from '#module'
import { resources } from './resources'

// Ticket #75: the history shows each event with the text its module declares.

function textOf(language: (typeof LANGUAGES)[number], textKey: string) {
  const [namespace = '', path = ''] = textKey.split(':')

  return path
    .split('.')
    .reduce<unknown>(
      (texts, part) => (texts as Record<string, unknown> | undefined)?.[part],
      (resources[language] as Record<string, unknown>)[namespace],
    )
}

it('every event of the core has its text in every language, and the text of its undo when it can be undone', () => {
  for (const language of LANGUAGES)
    for (const { key, textKey, undo } of Object.values(coreAuditEvents)) {
      const keys = undo.from === 'nowhere' ? [textKey] : [textKey, undo.textKey]
      for (const each of keys)
        expect(textOf(language, each), `${language} ${key} ${each}`).toEqual(
          expect.stringMatching(/\S/),
        )
    }
})
