import { useEffect, useState } from 'react'
import { db } from './db'
import { Icon } from './Icon'
import type { Exercise } from './types'

export function ExerciseVisual({ exercise, preload }: { exercise: Exercise; preload?: Exercise | null }) {
  const [loaded, setLoaded] = useState<{ id: string; url: string } | null>(null)
  useEffect(() => {
    if (exercise.mediaKind !== 'blob' || !exercise.mediaId) return
    let url: string | null = null
    let cancelled = false
    const mediaId = exercise.mediaId
    void db.media.get(mediaId).then((row) => {
      if (cancelled || !row) return
      url = URL.createObjectURL(row.data)
      setLoaded({ id: mediaId, url })
    })
    return () => { cancelled = true; if (url) URL.revokeObjectURL(url) }
  }, [exercise.mediaKind, exercise.mediaId])
  const blobUrl = exercise.mediaKind === 'blob' && loaded && loaded.id === exercise.mediaId ? loaded.url : null
  return (
    <div className={`visual-frame equipment-${exercise.equipment}`}>
      {blobUrl ? <img className="visual-img" src={blobUrl} alt={`${exercise.name} demonstration`} /> : <Icon name={exercise.equipment === 'bodyweight' ? 'bodyweight' : 'exercises'} className="equipment-art" weight="duotone" />}
      {preload?.mediaKind === 'blob' && preload.mediaId ? <PreloadBlob id={preload.mediaId} /> : null}
    </div>
  )
}

function PreloadBlob({ id }: { id: string }) {
  useEffect(() => {
    let url: string | null = null
    let cancelled = false
    void db.media.get(id).then((row) => {
      if (!row || cancelled) return
      url = URL.createObjectURL(row.data)
      const image = new Image()
      image.src = url
    })
    return () => { cancelled = true; if (url) URL.revokeObjectURL(url) }
  }, [id])
  return null
}
