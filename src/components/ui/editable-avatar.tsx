'use client'

import { useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Camera } from 'lucide-react'
import { Avatar, type AvatarSize } from './avatar'

interface Props {
  entityType: 'profile' | 'lead' | 'contact' | 'company'
  entityId: string
  name: string
  imageUrl?: string | null
  size?: AvatarSize
  square?: boolean
}

const MAX_DIMENSION = 512      // resize to max 512x512 for avatars
const JPEG_QUALITY = 0.85

/**
 * Resize and compress an image in the browser via canvas.
 * Returns a Blob ready to upload.
 */
async function compressImage(file: File): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      const scale = Math.min(MAX_DIMENSION / img.width, MAX_DIMENSION / img.height, 1)
      const w = Math.round(img.width * scale)
      const h = Math.round(img.height * scale)
      const canvas = document.createElement('canvas')
      canvas.width = w; canvas.height = h
      const ctx = canvas.getContext('2d')
      if (!ctx) { reject(new Error('canvas ctx')); return }
      ctx.drawImage(img, 0, 0, w, h)
      canvas.toBlob(blob => {
        if (!blob) { reject(new Error('no blob')); return }
        resolve(blob)
      }, 'image/jpeg', JPEG_QUALITY)
    }
    img.onerror = () => reject(new Error('no se pudo cargar la imagen'))
    img.src = URL.createObjectURL(file)
  })
}

export function EditableAvatar({ entityType, entityId, name, imageUrl, size = 'lg', square = false }: Props) {
  const router = useRouter()
  const inputRef = useRef<HTMLInputElement>(null)
  const [isPending, startTransition] = useTransition()
  const [preview, setPreview] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  function handleClick() {
    inputRef.current?.click()
  }

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (!file.type.startsWith('image/')) { setError('Solo imágenes'); return }
    if (file.size > 10 * 1024 * 1024) { setError('Máximo 10MB'); return }

    setError(null)

    // Preview immediately
    const reader = new FileReader()
    reader.onload = () => setPreview(reader.result as string)
    reader.readAsDataURL(file)

    startTransition(async () => {
      try {
        // Compress in the browser — avoids server body limits
        const blob = await compressImage(file)

        const formData = new FormData()
        formData.append('file', blob, 'avatar.jpg')
        formData.append('entityType', entityType)
        formData.append('entityId', entityId)

        const res = await fetch('/api/upload-avatar', {
          method: 'POST',
          body: formData,
        })

        const json = await res.json()
        if (!res.ok) {
          setError(json.error ?? 'Error al subir')
          setPreview(null)
          return
        }

        router.refresh()
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Error')
        setPreview(null)
      }
    })
  }

  const displayUrl = preview || imageUrl

  return (
    <div className="relative group inline-block">
      <button type="button" onClick={handleClick} className="relative cursor-pointer" disabled={isPending}>
        <Avatar name={name} imageUrl={displayUrl} size={size} square={square} />
        <div className={`absolute inset-0 ${square ? 'rounded-lg' : 'rounded-full'} bg-black/0 group-hover:bg-black/30 transition-colors flex items-center justify-center`}>
          <Camera className="w-4 h-4 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
        </div>
        {isPending && (
          <div className={`absolute inset-0 ${square ? 'rounded-lg' : 'rounded-full'} bg-black/40 flex items-center justify-center`}>
            <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
          </div>
        )}
      </button>
      <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={handleFile} />
      {error && <p className="text-[9px] text-red-500 mt-0.5 text-center max-w-[150px]">{error}</p>}
    </div>
  )
}
