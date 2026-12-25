import { useEffect, useRef, useState } from 'react'
import type { ListSnapshot, ListView, ResolvedListConfig } from '../../config/_shared/list-config'
import type { ListState, SavedViewActions, SaveResult } from '../../data-list/data-list.types'
import {
  defaultListState,
  isListEdited,
  snapshotOf,
  viewState,
} from '../../state/list-state/list-state'

// The question on screen: the name of a new view or of the current one, or whether to delete it.
export type SavedViewQuestion = { kind: 'save' | 'rename' | 'remove'; view: ListView }

type Done = Parameters<SavedViewActions['onDone']>[0]
type Told = { done: Done } | { error: string }
// `from`: the view the person was in when it was sent.
type Saved = { id: string; state: ListSnapshot; from: string | undefined }

export type SavingViews = ReturnType<typeof useSavedViews>

// What the views button does with the person's own views: what it asks, what it sends, and where the table ends.
export function useSavedViews<Row>({
  config,
  state,
  onStateChange,
  actions,
  view,
}: {
  config: ResolvedListConfig<Row>
  state: ListState
  onStateChange: (next: ListState) => void
  actions: SavedViewActions | undefined
  view: ListView | undefined
}) {
  const [question, setQuestion] = useState<SavedViewQuestion>()
  const asked = useRef(question)
  const [told, setTold] = useState<Told[]>([])
  const [saved, setSaved] = useState<Saved>()
  // The view the person is in. One that is gone leaves the table at home, which nobody chose.
  const chosen = useRef(state.view)
  useEffect(() => {
    if (state.view !== undefined || config.views?.some(({ id }) => id === chosen.current))
      chosen.current = state.view
  }, [state.view, config])

  // Said once its dialog is gone: a modal one covers whatever is told while it is open.
  useEffect(() => {
    asked.current = question
    if (told.length === 0 || question) return
    setTold([])
    // The errors last: the app may show one notice at a time.
    for (const each of told) if ('done' in each) actions?.onDone(each.done)
    for (const each of told) if ('error' in each) actions?.onFailed(each.error)
  }, [told, question, actions])

  // What was saved becomes the current view when the app hands it back, unless the person has moved on meanwhile.
  useEffect(() => {
    const own = saved && config.views?.find(({ id }) => id === saved.id)
    if (!saved || !own) return
    if (chosen.current !== saved.from) return setSaved(undefined)
    if (isListEdited(config, { ...saved.state, view: own.id, page: 1 })) return
    setSaved(undefined)
    if (!isListEdited(config, { ...state, view: own.id }))
      onStateChange({ ...viewState(config, own), page: state.page })
  }, [saved, config, state, onStateChange])

  // The text that says why it did not work, if it did not. The person may have left its dialog meanwhile, and opened
  // another: that one stays, and an error with no dialog of its own is told apart.
  const finish = (done: Done, result: SaveResult) => {
    const here = question !== undefined && asked.current === question
    if (!result.ok) {
      if (!here) setTold((waiting) => [...waiting, { error: result.error }])

      return result.error
    }
    if (here) setQuestion(undefined)
    setTold((waiting) => [...waiting, { done }])

    return undefined
  }

  return {
    actions,
    question,
    ask: (kind: SavedViewQuestion['kind']) => view && setQuestion({ kind, view }),
    close: () => setQuestion(undefined),
    saveChanges: async () => {
      if (!actions || !view) return
      const kept = snapshotOf(state)
      const from = chosen.current
      const result = await actions.update({ id: view.id, state: kept })
      if (result.ok) setSaved({ id: view.id, state: kept, from })
      finish('saved', result)
    },
    // The answer of the dialog of the name.
    name: async (name: string) => {
      if (!actions || !question) return undefined
      if (question.kind === 'rename')
        return finish('renamed', await actions.update({ id: question.view.id, name }))
      const kept = snapshotOf(state)
      const from = chosen.current
      const result = await actions.save({ name, state: kept })
      if (result.ok) setSaved({ id: result.id, state: kept, from })

      return finish('saved', result)
    },
    remove: async () => {
      if (!actions || !question) return undefined
      const result = await actions.remove(question.view.id)
      if (result.ok && chosen.current === question.view.id) onStateChange(defaultListState(config))

      return finish('deleted', result)
    },
  }
}
