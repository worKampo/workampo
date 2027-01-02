import { render } from '@testing-library/react'
import { APP_NAME } from '@workampo/i18n'
import { expect, it } from 'vitest'
import { BackofficeName } from './backoffice-name'

it('BackofficeName reads the product and its label, and «BO» is only for the eye', () => {
  const { container } = render(<BackofficeName label="Backoffice" />)
  const pill = [...container.querySelectorAll('[aria-hidden="true"]')].map((it) => it.textContent)

  expect(pill).toEqual(['BO'])
  expect(container.textContent).toBe(`${APP_NAME}BO Backoffice`)
})
