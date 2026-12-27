import { useCallback, useRef, useState } from 'react'
import type { InvitationRole } from '#domain/companies/invitations/invitation-access/invitation-access'

// What has been chosen, without what the block starts with.
export type GiveDraft = { roleKey?: InvitationRole | undefined; unitId?: string | undefined }

// Not HTMLElement: the select's type clashes with the one of the Cloudflare types.
type Focusable = { focus: () => void }

export type Giving = ReturnType<typeof useGiving>

// The block «Dar acceso» of a record: whether it is open and what is chosen in it. The record keeps it, so another tab
// loses nothing and closing asks first (`isDirty`). `startsOpen`: the record was opened to give an access.
export function useGiving({ startsOpen = false }: { startsOpen?: boolean | undefined } = {}) {
  const [isOpen, setOpen] = useState(startsOpen)
  const [draft, setDraft] = useState<GiveDraft>({})
  // The focus goes in as the block opens and back to the «+» as it closes, never when only the tab changes.
  const next = useRef<'field' | 'button' | null>(startsOpen ? 'field' : null)
  const take = (what: 'field' | 'button', node: Focusable | null) => {
    if (!node || next.current !== what) return
    next.current = null
    node.focus()
  }

  return {
    isOpen,
    draft,
    isDirty: isOpen && (draft.roleKey !== undefined || draft.unitId !== undefined),
    choose: (chosen: GiveDraft) => setDraft((last) => ({ ...last, ...chosen })),
    open() {
      next.current = 'field'
      setOpen(true)
    },
    close() {
      next.current = 'button'
      setOpen(false)
      setDraft({})
    },
    fieldRef: useCallback((node: Focusable | null) => take('field', node), []),
    buttonRef: useCallback((node: Focusable | null) => take('button', node), []),
  }
}
