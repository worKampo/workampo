import { expect, type Page, test } from '@playwright/test'
import { createUnit, ownNorthwind, units } from '../structure.test-support'
import { openRecord, openStructure, toast } from './structure.page.test-support'

test.use({ locale: 'es-ES' })

// Ticket #613: the type of a unit, edited in its record like the name and picked among the types in use.

// «Finanzas», of type «Sede», with its record open; «Sede Norte» and «Almacén Norte» keep «Sede» and «Área» in use.
async function finanzasRecord(page: Page) {
  const { company } = await ownNorthwind(page, { empty: true })
  for (const [name, kind] of [
    ['Finanzas', 'Sede'],
    ['Sede Norte', 'Sede'],
    ['Almacén Norte', 'Área'],
  ] as const)
    await createUnit(page.request, { slug: company.slug, parentId: company.id, name, kind })
  await openStructure(page, company.slug)
  const record = await openRecord(page, 'Finanzas')
  const savedKind = async () => {
    const items: { name: string; kind?: string }[] = await units(page.request, company.slug)

    return items.find((unit) => unit.name === 'Finanzas')?.kind
  }

  return {
    record,
    kind: record.getByRole('combobox', { name: 'Tipo' }),
    save: record.getByRole('button', { name: 'Guardar', exact: true }),
    discard: record.getByRole('button', { name: 'Descartar cambios', exact: true }),
    saved: record.getByRole('status', { name: 'Guardado' }),
    savedKind,
  }
}

test('@id:companies-613-7 picking «Área» in the list of the type, over a typed one, saves it at once with no ✓', async ({
  page,
}) => {
  const { kind, saved, savedKind } = await finanzasRecord(page)
  await expect(kind).toHaveValue('Sede')
  await kind.fill('Ár')

  await page.getByRole('option', { name: 'Área', exact: true }).click()

  await expect(saved).toBeVisible()
  await expect(toast(page, 'Tipo guardado')).toBeVisible()
  await expect(kind).toHaveValue('Área')
  expect(await savedKind()).toBe('Área')
})

test('@id:companies-613-8 a typed type is saved with Enter, ✓ or on leaving; before that Esc and ✕ undo it, and a wrong one stays with its error', async ({
  page,
}) => {
  const { record, kind, save, discard, saved, savedKind } = await finanzasRecord(page)
  const option = page.getByRole('option', { name: 'Área', exact: true })

  // ✕ puts «Sede» back.
  await kind.fill('Ár')
  await discard.click()
  await expect(kind).toHaveValue('Sede')

  // With the list open, the first Esc only closes it and the second puts «Sede» back.
  await kind.fill('Ár')
  await expect(option).toBeVisible()
  await kind.press('Escape')
  await expect(option).toBeHidden()
  await expect(kind).toHaveValue('Ár')
  await kind.press('Escape')
  await expect(kind).toHaveValue('Sede')
  await expect(record).toBeVisible()
  await expect(toast(page, 'Tipo guardado')).toHaveCount(0)
  expect(await savedKind()).toBe('Sede')

  // A type that is not valid stays in the field with its error.
  await kind.fill('')
  await kind.press('Enter')
  await expect(record.getByText('Escribe un tipo.')).toBeVisible()
  await expect(kind).toHaveValue('')
  await expect(kind).toHaveAttribute('aria-invalid', 'true')
  expect(await savedKind()).toBe('Sede')
  await discard.click()
  await expect(kind).toHaveValue('Sede')

  const ways = [() => kind.press('Enter'), () => save.click(), () => kind.press('Tab')]
  for (const leave of ways) {
    await kind.fill('Ár')
    // Typed and not saved yet.
    await expect(save).toBeVisible()
    await expect(saved).toHaveCount(0)

    await leave()

    await expect(saved).toBeVisible()
    await expect(kind).toHaveValue('Ár')
    await expect.poll(savedKind).toBe('Ár')

    // Back to «Sede» for the next way of saving.
    await kind.fill('Sede')
    await kind.press('Enter')
    await expect.poll(savedKind).toBe('Sede')
    await expect(kind).toHaveValue('Sede')
  }
})
