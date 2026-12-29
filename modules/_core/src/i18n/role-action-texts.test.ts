import { LANGUAGES } from '@workampo/i18n'
import { expect, it } from 'vitest'
import { roleAreas } from '#app/web/companies/workspace/roles/roles.areas'
import { coreModule } from '#module'
import { resources } from './resources'

// Ticket #408: Empresa › Roles tells every action of the catalogue, so a new one needs its text in every language.

const REACH = { owner: 'full', admin: 'none', member: 'none', viewer: 'none' } as const

const textOf = (language: (typeof LANGUAGES)[number], path: string) =>
  path
    .split('.')
    .reduce<unknown>(
      (texts, part) => (texts as Record<string, unknown> | undefined)?.[part],
      resources[language].roles,
    )

// What has no text, by its key: the action or the area.
function missingTexts(actions: readonly { key: string }[]) {
  const areas = roleAreas(actions.map(({ key }) => ({ action: key, reach: REACH })))
  const paths = areas.flatMap(({ id, rows }) => [`areas.${id}`, ...rows.map(({ text }) => text)])

  return LANGUAGES.flatMap((language) =>
    paths.filter((path) => !textOf(language, path)).map((path) => `${language} ${path}`),
  )
}

it('@id:companies-408-4 every action has its text and its area in every language', () => {
  expect(missingTexts(Object.values(coreModule.actions))).toEqual([])
})

it('@id:companies-408-4 a new action with no text is named', () => {
  const missing = missingTexts([...Object.values(coreModule.actions), { key: 'core.units.merge' }])

  expect(missing).toEqual(LANGUAGES.map((language) => `${language} actions.core.units.merge`))
})
