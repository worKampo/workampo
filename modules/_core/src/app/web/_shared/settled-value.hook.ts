import { useEffect, useState } from 'react'

const SETTLE_MS = 250

// The value once it stops changing for a moment, for a request that is not wanted at each key. The first one is there
// from the start.
export function useSettledValue<Value>(value: Value): Value {
  const [settled, setSettled] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), SETTLE_MS)

    return () => clearTimeout(timer)
  }, [value])

  return settled
}
