import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { focusOn } from '../../../_shared/focus-on'

// A list that shows its first `first` items until «Ver N más», whose button goes away once pressed: the focus goes to
// the first item that appears, so reading goes on from there. `list` is the ref of the list of items.
export function useSeeMore(first: number) {
  const [all, setAll] = useState(false)
  const list = useRef<HTMLUListElement>(null)

  const seeMore = () => {
    flushSync(() => setAll(true))
    focusOn(list.current?.children[first])
  }

  return { all, showAll: () => setAll(true), seeMore, list }
}
