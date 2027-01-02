import { describe, expect, it } from 'vitest'
import {
  SETTING_ACTIONS,
  type SettingStep,
  settingIn,
  stepChanges,
  stepOf,
} from './setting-history'

describe('what the history keeps of a setting', () => {
  it.each<{ step: SettingStep; before: string | null; after: string | null }>([
    { step: { kind: 'created', after: 50 }, before: null, after: '50' },
    { step: { kind: 'created', after: null }, before: null, after: 'none' },
    { step: { kind: 'changed', before: 50, after: null }, before: '50', after: 'none' },
    { step: { kind: 'removed', before: null }, before: 'none', after: null },
    { step: { kind: 'kept', asked: 300, max: 200 }, before: '300', after: '200' },
  ])('$step.kind: no limit is not the same as nothing', ({ step, before, after }) => {
    const changes = stepChanges('core.max-people', step)

    expect(changes).toEqual([{ field: 'core.max-people', type: 'text', before, after }])
    const entry = { action: SETTING_ACTIONS[step.kind], changes }
    expect(stepOf(entry)).toEqual(step)
    expect(settingIn(entry)).toEqual({ key: 'core.max-people', step })
  })

  it('refuses an action of something else', () => {
    const entry = { action: 'core.support.entered', changes: [] }

    expect(() => stepOf(entry)).toThrow(/entered/)
    expect(settingIn(entry)).toBeNull()
  })
})
