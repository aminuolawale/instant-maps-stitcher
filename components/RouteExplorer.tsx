'use client'

import { useState, useCallback } from 'react'
import dynamic from 'next/dynamic'
import { parseGpx, type GpxData } from '@/lib/gpx'
import { sampleRoute, type SampledPoint, type RouteStats } from '@/lib/sampler'
import { findHotspots, type PhotoHotspot } from '@/lib/photos'
import UploadZone from './UploadZone'
import PhotoPanel from './PhotoPanel'

const RouteMap = dynamic(() => import('./RouteMap'), { ssr: false })

type Phase = 'idle' | 'loading' | 'exploring'

interface ExploreData {
  gpx: GpxData
  samples: SampledPoint[]
  hotspots: PhotoHotspot[]
  stats: RouteStats
}

export default function RouteExplorer() {
  const [phase, setPhase] = useState<Phase>('idle')
  const [data, setData] = useState<ExploreData | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [loadProgress, setLoadProgress] = useState({ done: 0, total: 0 })
  const [error, setError] = useState<string | null>(null)

  const handleFile = useCallback(async (file: File) => {
    setError(null)
    let gpx: GpxData
    try {
      const text = await file.text()
      gpx = parseGpx(text)
      if (gpx.points.length < 2) {
        setError('GPX file has fewer than 2 track points.')
        return
      }
    } catch {
      setError('Could not parse GPX file.')
      return
    }

    const { samples, stats } = sampleRoute(gpx.points, 60)
    setLoadProgress({ done: 0, total: 28 })
    setPhase('loading')

    try {
      const hotspots = await findHotspots(gpx.points, (done, total) =>
        setLoadProgress({ done, total })
      )
      setData({ gpx, samples, hotspots, stats })
      setPhase('exploring')
    } catch {
      setError('Failed to fetch photo data. Please try again.')
      setPhase('idle')
    }
  }, [])

  const handleReset = useCallback(() => {
    setPhase('idle')
    setData(null)
    setSelectedId(null)
    setError(null)
  }, [])

  const selectedHotspot = data?.hotspots.find(h => h.id === selectedId) ?? null

  if (phase === 'idle') {
    return (
      <div>
        {error && (
          <p style={{
            fontSize: '0.8rem', color: '#e87060', marginBottom: 12,
            padding: '10px 14px', background: 'rgba(232,112,96,0.08)',
            borderRadius: 'var(--radius)',
          }}>{error}</p>
        )}
        <UploadZone onFile={handleFile} />
      </div>
    )
  }

  if (phase === 'loading') {
    const pct = loadProgress.total > 0
      ? Math.round((loadProgress.done / loadProgress.total) * 100)
      : 0
    return (
      <div style={{
        background: 'var(--surface)',
        border: '1px solid var(--border)',
        borderRadius: 'var(--radius)',
        padding: '40px 32px',
        display: 'flex',
        flexDirection: 'column',
        gap: 20,
      }}>
        <p className="label">Searching for photos along your route</p>
        <div style={{ height: 2, background: 'var(--border)', borderRadius: 1, overflow: 'hidden' }}>
          <div style={{
            height: '100%',
            width: `${pct}%`,
            background: 'var(--text)',
            borderRadius: 1,
            transition: 'width 0.2s ease-out',
          }} />
        </div>
        <p style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>
          {loadProgress.done} / {loadProgress.total} locations checked
        </p>
      </div>
    )
  }

  // Exploring phase — full-screen overlay
  return (
    <div style={{
      position: 'fixed',
      inset: 0,
      zIndex: 200,
      background: 'var(--bg)',
      display: 'flex',
      flexDirection: 'column',
    }}>
      {/* Top bar */}
      <div style={{
        height: 56,
        flexShrink: 0,
        borderBottom: '1px solid var(--border)',
        display: 'flex',
        alignItems: 'center',
        gap: 20,
        padding: '0 20px',
        background: 'rgba(11,11,11,0.92)',
        backdropFilter: 'blur(10px)',
        WebkitBackdropFilter: 'blur(10px)',
      }}>
        <button
          onClick={handleReset}
          style={{
            display: 'flex', alignItems: 'center', gap: 7,
            fontSize: '0.75rem', letterSpacing: '0.1em', textTransform: 'uppercase',
            color: 'var(--muted)',
            transition: 'color 0.15s',
          }}
          onMouseEnter={e => (e.currentTarget.style.color = 'var(--text)')}
          onMouseLeave={e => (e.currentTarget.style.color = 'var(--muted)')}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M19 12H5M12 5l-7 7 7 7"/>
          </svg>
          Back
        </button>

        <div style={{ flex: 1, minWidth: 0 }}>
          <span style={{ fontSize: '0.85rem', fontWeight: 600, marginRight: 12 }}>
            {data!.gpx.name}
          </span>
          <span style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>
            {data!.stats.totalDistanceKm} km
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{
            display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
            background: 'var(--accent-dim)',
            border: '1px solid rgba(200,180,144,0.25)',
            color: 'var(--accent)',
            fontSize: '0.7rem',
            fontWeight: 600,
            letterSpacing: '0.08em',
            padding: '3px 10px',
            borderRadius: 20,
          }}>
            {data!.hotspots.length} photo spot{data!.hotspots.length !== 1 ? 's' : ''}
          </span>
        </div>
      </div>

      {/* Map + panel */}
      <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
        <div style={{ flex: 1, position: 'relative', minWidth: 0 }}>
          {data && (
            <RouteMap
              samples={data.samples}
              hotspots={data.hotspots}
              selectedId={selectedId}
              onSelect={setSelectedId}
            />
          )}
          {data!.hotspots.length === 0 && (
            <div style={{
              position: 'absolute',
              bottom: 24, left: '50%', transform: 'translateX(-50%)',
              background: 'rgba(11,11,11,0.85)',
              border: '1px solid var(--border)',
              borderRadius: 'var(--radius)',
              padding: '12px 20px',
              fontSize: '0.8rem',
              color: 'var(--muted)',
              backdropFilter: 'blur(8px)',
              whiteSpace: 'nowrap',
            }}>
              No public photos found along this route.
            </div>
          )}
        </div>

        <div style={{
          width: 340,
          flexShrink: 0,
          borderLeft: '1px solid var(--border)',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
        }}>
          <PhotoPanel
            hotspot={selectedHotspot}
            onClose={() => setSelectedId(null)}
          />
        </div>
      </div>
    </div>
  )
}
