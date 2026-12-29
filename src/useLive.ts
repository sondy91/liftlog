import { liveQuery } from 'dexie'
import { useEffect, useState } from 'react'

export function useLive<T>(fn: () => T | Promise<T>, deps: unknown[] = []): { value: T | undefined; error: string } {
  const [value, setValue] = useState<T | undefined>(undefined)
  const [error, setError] = useState('')
  useEffect(() => {
    let got = false
    const sub = liveQuery(fn).subscribe({
      next: (v) => {
        got = true
        setValue(v as T)
        setError('')
      },
      error: () => setError('Could not read your local data. Reload the app and try again.'),
    })
    return () => {
      sub.unsubscribe()
      if (!got) setValue(undefined)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
  return { value, error }
}
