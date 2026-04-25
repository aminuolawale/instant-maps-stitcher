'use client'

import { useEffect, useRef } from 'react'

interface Props {
  videoBlob: Blob
  routeName: string
  distanceKm: number
  frameCount: number
  stepMeters: number
  onReset: () => void
}

export default function VideoResult({
  videoBlob,
  routeName,
  distanceKm,
  frameCount,
  stepMeters,
  onReset,
}: Props) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const objectUrl = useRef<string>('')

  useEffect(() => {
    objectUrl.current = URL.createObjectURL(videoBlob)
    if (videoRef.current) {
      videoRef.current.src = objectUrl.current
    }
    return () => {
      URL.revokeObjectURL(objectUrl.current)
    }
  }, [videoBlob])

  const handleDownload = () => {
    const a = document.createElement('a')
    a.href = objectUrl.current
    const slug = routeName.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '')
    a.download = `${slug || 'route'}-preview.webm`
    a.click()
  }

  const stats = [
    { label: 'Route', value: routeName },
    { label: 'Distance', value: `${distanceKm} km` },
    { label: 'Frames', value: `${frameCount}` },
    { label: 'Step', value: `${stepMeters} m` },
  ]

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      <video
        ref={videoRef}
        controls
        autoPlay
        loop
        style={{
          width: '100%',
          borderRadius: 'var(--radius)',
          background: '#000',
          display: 'block',
        }}
      />

      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(4, 1fr)',
        gap: 1,
        background: 'var(--border)',
        border: '1px solid var(--border)',
        borderRadius: 'var(--radius)',
        overflow: 'hidden',
      }}>
        {stats.map(s => (
          <div key={s.label} style={{
            background: 'var(--surface)',
            padding: '16px 20px',
          }}>
            <p style={{ fontSize: '0.65rem', letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--muted)', marginBottom: 6 }}>
              {s.label}
            </p>
            <p style={{ fontSize: '0.95rem', fontWeight: 600, color: 'var(--text)' }}>
              {s.value}
            </p>
          </div>
        ))}
      </div>

      <div style={{ display: 'flex', gap: 12 }}>
        <button
          onClick={handleDownload}
          style={{
            flex: 1,
            padding: '14px 24px',
            background: 'var(--text)',
            color: 'var(--bg)',
            fontSize: '0.8rem',
            fontWeight: 600,
            letterSpacing: '0.12em',
            textTransform: 'uppercase',
            borderRadius: 'var(--radius)',
            transition: 'opacity 0.15s',
          }}
          onMouseEnter={e => (e.currentTarget.style.opacity = '0.85')}
          onMouseLeave={e => (e.currentTarget.style.opacity = '1')}
        >
          Download .webm
        </button>
        <button
          onClick={onReset}
          style={{
            padding: '14px 24px',
            border: '1px solid var(--border)',
            color: 'var(--muted)',
            fontSize: '0.8rem',
            fontWeight: 500,
            letterSpacing: '0.1em',
            textTransform: 'uppercase',
            borderRadius: 'var(--radius)',
            background: 'transparent',
            transition: 'border-color 0.15s, color 0.15s',
          }}
          onMouseEnter={e => {
            e.currentTarget.style.borderColor = 'rgba(255,255,255,0.25)'
            e.currentTarget.style.color = 'var(--text)'
          }}
          onMouseLeave={e => {
            e.currentTarget.style.borderColor = 'var(--border)'
            e.currentTarget.style.color = 'var(--muted)'
          }}
        >
          New Route
        </button>
      </div>
    </div>
  )
}
