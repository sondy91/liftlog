import { liveQuery } from 'dexie'
import { useEffect, useState } from 'react'

export function useLive<T>(query: () => Promise<T>, deps: unknown[] = []) {
  const [value, setValue] = useState<T>()
  const [error, setError] = useState('')
  useEffect(() => {
    const sub = liveQuery(query).subscribe({ next: (data) => { setValue(data); setError('') },
      error: () => setError('Could not read your local data. Reload the app and try again.') })
    return () => sub.unsubscribe()
    // Query dependencies are supplied by each caller.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
  return { value, error }
}
