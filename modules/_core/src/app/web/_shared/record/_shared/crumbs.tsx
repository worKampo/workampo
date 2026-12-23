import { Fragment, type ReactNode } from 'react'

// A path, from the outside in: «Sede Norte › Almacén Norte». The names are what a person wrote, in any direction.
export function Crumbs({ items }: { items: { id: string; image: ReactNode; name: string }[] }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      {items.map(({ id, image, name }, index) => (
        <Fragment key={id}>
          {index > 0 && (
            <span aria-hidden="true" className="text-text-2">
              ›
            </span>
          )}
          <span className="inline-flex min-w-0 items-center gap-1.5">
            {image}
            <bdi className="group-hover:underline">{name}</bdi>
          </span>
        </Fragment>
      ))}
    </span>
  )
}
