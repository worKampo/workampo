import { useEffect, useState } from 'react'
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
type Saved = { id: string; state: ListSnapshot }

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
  const [done, setDone] = useState<Done>()
  const [saved, setSaved] = useState<Saved>()

  // Said once its dialog is gone: a modal one covers whatever is told while it is open.
  useEffect(() => {
    if (!done || question) return
    setDone(undefined)
    actions?.onDone(done)
  }, [done, question, actions])

  // What was saved becomes the current view when the app hands it back, unless the person has moved on meanwhile.
  useEffect(() => {
    const own = saved && config.views?.find(({ id }) => id === saved.id)
    if (!saved || !own) return
    if (isListEdited(config, { ...saved.state, view: own.id, page: 1 })) return
    setSaved(undefined)
    if (!isListEdited(config, { ...state, view: own.id }))
      onStateChange({ ...viewState(config, own), page: state.page })
  }, [saved, config, state, onStateChange])

  // The text that says why it did not work, if it did not.
  const finish = (what: Done, result: SaveResult) => {
    if (!result.ok) return result.error
    // Only its own dialog: the person may have left it meanwhile and opened another.
    setQuestion((current) => (current === question ? undefined : current))
    setDone(what)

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
      const result = await actions.update({ id: view.id, state: kept })
      if (result.ok) setSaved({ id: view.id, state: kept })
      finish('saved', result)
    },
    // The answer of the dialog of the name.
    name: async (name: string) => {
      if (!actions || !question) return undefined
      if (question.kind === 'rename')
        return finish('renamed', await actions.update({ id: question.view.id, name }))
      const kept = snapshotOf(state)
      const result = await actions.save({ name, state: kept })
      if (result.ok) setSaved({ id: result.id, state: kept })

      return finish('saved', result)
    },
    remove: async () => {
      if (!actions || !question) return undefined
      const result = await actions.remove(question.view.id)
      if (result.ok) onStateChange(defaultListState(config))

      return finish('deleted', result)
    },
  }
}
