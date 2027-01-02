import { describe, expect, it } from 'vitest'
import { SETTING_ACTIONS, type SettingStep, stepChanges, stepOf } from './setting-history'

describe('what the history keeps of a setting', () => {
  it.each<{ step: SettingStep; before: string | null; after: string | null }>([
    { step: { kind: 'created', after: 50 }, before: null, after: '50' },
    { step: { kind: 'created', after: null }, before: null, after: 'none' },
    { step: { kind: 'changed', before: 50, after: null }, before: '50', after: 'none' },
    { step: { kind: 'removed', before: null }, before: 'none', after: null },
  ])('$step.kind: no limit is not the same as nothing', ({ step, before, after }) => {
    const changes = stepChanges('core.max-people', step)

    expect(changes).toEqual([{ field: 'core.max-people', type: 'text', before, after }])
    expect(
      stepOf({ action: SETTING_ACTIONS[step.kind], changes: JSON.stringify(changes) }),
    ).toEqual(step)
  })

  it('refuses an action of something else', () => {
    expect(() => stepOf({ action: 'core.support.entered', changes: '[]' })).toThrow(/entered/)
  })
})
