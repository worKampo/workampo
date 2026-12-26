import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { Handoff } from './handoff'

afterEach(cleanup)

const LINK = 'https://app.example/invite/abc'
const BODY = `Hola:\n\nEntra con este enlace:\n${LINK}\n\nCaduca en 7 días & sirve una vez.`
const LABELS = {
  title: 'Envíalo tú',
  to: { name: 'Para', copy: 'Copiar la dirección' },
  subject: { name: 'Asunto', copy: 'Copiar el asunto' },
  body: { name: 'Mensaje', copy: 'Copiar el mensaje' },
  open: 'Abrir en tu email',
}

function renderHandoff(body = BODY) {
  const onCopy = vi.fn()
  render(
    <Handoff
      to="ana@northwind.example"
      subject="Te invitan"
      body={body}
      link={LINK}
      labels={LABELS}
      onCopy={onCopy}
    />,
  )

  return onCopy
}

it('#411 shows the whole message by parts, each read-only and named', () => {
  renderHandoff()

  const box = within(screen.getByRole('group', { name: 'Envíalo tú' }))
  const to = box.getByRole<HTMLTextAreaElement>('textbox', { name: 'Para' })
  expect([to.value, to.readOnly]).toEqual(['ana@northwind.example', true])
  expect(box.getByRole<HTMLTextAreaElement>('textbox', { name: 'Asunto' }).value).toBe('Te invitan')
  const message = box.getByRole('textbox', { name: 'Mensaje' })
  expect(message.textContent).toBe(BODY)
  expect(message.getAttribute('aria-readonly')).toBe('true')
  expect(within(message).getByText(LINK).getAttribute('dir')).toBe('ltr')
})

it('#411 each copy button gives its own part', () => {
  const onCopy = renderHandoff()

  for (const name of ['Copiar la dirección', 'Copiar el asunto', 'Copiar el mensaje'])
    fireEvent.click(screen.getByRole('button', { name }))

  expect(onCopy.mock.calls).toEqual([
    ['to', 'ana@northwind.example'],
    ['subject', 'Te invitan'],
    ['body', BODY],
  ])
})

it.each([BODY, BODY.replaceAll('\n', '\r\n')])(
  '#411 opens an email with the three parts written',
  (written) => {
    renderHandoff(written)

    const link = screen.getByRole<HTMLAnchorElement>('link', { name: 'Abrir en tu email' })
    const address = new URL(link.href)
    expect(address.protocol + address.pathname).toBe('mailto:ana@northwind.example')
    expect(address.searchParams.get('subject')).toBe('Te invitan')
    expect(address.searchParams.get('body')).toBe(BODY.replaceAll('\n', '\r\n'))
  },
)
