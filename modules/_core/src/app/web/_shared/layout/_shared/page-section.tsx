import { type ReactNode, useId } from 'react'

// A part of a page with its title over its card, when the page has several (Mi cuenta: «Perfil», «Preferencias»).
export function PageSection({ title, children }: { title: string; children: ReactNode }) {
  const id = useId()

  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <h2 id={id} className="text-body font-semibold text-text">
        {title}
      </h2>
      {children}
    </section>
  )
}
