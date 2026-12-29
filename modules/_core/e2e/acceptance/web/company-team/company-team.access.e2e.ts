import { expect, type Page, test } from '@playwright/test'
import { rowsWith } from '../company-history/company-history.undo.test-support'
import { toast } from '../structure/structure.page.test-support'
import { isStaging } from '../structure.test-support'
import {
  accessCell,
  addPerson,
  blockOf,
  give,
  giveAccess,
  LOCAL_ONLY,
  northwindTree,
  openTeam,
  personRow,
  recordOf,
  removeIn,
  roleIn,
  undo,
} from './company-team.test-support'

test.use({ locale: 'es-ES' })

// Ticket #413: giving, changing and removing the accesses of a person from their record.

const NARROW = { width: 320, height: 720 }
// What the bar at the bottom of an iPhone takes, in px.
const PHONE_BAR = 34

// Ana Prado, Miembro in Sede Norte, in the owner's list.
async function anaInTeam(page: Page) {
  const { company, tree } = await northwindTree(page)
  const ana = await addPerson(company, {
    name: 'Ana Prado',
    role: 'member',
    unitId: tree.sedeNorte,
  })

  return { company, tree, ana }
}

test('@id:companies-413-1 @id:companies-413-8 @id:companies-413-9 @id:companies-413-15 from the row, an access is given, its role changed, removed and brought back, and the history says it all', async ({
  page,
}) => {
  test.skip(isStaging, LOCAL_ONLY)
  test.slow()
  const { company } = await anaInTeam(page)
  await openTeam(page, company.slug)
  await expect(page.getByRole('button', { name: 'Acciones de Ana', exact: true })).toHaveCount(0)

  await page.getByRole('button', { name: 'Acciones de Ana Prado', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Dar acceso…' }).click()

  const record = recordOf(page, 'Ana Prado')
  await expect(record.getByRole('tab', { name: 'Accesos (1)' })).toHaveAttribute(
    'aria-selected',
    'true',
  )
  await expect(removeIn(record, 'Miembro en Sede Norte')).toHaveAttribute('aria-disabled', 'true')
  await give(record, { role: 'Administrador', unit: 'Almacén Sur' })

  await expect(
    toast(page, 'Ana tiene acceso a Sede Sur › Almacén Sur como Administrador'),
  ).toBeVisible()
  await expect(record.getByRole('tab', { name: 'Accesos (2)' })).toBeVisible()
  await expect(blockOf(record)).toHaveCount(0)

  await roleIn(record, 'Sede Norte').selectOption('Lector')
  await expect(toast(page, 'Ana es ahora Lector en Sede Norte')).toBeVisible()

  await removeIn(record, 'Administrador en Sede Sur › Almacén Sur').click()
  const removed = 'Acceso a Sede Sur › Almacén Sur quitado'
  await expect(toast(page, removed)).toBeVisible()
  await expect(record.getByRole('tab', { name: 'Accesos (1)' })).toBeVisible()
  await undo(page, removed)
  await expect(record.getByRole('tab', { name: 'Accesos (2)' })).toBeVisible()
  await expect(roleIn(record, 'Sede Sur › Almacén Sur')).toHaveValue('admin')

  await record.getByRole('button', { name: 'Cerrar' }).click()
  await expect(accessCell(personRow(page, 'Ana Prado'), 'Administrador')).toContainText('+1')
  await page.goto(`/c/${company.slug}/history`)
  for (const action of ['Dio acceso', 'Cambió el rol', 'Quitó acceso'])
    await expect(rowsWith(page, action, 'Ana Prado')).toHaveCount(1)
  await expect(rowsWith(page, 'Deshizo', 'Ana Prado')).toHaveCount(1)
})

test('@id:companies-413-7 closing the record with a role chosen and not saved asks first', async ({
  page,
}) => {
  test.skip(isStaging, LOCAL_ONLY)
  test.slow()
  const { company, ana } = await anaInTeam(page)
  await page.goto(`/c/${company.slug}/team?member=${ana.userId}`)
  const record = recordOf(page, 'Ana Prado')
  await record.getByRole('tab', { name: 'Accesos (1)' }).click()
  await record.getByRole('button', { name: 'Dar acceso' }).click()
  await blockOf(record).getByLabel('Rol').selectOption('Administrador')

  await record.getByRole('button', { name: 'Cerrar' }).click()

  const question = page.getByRole('alertdialog', { name: '¿Descartar los cambios?' })
  await question.getByRole('button', { name: 'Seguir editando' }).click()
  await expect(blockOf(record).getByLabel('Rol')).toHaveValue('admin')
  await record.getByRole('button', { name: 'Cerrar' }).click()
  await question.getByRole('button', { name: 'Descartar' }).click()
  await expect(record).toBeHidden()
})

test('@id:companies-732-1 the ⓘ of an access tells what its role can do and leads to it in Roles', async ({
  page,
}) => {
  test.skip(isStaging, LOCAL_ONLY)
  test.slow()
  const { company, ana } = await anaInTeam(page)
  await page.goto(`/c/${company.slug}/team?member=${ana.userId}`)
  const record = recordOf(page, 'Ana Prado')
  await record.getByRole('tab', { name: 'Accesos (1)' }).click()
  const icon = record.getByRole('button', { name: 'Qué puede hacer un Miembro' })
  await icon.click()
  const dialog = page.getByRole('dialog', { name: 'Qué puede hacer un Miembro' })
  await expect(dialog.getByRole('region', { name: 'Estructura' })).toBeVisible()

  const opened = page.waitForEvent('popup')
  await dialog.getByRole('link', { name: /^Ver todos los roles/ }).click()
  const roles = await opened
  await expect(roles).toHaveURL(/\/roles\?tab=member$/)
  await expect(roles.getByRole('heading', { name: 'Roles', level: 1 })).toBeVisible()

  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(record).toBeVisible()
  await expect(icon).toBeFocused()
})

test('on a phone with a bar at the bottom, what a role can do never shows under the buttons', async ({
  page,
}) => {
  test.skip(isStaging, LOCAL_ONLY)
  test.slow()
  const { company, ana } = await anaInTeam(page)
  await page.setViewportSize(NARROW)
  const phone = await page.context().newCDPSession(page)
  await phone.send('Emulation.setSafeAreaInsetsOverride', { insets: { bottom: PHONE_BAR } })
  await page.goto(`/c/${company.slug}/team?member=${ana.userId}`)
  const record = recordOf(page, 'Ana Prado')
  await record.getByRole('tab', { name: 'Accesos (1)' }).click()
  await record.getByRole('button', { name: 'Qué puede hacer un Miembro' }).click()
  const dialog = page.getByRole('dialog', { name: 'Qué puede hacer un Miembro' })
  await expect(dialog.getByRole('region', { name: 'Estructura' })).toBeVisible()

  const strip = await dialog.evaluate(async (element, bar) => {
    // While it rises, another part of it is at that height.
    await Promise.all(element.getAnimations().map((animation) => animation.finished))
    const { bottom, left, width } = element.getBoundingClientRect()
    const close = [...element.querySelectorAll('button')].at(-1)
    const under = document.elementFromPoint(left + width / 2, bottom - bar / 2)

    return {
      scrolls: element.scrollHeight > element.clientHeight,
      room: bottom - (close?.getBoundingClientRect().bottom ?? bottom),
      isOfTheButtons: Boolean(under?.contains(close ?? null)) && !under?.querySelector('section'),
      // Opaque, like the dialog: with no background of its own, the list would be seen through it.
      background: under && getComputedStyle(under).backgroundColor,
      surface: getComputedStyle(element).backgroundColor,
    }
  }, PHONE_BAR)

  expect(strip.scrolls).toBe(true)
  expect(strip.room).toBeGreaterThanOrEqual(PHONE_BAR)
  expect(strip.isOfTheButtons).toBe(true)
  expect(strip.background).toBe(strip.surface)
})

// What can be moved sideways inside the page, by its text.
const sideways = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('*')]
      .filter((node) => {
        const isScroller = /auto|scroll/.test(getComputedStyle(node).overflowX)

        return (
          (isScroller || node === document.documentElement) && node.scrollWidth > node.clientWidth
        )
      })
      .map((node) => `${node.tagName} ${node.textContent?.slice(0, 40)}`),
  )

