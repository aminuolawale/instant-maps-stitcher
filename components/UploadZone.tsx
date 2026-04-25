'use client'

import { useRef, useState, DragEvent, ChangeEvent } from 'react'

interface Props {
  onFile: (file: File) => void
}

export default function UploadZone({ onFile }: Props) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)

  const handleDrop = (e: DragEvent) => {
    e.preventDefault()
    setDragging(false)
    const file = e.dataTransfer.files[0]
    if (file) onFile(file)
  }

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) onFile(file)
  }

  return (
    <div
      onClick={() => inputRef.current?.click()}
      onDragOver={e => { e.preventDefault(); setDragging(true) }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
      style={{
        border: `1px dashed ${dragging ? 'var(--accent)' : 'rgba(255,255,255,0.15)'}`,
        borderRadius: 'var(--radius)',
        padding: '64px 40px',
        textAlign: 'center',
        cursor: 'pointer',
        background: dragging ? 'var(--accent-dim)' : 'var(--surface)',
        transition: 'border-color 0.2s, background 0.2s',
        userSelect: 'none',
      }}
    >
      <input
        ref={inputRef}
        type="file"
        accept=".gpx"
        style={{ display: 'none' }}
        onChange={handleChange}
      />
      <div style={{
        width: 48,
        height: 48,
        margin: '0 auto 20px',
        opacity: 0.35,
      }}>
        <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.5">
          <path d="M24 32V16M17 23l7-7 7 7" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M8 36a8 8 0 01-.7-15.9A12 12 0 1132 12.1 6 6 0 0140 18a6 6 0 010 12H8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
      <p style={{ fontSize: '1rem', fontWeight: 500, marginBottom: 8 }}>
        Drop your GPX file here
      </p>
      <p style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>
        or click to browse &mdash; .gpx files only
      </p>
    </div>
  )
}
