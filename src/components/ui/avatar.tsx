'use client'

import Image from 'next/image'
import { useState } from 'react'

export type AvatarSize = 'sm' | 'md' | 'lg'

const SIZES = {
  sm: { box: 'w-7 h-7',  text: 'text-[10px]', px: 28 },
  md: { box: 'w-9 h-9',  text: 'text-xs',     px: 36 },
  lg: { box: 'w-12 h-12', text: 'text-sm',    px: 48 },
}

const COLOR_CLASSES = [
  'bg-zinc-100   text-zinc-600',
  'bg-blue-100   text-blue-600',
  'bg-violet-100 text-violet-600',
  'bg-teal-100   text-teal-600',
  'bg-amber-100  text-amber-600',
  'bg-rose-100   text-rose-600',
]

function colorFor(name: string) {
  const h = name.split('').reduce((a, c) => a + c.charCodeAt(0), 0)
  return COLOR_CLASSES[h % COLOR_CLASSES.length]
}

function initials(name: string) {
  return name.split(' ').map(n => n[0]).slice(0, 2).join('').toUpperCase()
}

interface AvatarProps {
  name: string
  imageUrl?: string | null
  size?: AvatarSize
  square?: boolean
  className?: string
}

export function Avatar({ name, imageUrl, size = 'md', square = false, className = '' }: AvatarProps) {
  const s     = SIZES[size]
  const shape = square ? 'rounded-lg' : 'rounded-full'
  const [imgFailed, setImgFailed] = useState(false)

  if (imageUrl && !imgFailed) {
    return (
      <div title={name} className={`${s.box} ${shape} shrink-0 overflow-hidden ${className} relative ${colorFor(name)} flex items-center justify-center`}>
        <span className={`${s.text} font-bold absolute`}>{initials(name)}</span>
        <Image
          src={imageUrl} alt={name} width={s.px} height={s.px}
          className="w-full h-full object-cover relative z-10"
          onError={() => setImgFailed(true)}
        />
      </div>
    )
  }
  return (
    <div
      title={name}
      className={`${s.box} ${shape} ${colorFor(name)} flex items-center justify-center font-bold shrink-0 ${className}`}
    >
      <span className={s.text}>{initials(name)}</span>
    </div>
  )
}
