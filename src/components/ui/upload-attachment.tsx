'use client'

import { useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Paperclip, FileText, Loader2 } from 'lucide-react'

interface Props {
  entityType: 'lead' | 'contact' | 'company' | 'deal'
  entityId: string
  /** 'transcript' creates a meeting transcript activity; otherwise generic 'document' */
  docType?: 'transcript' | 'document'
  label?: string
  /** comma-separated MIME types or extensions, default accepts md/txt/docx/pdf for transcripts */
  accept?: string
}

export function UploadAttachment({
  entityType, entityId, docType = 'document', label, accept,
}: Props) {
  const router = useRouter()
  const inputRef = useRef<HTMLInputElement>(null)
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  const isTranscript = docType === 'transcript'
  const defaultAccept = isTranscript ? '.md,.txt,.docx,.pdf,.vtt' : undefined
  const defaultLabel  = isTranscript ? 'Subir transcripción (.md)' : 'Adjuntar documento'

  function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (file.size > 10 * 1024 * 1024) { setError('Máximo 10MB'); return }

    setError(null)
    setSuccess(null)

    startTransition(async () => {
      try {
        const fd = new FormData()
        fd.append('file', file)
        fd.append('entityType', entityType)
        fd.append('entityId', entityId)
        fd.append('docType', docType)

        const res = await fetch('/api/upload-document', { method: 'POST', body: fd })
        const json = await res.json()
        if (!res.ok) {
          setError(json.error ?? 'Error al subir')
          return
        }
        setSuccess(`✓ ${json.fileName} subido`)
        setTimeout(() => setSuccess(null), 3000)
        router.refresh()
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Error')
      }
    })
  }

  return (
    <div className="inline-flex items-center gap-2">
      <button type="button" onClick={() => inputRef.current?.click()} disabled={isPending}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-violet-600 hover:text-violet-700 hover:bg-violet-50 border border-violet-200 rounded-lg transition-colors disabled:opacity-50">
        {isPending
          ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
          : isTranscript ? <FileText className="w-3.5 h-3.5" /> : <Paperclip className="w-3.5 h-3.5" />}
        {label ?? defaultLabel}
      </button>
      <input ref={inputRef} type="file" accept={accept ?? defaultAccept}
        className="hidden" onChange={handleFile} />

      {error && <span className="text-[10px] text-red-500">{error}</span>}
      {success && <span className="text-[10px] text-green-600">{success}</span>}
    </div>
  )
}
