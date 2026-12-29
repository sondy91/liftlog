export const EXPORT_REMINDER_MS = 14 * 24 * 60 * 60 * 1000

export function exportReminder(lastExportedAt: number | null | undefined, now = Date.now()): string | null {
  if (lastExportedAt == null) return 'Export a backup so this device is not the only copy of your training.'
  if (now - lastExportedAt > EXPORT_REMINDER_MS) {
    return 'Your last backup is more than two weeks old. Export again to keep a current copy.'
  }
  return null
}

export async function requestPersistentStorage(): Promise<boolean> {
  if (!navigator.storage?.persist) return false
  return navigator.storage.persist()
}
