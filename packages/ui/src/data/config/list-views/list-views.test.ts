import { describe, expect, it } from 'vitest'
import { sampleConfig } from '../../test-support/_shared/sample-list.test-support'
import { resolveListConfig } from '../list-config-defaults/list-config-defaults'
import { resolveViews } from './list-views'

const noun = { one: 'miembro', many: 'miembros', none: 'Nada', all: 'Todos los miembros' }
const off = { id: 'off', label: 'De baja', set: { status: ['off'] } }
const every = { id: 'every', label: 'Todos', set: {} }

describe('resolveViews (#396)', () => {
  it('gives a list that declares none one view with the filters it starts with, named `noun.all`', async () => {
    const config = sampleConfig({ noun, start: { status: ['active'] } })

    const { views, home, start } = resolveViews(config, true)

    expect(views).toEqual([{ id: 'all', label: 'Todos los miembros', set: { status: ['active'] } }])
    expect(home).toBe(views[0])
    expect(start).toEqual({ status: ['active'] })
  })

  it('with figures and no declared view still opens with the filters it starts with', async () => {
    const figures = [{ id: 'off', label: 'Bajas', set: { status: ['off'] } }]
    const named = (config: ReturnType<typeof sampleConfig>) => {
      const { views, home, start } = resolveViews(config, true)

      return { views: views.map(({ id, label }) => `${id} ${label}`), home: home?.id, start }
    }

    expect(named(sampleConfig({ noun, figures }))).toEqual({
      views: ['all Todos los miembros', 'off Bajas'],
      home: 'all',
      start: {},
    })
    // A figure with those filters is that view.
    const whole = { id: 'whole', label: 'Todos', set: {} }
    expect(named(sampleConfig({ noun, figures: [...figures, whole] }))).toEqual({
      views: ['off Bajas', 'whole Todos los miembros'],
      home: 'whole',
      start: {},
    })
  })

  it('gives none to a list with neither views, figures nor `noun.all`', async () => {
    const { all: _all, ...unnamed } = noun

    expect(resolveViews(sampleConfig({ noun: unnamed }), true)).toEqual({
      views: [],
      figures: [],
      start: {},
    })
  })

  it('opens in `startView`, else in the first declared view', async () => {
    const config = sampleConfig({ noun, views: [every, off] })

    expect(resolveViews(config, true).home?.id).toBe('every')
    expect(resolveViews({ ...config, startView: 'off' }, true).home?.id).toBe('off')
    expect(resolveViews({ ...config, startView: 'off' }, true).start).toEqual({ status: ['off'] })
    expect(resolveViews({ ...config, startView: 'nope' }, true).home?.id).toBe('every')
  })

  it('@id:companies-356-1 puts the saved views after the predefined ones, and none of them is the home one', async () => {
    const saved = { f: off.set, q: '', sort: 'name', hidden: [], pageSize: 25 }
    const config = sampleConfig({ noun, views: [{ ...off, id: 'mine', saved }, every] })

    expect(resolveViews(config, true).views.map((view) => view.id)).toEqual(['every', 'mine'])
    expect(resolveViews(config, true).home?.id).toBe('every')
  })

  it('draws the figure of a view with `fig`, its value and its badge, in the order of the views', async () => {
    const views = [every, { ...off, fig: 'Bajas', value: 2, status: 'baja' }]

    expect(resolveViews(sampleConfig({ noun, views }), true).figures).toEqual([
      { id: 'off', label: 'Bajas', set: { status: ['off'] }, value: 2, badge: 'baja' },
    ])
  })

  it('resolved twice, a config keeps its views, its home and its figures', async () => {
    const figures = [
      { id: 'one', label: 'Sin acceso', set: { status: ['off'] }, value: 2 },
      { id: 'two', label: 'Propietarios', set: { role: ['owner'] }, view: 'Dueños' },
    ]
    const once = resolveListConfig(sampleConfig({ noun, views: [every, off], figures }))
    const twice = resolveListConfig(once)

    expect(once.views?.map((view) => view.label)).toEqual(['Todos', 'De baja', 'Dueños'])
    expect(once.figures?.map((figure) => figure.label)).toEqual(['Sin acceso', 'Propietarios'])
    expect(twice).toEqual(once)
  })

  it('with `viewsOn: false` keeps the figures and the filters it starts with, and has no view', async () => {
    const figures = [{ id: 'one', label: 'Sin acceso', set: { status: ['off'] } }]
    const config = sampleConfig({ noun, figures, start: { status: ['off'] }, viewsOn: false })
    const resolved = resolveListConfig(config)

    expect(resolved).toMatchObject({
      views: [],
      figures,
      start: { status: ['off'] },
      viewsOn: false,
    })
    expect(resolveListConfig(resolved)).toEqual(resolved)
  })
})
