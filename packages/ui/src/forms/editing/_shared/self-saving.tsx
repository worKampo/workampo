import { createContext, type ReactNode, useContext } from 'react'
import { reportMisuse, useEditSurface } from '../edit-surface/edit-surface'

// The pieces that save themselves wrap their own Input or Select in this, so the surface lets them be.
const SelfSavingContext = createContext(false)

export function SelfSaving({ children }: { children: ReactNode }) {
  return <SelfSavingContext.Provider value={true}>{children}</SelfSavingContext.Provider>
}

// A loose Input or Select of a record or a settings page mixes two ways of saving (ADR-0104): it warns in
// development and throws in a test. Inside a form surface, a group or the piece that saves itself it is fine.
export function useLooseControlCheck(control: string) {
  const surface = useEditSurface()
  const selfSaving = useContext(SelfSavingContext)

  if (surface && surface.type !== 'form' && !selfSaving) {
    reportMisuse(
      `${control} loose inside a ${surface.type}: there each data saves by itself, use the field or control that does, or an EditGroup.`,
    )
  }
}
