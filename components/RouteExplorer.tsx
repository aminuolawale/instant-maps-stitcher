'use client'

import { useState, useCallback } from 'react'
import dynamic from 'next/dynamic'
import { parseGpx, type GpxData } from '@/lib/gpx'
import { sampleRoute, type SampledPoint, type RouteStats } from '@/lib/sampler'
import { findHotspots, type PhotoHotspot } from '@/lib/photos'
import { findKomSegments, type KomSegment } from '@/lib/strava'
import UploadZone from './UploadZone'
import PhotoPanel from './PhotoPanel'
import KomPanel from './KomPanel'

const RouteMap = dynamic(() => import('./RouteMap'), { ssr: false })

type Phase = 'idle' | 'loading' | 'exploring'
type PanelTab = 'photos' | 'kom'

interface ExploreData {
  gpx: GpxData
  samples: SampledPoint[]
  hotspots: PhotoHotspot[]
  komSegments: KomSegment[]
  stats: RouteStats
}

interface LoadProgress {
  photoDone: number
  photoTotal: number
  komDone: number
  komTotal: number
}

export default function RouteExplorer() {
  const [phase, setPhase] = useState<Phase>('idle')
  const [data, setData] = useState<ExploreData | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [selectedKomId, setSelectedKomId] = useState<number | null>(null)
  const [panelTab, setPanelTab] = useState<PanelTab>('photos')
  const [loadProgress, setLoadProgress] = useState<LoadProgress>({
    photoDone: 0, photoTotal: 28, komDone: 0, komTotal: 0,
  })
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
    setLoadProgress({ photoDone: 0, photoTotal: 28, komDone: 0, komTotal: 0 })
    setPhase('loading')

    try {
      const [hotspots, komSegments] = await Promise.all([
        findHotspots(gpx.points, (done, total) =>
          setLoadProgress(p => ({ ...p, photoDone: done, photoTotal: total })),
        ),
        findKomSegments(gpx.points, (done, total) =>
          setLoadProgress(p => ({ ...p, komDone: done, komTotal: total })),
        ),
      ])
      setData({ gpx, samples, hotspots, komSegments, stats })
      setPhase('exploring')
    } catch {
      setError('Failed to fetch data. Please try again.')
      setPhase('idle')
    }
  }, [])

  const handleReset = useCallback(() => {
    setPhase('idle')
    setData(null)
    setSelectedId(null)
    setSelectedKomId(null)
    setPanelTab('photos')
    setError(null)
  }, [])

  const handlePhotoSelect = useCallback((id: string | null) => {
    setSelectedId(id)
    if (id !== null) {
      setSelectedKomId(null)
      setPanelTab('photos')
    }
  }, [])

  const handleKomSelect = useCallback((id: number | null) => {
    setSelectedKomId(id)
    if (id !== null) {
      setSelectedId(null)
      setPanelTab('kom')
    }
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
    const photoPct = loadProgress.photoTotal > 0
      ? Math.round((loadProgress.photoDone / loadProgress.photoTotal) * 100)
      : 0
    const komPct = loadProgress.komTotal > 0
      ? Math.round((loadProgress.komDone / loadProgress.komTotal) * 100)
      : null

    return (
      <div style={{
        background: 'var(--surface)',
        border: '1px solid var(--border)',
        borderRadius: 'var(--radius)',
        padding: '40px 32px',
        display: 'flex',
        flexDirection: 'column',
        gap: 24,
      }}>
        {/* Photos progress */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <p className="label" style={{ marginBottom: 0 }}>Searching for photos</p>
          <div style={{ height: 2, background: 'var(--border)', borderRadius: 1, overflow: 'hidden' }}>
            <div style={{
              height: '100%', width: `${photoPct}%`,
              background: 'var(--text)', borderRadius: 1,
              transition: 'width 0.2s ease-out',
            }} />
          </div>
          <p style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>
            {loadProgress.photoDone} / {loadProgress.photoTotal} locations
          </p>
        </div>

        {/* KOM progress */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <p className="label" style={{ marginBottom: 0, color: '#fc4c02' }}>
            Finding KOM segments
          </p>
          <div style={{ height: 2, background: 'var(--border)', borderRadius: 1, overflow: 'hidden' }}>
            <div style={{
              height: '100%',
              width: komPct !== null ? `${komPct}%` : '0%',
              background: '#fc4c02', borderRadius: 1,
              transition: 'width 0.2s ease-out',
              animation: komPct === null ? 'pulse-bar 1.4s ease-in-out infinite' : undefined,
            }} />
          </div>
          <p style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>
            {komPct !== null
              ? `${loadProgress.komDone} / ${loadProgress.komTotal} segments`
              : 'Querying Strava…'}
          </p>
        </div>
      </div>
    )
  }

  // ── Exploring ────────────────────────────────────────────────────────────
  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 200,
      background: 'var(--bg)',
      display: 'flex', flexDirection: 'column',
    }}>
      {/* Top bar */}
      <div style={{
        height: 56, flexShrink: 0,
        borderBottom: '1px solid var(--border)',
        display: 'flex', alignItems: 'center', gap: 20,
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
            color: 'var(--muted)', transition: 'color 0.15s',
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
            fontSize: '0.7rem', fontWeight: 600, letterSpacing: '0.08em',
            padding: '3px 10px', borderRadius: 20,
          }}>
            {data!.hotspots.length} photo spot{data!.hotspots.length !== 1 ? 's' : ''}
          </span>
          {data!.komSegments.length > 0 && (
            <span style={{
              display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
              background: 'rgba(252,76,2,0.12)',
              border: '1px solid rgba(252,76,2,0.3)',
              color: '#fc4c02',
              fontSize: '0.7rem', fontWeight: 600, letterSpacing: '0.08em',
              padding: '3px 10px', borderRadius: 20,
            }}>
              {data!.komSegments.length} KOM segment{data!.komSegments.length !== 1 ? 's' : ''}
            </span>
          )}
        </div>
      </div>

      {/* Map + panel */}
      <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
        <div style={{ flex: 1, position: 'relative', minWidth: 0 }}>
          {data && (
            <RouteMap
              samples={data.samples}
              hotspots={data.hotspots}
              komSegments={data.komSegments}
              selectedId={selectedId}
              selectedKomId={selectedKomId}
              onSelect={handlePhotoSelect}
              onKomSelect={handleKomSelect}
            />
          )}
          {data!.hotspots.length === 0 && data!.komSegments.length === 0 && (
            <div style={{
              position: 'absolute', bottom: 24, left: '50%', transform: 'translateX(-50%)',
              background: 'rgba(11,11,11,0.85)', border: '1px solid var(--border)',
              borderRadius: 'var(--radius)', padding: '12px 20px',
              fontSize: '0.8rem', color: 'var(--muted)',
              backdropFilter: 'blur(8px)', whiteSpace: 'nowrap',
            }}>
              No public photos or KOM segments found along this route.
            </div>
          )}
        </div>

        {/* Right panel */}
        <div style={{
          width: 340, flexShrink: 0,
          borderLeft: '1px solid var(--border)',
          overflow: 'hidden', display: 'flex', flexDirection: 'column',
        }}>
          {/* Tab bar */}
          <div style={{
            display: 'flex', flexShrink: 0,
            borderBottom: '1px solid var(--border)',
          }}>
            <button
              onClick={() => setPanelTab('photos')}
              className="panel-tab"
              style={{
                borderBottom: panelTab === 'photos'
                  ? '2px solid var(--accent)'
                  : '2px solid transparent',
                color: panelTab === 'photos' ? 'var(--text)' : 'var(--muted)',
              }}
            >
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/>
                <circle cx="12" cy="13" r="4"/>
              </svg>
              Photos
            </button>
            <button
              onClick={() => setPanelTab('kom')}
              className="panel-tab"
              style={{
                borderBottom: panelTab === 'kom'
                  ? '2px solid #fc4c02'
                  : '2px solid transparent',
                color: panelTab === 'kom' ? 'var(--text)' : 'var(--muted)',
              }}
            >
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/>
                <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/>
                <path d="M4 22h16"/>
                <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/>
                <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/>
                <path d="M18 2H6v7a6 6 0 0 0 12 0V2z"/>
              </svg>
              KOM Segments
              {data!.komSegments.length > 0 && (
                <span style={{
                  background: 'rgba(252,76,2,0.18)',
                  color: '#fc4c02',
                  fontSize: '0.6rem', fontWeight: 700,
                  padding: '1px 6px', borderRadius: 10,
                  marginLeft: 4,
                }}>
                  {data!.komSegments.length}
                </span>
              )}
            </button>
          </div>

          {panelTab === 'photos' ? (
            <PhotoPanel
              hotspot={selectedHotspot}
              onClose={() => setSelectedId(null)}
            />
          ) : (
            <KomPanel
              segments={data!.komSegments}
              selectedId={selectedKomId}
              onSelect={handleKomSelect}
            />
          )}
        </div>
      </div>
    </div>
  )
}
