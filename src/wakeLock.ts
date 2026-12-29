export async function requestWakeLock(): Promise<{ release: () => Promise<void> } | null> {
  try {
    const lock = await navigator.wakeLock?.request('screen')
    if (!lock) return null
    return {
      release: async () => {
        try {
          await lock.release()
        } catch {
          /* already released */
        }
      },
    }
  } catch {
    return null
  }
}
