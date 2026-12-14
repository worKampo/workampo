import { fireEvent, render, screen } from '@testing-library/react'
import { createRef } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import { SideMenu } from './side-menu'

// Ticket #446: the side menu of a tablet or phone closes when it is dragged more than 60 px towards its
// start edge: to the left, to the right in a right-to-left language. The two tests that expect it to stay
// open pass today and guard the swipe once it exists; the others are `it.fails` until it is built.

afterEach(() => {
  document.documentElement.removeAttribute('dir')
})

function renderMenu(dir: 'ltr' | 'rtl' = 'ltr') {
  const onClose = vi.fn()
  document.documentElement.dir = dir
  render(
    <div dir={dir}>
      <SideMenu label="Menu" onClose={onClose} opener={createRef<HTMLElement>()}>
        <a href="/">Home</a>
      </SideMenu>
    </div>,
  )
  return { onClose, target: screen.getByRole('link', { name: 'Home', hidden: true }) }
}

type Drag = { dx: number; dy?: number; pointerType?: string }

// A finger down at (300, 200), dragged by (dx, dy) in two moves, then lifted.
function drag(target: HTMLElement, { dx, dy = 0, pointerType = 'touch' }: Drag) {
  const at = (x: number, y: number) => ({ pointerType, pointerId: 1, clientX: x, clientY: y })
  fireEvent.pointerDown(target, { ...at(300, 200), isPrimary: true })
  fireEvent.pointerMove(target, at(300 + dx / 2, 200 + dy / 2))
  fireEvent.pointerMove(target, at(300 + dx, 200 + dy))
  fireEvent.pointerUp(target, at(300 + dx, 200 + dy))
}

it.fails('@id:companies-446-6 dragging the panel more than 60 px towards its start edge closes it', () => {
  const { onClose, target } = renderMenu()

  drag(target, { dx: -61 })

  expect(onClose).toHaveBeenCalledOnce()
})

it.fails('@id:companies-446-6 in a right-to-left language the edge is the right one', () => {
  const { onClose, target } = renderMenu('rtl')

  drag(target, { dx: -120 })
  expect(onClose).not.toHaveBeenCalled()
  drag(target, { dx: 61 })

  expect(onClose).toHaveBeenCalledOnce()
})

it('@id:companies-446-6 60 px or less, a drag the other way, a tap and a mostly vertical drag leave it open', () => {
  const { onClose, target } = renderMenu()

  drag(target, { dx: -60 })
  drag(target, { dx: 150 })
  drag(target, { dx: 0 })
  drag(target, { dx: -80, dy: 160 })

  expect(onClose).not.toHaveBeenCalled()
})

it('@id:companies-446-6 a mouse never closes it by dragging, and a swipe that is cancelled does not either', () => {
  const { onClose, target } = renderMenu()

  drag(target, { dx: -200, pointerType: 'mouse' })
  const at = (x: number) => ({ pointerType: 'touch', pointerId: 2, clientX: x, clientY: 200 })
  fireEvent.pointerDown(target, { ...at(300), isPrimary: true })
  fireEvent.pointerMove(target, at(200))
  fireEvent.pointerCancel(target, at(200))
  fireEvent.pointerUp(target, at(200))

  expect(onClose).not.toHaveBeenCalled()
})
