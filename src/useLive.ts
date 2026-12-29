import { liveQuery } from 'dexie'
import { useEffect, useState } from 'react'

export function useLive<T>(fn: () => T | Promise<T>, deps: unknown[] = []): T | undefined {
  const [value, setValue] = useState<T | undefined>(undefined)
  useEffect(() => {
    let got = false
    const sub = liveQuery(fn).subscribe({
      next: (v) => {
        got = true
        setValue(v as T)
      },
      error: () => undefined,
    })
    return () => {
      sub.unsubscribe()
      if (!got) setValue(undefined)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
  return value
}
