import { type ReactNode, useId } from 'react'

// A part of a page with its title over its card, when the page has several (Mi cuenta: «Perfil», «Preferencias»).
// `action`: the small button at the end of the title's line (the «+» of «Empresas»).
export function PageSection({
  title,
  action,
  children,
}: {
  title: string
  action?: ReactNode
  children: ReactNode
}) {
  const id = useId()
  const heading = (
    <h2 id={id} className="text-body font-semibold text-text">
      {title}
    </h2>
  )

  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      {action ? (
        <div className="flex items-center justify-between gap-3">
          {heading}
          {action}
        </div>
      ) : (
        heading
      )}
      {children}
    </section>
  )
}
