import { Button, buttonClassName as realButtonClassName } from '../button/button'
import { RiskyActions } from '../risky-actions/risky-actions'
import { RiskyAction } from './risky-action'

// Loaders kept by name for the tests that call them (ticket 542); the modules exist now.
export function loadRiskyActions() {
  return Promise.resolve({ RiskyActions, RiskyAction })
}

export function loadPlannedButton() {
  // The tests pass plain strings for the style, so the class builder is typed with them.
  const buttonClassName = (style?: { variant?: string; size?: string }) =>
    realButtonClassName(style as Parameters<typeof realButtonClassName>[0])
  return Promise.resolve({ Button, buttonClassName })
}
