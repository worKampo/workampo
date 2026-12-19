import { useState } from 'react'

// The branches the person closed. They are forgotten when the query (search and filters) changes.
export function useClosedBranches(signature: string) {
  const [held, setHeld] = useState<{ signature: string; ids: string[] }>({ signature, ids: [] })
  const ids = held.signature === signature ? held.ids : []
  const toggle = (id: string) =>
    setHeld({
      signature,
      ids: ids.includes(id) ? ids.filter((other) => other !== id) : [...ids, id],
    })

  return { closed: new Set(ids), toggle }
}
