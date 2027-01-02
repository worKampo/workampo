import { expect, test } from '@playwright/test'
import { signInWithCode } from '../../../../../e2e/support/acceptance-support'

test.use({ locale: 'es-ES' })

test('someone of Support gives a company a limit of its own, changes it and takes it away', async ({
  page,
}) => {
  await signInWithCode(page, 'bo.support@example.com')
  const menu = page.getByRole('navigation', { name: 'Principal' })
  await menu.getByRole('button', { name: 'Plataforma' }).click()
  await menu.getByRole('link', { name: 'Configuración' }).click()

  await page.getByRole('button', { name: 'Nueva excepción' }).click()
  const form = page.getByRole('dialog', { name: 'Nueva excepción' })
  await form.getByRole('combobox', { name: 'Ajuste' }).selectOption('Lugares por empresa')
  await form.getByRole('combobox', { name: 'Empresa' }).fill('sol bak')
  await form.getByRole('option', { name: /Sol Bakery/ }).click()
  await form.getByRole('textbox', { name: 'Lugares por empresa' }).fill('300')
  await form.getByRole('textbox', { name: 'Motivo' }).fill('Abren más tiendas')
  await form.getByRole('button', { name: 'Crear excepción' }).click()
  await expect(page.getByText('Excepción creada para Sol Bakery')).toBeVisible()

  const row = page.getByRole('row').filter({ hasText: 'Sol Bakery' })
  await row.getByRole('link', { name: 'Lugares por empresa' }).click()
  const record = page.getByRole('dialog', { name: /Lugares por empresa/ })
  await record.getByRole('button', { name: 'Cambiar…' }).click()
  const change = page.getByRole('alertdialog', { name: 'Cambiar el límite de Sol Bakery' })
  await change.getByRole('radio', { name: 'Sin límite' }).click()
  await change.getByRole('textbox', { name: 'Motivo' }).fill('Ya no caben')
  await change.getByRole('button', { name: 'Guardar' }).click()
  // The value, which is new, and not the history, where an earlier run left the same line.
  await expect(record.getByRole('definition').filter({ hasText: /^Sin límite$/ })).toBeVisible()
  await expect(record.getByText('Pasó de 300 a sin límite.').first()).toBeVisible()

  await record.getByRole('button', { name: 'Quitar la excepción…' }).click()
  const remove = page.getByRole('alertdialog', { name: 'Quitar la excepción de Sol Bakery' })
  await remove.getByRole('textbox', { name: 'Motivo' }).fill('Cierran las tiendas')
  await remove.getByRole('button', { name: 'Quitar' }).click()

  await expect(page.getByText('Sol Bakery vuelve al límite general')).toBeVisible()
  await expect(row).toHaveCount(0)
})

test('someone of Support changes a limit from the record of the company and reads it in its history', async ({
  page,
}) => {
  await signInWithCode(page, 'bo.support@example.com')
  await expect(page).toHaveURL(/\/home$/)
  await page.goto('/companies?company=NRT-2604')
  const record = page.getByRole('dialog', { name: /Northwind/ })
  await record.getByRole('tab', { name: /^Límites/ }).click()

  await record.getByRole('button', { name: 'Cambiar… Personas por empresa' }).click()
  const change = page.getByRole('alertdialog', { name: 'Cambiar el límite de Northwind' })
  await change.getByRole('textbox', { name: 'Personas por empresa' }).fill('40')
  await change.getByRole('textbox', { name: 'Motivo' }).fill('Abren otra sede')
  await change.getByRole('button', { name: 'Guardar' }).click()
  await expect(record.getByText(/ de 40$/)).toBeVisible()

  await record.getByRole('button', { name: 'Quitar la excepción… Personas por empresa' }).click()
  const remove = page.getByRole('alertdialog', { name: 'Quitar la excepción de Northwind' })
  await remove.getByRole('textbox', { name: 'Motivo' }).fill('Al final no la abren')
  await remove.getByRole('button', { name: 'Quitar' }).click()
  await expect(page.getByText('Northwind vuelve al límite general')).toBeVisible()

  // The history of earlier runs stays: the latest goes first.
  await record.getByRole('tab', { name: 'Historial' }).click()
  await expect(
    record.getByText('Personas por empresa · Creó la excepción: 40.').first(),
  ).toBeVisible()
  await expect(record.getByText('Al final no la abren').first()).toBeVisible()
})