test('@id:companies-413-1 on a phone of 320 px the role goes below what the access covers, ✕ stays at the right and nothing moves sideways', async ({
  page,
}) => {
  test.skip(isStaging, LOCAL_ONLY)
  test.slow()
  const { company, tree, ana } = await anaInTeam(page)
  await giveAccess(company, { userId: ana.userId, role: 'viewer', unitId: tree.finanzas })
  await page.setViewportSize(NARROW)
  await page.goto(`/c/${company.slug}/team?member=${ana.userId}`)
  const record = recordOf(page, 'Ana Prado')
  await record.getByRole('tab', { name: 'Accesos (2)' }).click()

  const role = await roleIn(record, 'Sede Norte').boundingBox()
  const remove = await removeIn(record, 'Miembro en Sede Norte').boundingBox()
  const note = await record.getByText(/^También en/).boundingBox()
  if (!role || !remove || !note) throw new Error('a piece of the access is not on screen')
  expect(role.y).toBeGreaterThanOrEqual(note.y + note.height)
  expect(remove.x).toBeGreaterThan(role.x + role.width)
  expect(remove.x + remove.width).toBeLessThanOrEqual(NARROW.width)
  expect(await sideways(page)).toEqual([])

  await record.getByRole('button', { name: 'Dar acceso' }).click()
  await expect(blockOf(record)).toBeVisible()
  expect(await sideways(page)).toEqual([])
  await give(record, { role: 'Administrador', unit: 'Almacén Sur' })
  await expect(record.getByRole('tab', { name: 'Accesos (3)' })).toBeVisible()
  expect(await sideways(page)).toEqual([])
})
