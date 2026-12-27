import type { SavedChange } from '../../../_shared/saved-field/saved-field.hook'
import type { Access } from '../access-notes/access-notes'

// What whoever may change the accesses of a list does with each one: how it is sent and what to say.
export type AccessEditing = {
  setRole: (access: Access, roleKey: string) => SavedChange
  remove: (access: Access) => SavedChange
  // Why it cannot be removed, when it is the only one.
  onlyOne?: string | undefined
}
