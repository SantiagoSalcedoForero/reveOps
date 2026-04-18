'use client'

import { UploadAttachment } from './upload-attachment'

interface Props {
  entityType: 'lead' | 'contact' | 'company' | 'deal'
  entityId: string
}

export function AttachmentsBar({ entityType, entityId }: Props) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 px-4 py-3 flex items-center gap-3 flex-wrap">
      <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide">Adjuntar</p>
      <UploadAttachment entityType={entityType} entityId={entityId} docType="transcript" />
      <UploadAttachment entityType={entityType} entityId={entityId} docType="document" />
    </div>
  )
}
