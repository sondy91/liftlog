import { db } from './db'
import { readBackup } from './backupSchema'
import { upgradeExercise, upgradeSession } from './dataMigration'
import type { BackupFile } from './types'

async function blobToBase64(blob: Blob): Promise<string> {
  const buf = await blob.arrayBuffer()
  const bytes = new Uint8Array(buf)
  let bin = ''
  for (const b of bytes) bin += String.fromCharCode(b)
  return btoa(bin)
}

function base64ToBlob(base64: string, mime: string): Blob {
  const bin = atob(base64)
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return new Blob([bytes], { type: mime })
}

export async function buildBackup(): Promise<BackupFile> {
  const [profile, weighIns, exercises, templates, sessions, mediaRows] = await db.transaction(
    'r', [db.profile, db.weighIns, db.exercises, db.templates, db.sessions, db.media],
    () => Promise.all([
      db.profile.get('solo'),
      db.weighIns.toArray(),
      db.exercises.toArray(),
      db.templates.toArray(),
      db.sessions.toArray(),
      db.media.toArray(),
    ]),
  )
  const media = await Promise.all(
    mediaRows.map(async (row) => ({
      id: row.id,
      mime: row.mime,
      base64: await blobToBase64(row.data),
    })),
  )
  return {
    version: 2,
    exportedAt: Date.now(),
    profile: profile ?? null,
    weighIns,
    exercises: exercises.map(upgradeExercise),
    templates,
    sessions: sessions.map(upgradeSession),
    media,
  }
}

export async function exportBackup(): Promise<void> {
  const data = await buildBackup()
  const profile = await db.profile.get('solo')
  if (profile) await db.profile.put({ ...profile, lastExportedAt: Date.now(), updatedAt: Date.now() })
  const json = JSON.stringify(data, null, 2)
  const file = new File([json], 'liftlog-backup.json', { type: 'application/json' })
  const nav = navigator as Navigator & {
    canShare?: (d: ShareData) => boolean
  }
  if (nav.share && nav.canShare?.({ files: [file] })) {
    await nav.share({ files: [file], title: 'Liftlog backup' })
    return
  }
  const url = URL.createObjectURL(file)
  const a = document.createElement('a')
  a.href = url
  a.download = file.name
  a.click()
  URL.revokeObjectURL(url)
}

function newer<T extends { updatedAt?: number }>(incoming: T, existing: T | undefined): boolean {
  if (!existing) return true
  return (incoming.updatedAt ?? 0) >= (existing.updatedAt ?? 0)
}

export async function importBackup(input: BackupFile, mode: 'merge' | 'replace'): Promise<void> {
  const file = readBackup(input)
  if (mode === 'replace') {
    await db.transaction(
      'rw',
      [db.profile, db.weighIns, db.exercises, db.templates, db.sessions, db.media],
      async () => {
        await Promise.all([
          db.profile.clear(),
          db.weighIns.clear(),
          db.exercises.clear(),
          db.templates.clear(),
          db.sessions.clear(),
          db.media.clear(),
        ])
        if (file.profile) await db.profile.put(file.profile)
        await db.weighIns.bulkPut(file.weighIns)
        await db.exercises.bulkPut(file.exercises)
        await db.templates.bulkPut(file.templates)
        await db.sessions.bulkPut(file.sessions)
        for (const m of file.media) {
          await db.media.put({ id: m.id, mime: m.mime, data: base64ToBlob(m.base64, m.mime) })
        }
      },
    )
    return
  }

  await db.transaction(
    'rw',
    [db.profile, db.weighIns, db.exercises, db.templates, db.sessions, db.media],
    async () => {
      if (file.profile) {
        const cur = await db.profile.get('solo')
        if (newer(file.profile, cur)) await db.profile.put(file.profile)
      }
      for (const w of file.weighIns) {
        const cur = await db.weighIns.get(w.id)
        if (!cur) await db.weighIns.put(w)
      }
      for (const e of file.exercises) {
        const cur = await db.exercises.get(e.id)
        if (newer(e, cur)) await db.exercises.put(e)
      }
      for (const t of file.templates) {
        const cur = await db.templates.get(t.id)
        if (newer(t, cur)) await db.templates.put(t)
      }
      for (const s of file.sessions) {
        const cur = await db.sessions.get(s.id)
        if (newer(s, cur)) await db.sessions.put(s)
      }
      for (const m of file.media) {
        const cur = await db.media.get(m.id)
        if (!cur) await db.media.put({ id: m.id, mime: m.mime, data: base64ToBlob(m.base64, m.mime) })
      }
    },
  )
}

export async function parseBackupFile(file: File): Promise<BackupFile> {
  const text = await file.text()
  return readBackup(JSON.parse(text))
}
