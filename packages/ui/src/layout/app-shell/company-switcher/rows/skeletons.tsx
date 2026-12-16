export function Skeletons() {
  return (
    <div className="flex flex-col gap-1 p-1" aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex h-11 items-center gap-2.5 px-1.5">
          <div
            data-slot="skeleton"
            className="size-7 rounded-md bg-sk2 motion-safe:animate-pulse"
          />
          <div
            data-slot="skeleton-text"
            className="h-3 w-32 rounded bg-sk1 motion-safe:animate-pulse"
          />
        </div>
      ))}
    </div>
  )
}
