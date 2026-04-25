'use client'

import { useState, useCallback } from 'react'
import { parseGpx, type GpxData } from '@/lib/gpx'
import { sampleRoute, type RouteStats } from '@/lib/sampler'
import { makeVideo } from '@/lib/videomaker'
import UploadZone from './UploadZone'
import ProgressView from './ProgressView'
import VideoResult from './VideoResult'

type Phase = 'idle' | 'ready' | 'fetching' | 'encoding' | 'done'

interface ReadyState {
  gpx: GpxData
  stats: RouteStats
}

interface DoneState {
  blob: Blob
  routeName: string
  stats: RouteStats
}

export default function Stitcher() {
  const [phase, setPhase] = useState<Phase>('idle')
  const [ready, setReady] = useState<ReadyState | null>(null)
  const [done, setDone] = useState<DoneState | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [fetchDone, setFetchDone] = useState(0)
  const [fetchTotal, setFetchTotal] = useState(0)
  const [encodeDone, setEncodeDone] = useState(0)
  const [encodeTotal, setEncodeTotal] = useState(0)

  const handleFile = useCallback((file: File) => {
    setError(null)
    const reader = new FileReader()
    reader.onload = e => {
      try {
        const text = e.target?.result as string
        const gpx = parseGpx(text)
        if (gpx.points.length < 2) {
          setError('GPX file has fewer than 2 track points.')
          return
        }
        const { stats } = sampleRoute(gpx.points, 60)
        setReady({ gpx, stats })
        setPhase('ready')
      } catch {
        setError('Could not parse GPX file. Make sure it is a valid .gpx track.')
      }
    }
    reader.readAsText(file)
  }, [])

  const handleGenerate = useCallback(async () => {
    if (!ready) return
    setError(null)

    const { gpx } = ready
    const { samples, stats } = sampleRoute(gpx.points, 60)

    setFetchTotal(samples.length)
    setFetchDone(0)
    setEncodeDone(0)
    setEncodeTotal(0)
    setPhase('fetching')

    const objectUrls: string[] = []
    try {
      for (let i = 0; i < samples.length; i++) {
        const pt = samples[i]
        const url = `/api/streetview?lat=${pt.lat}&lon=${pt.lon}&heading=${pt.heading}&size=640x360`
        const res = await fetch(url)
        if (!res.ok) throw new Error(`Street View fetch failed at frame ${i + 1}`)
        const blob = await res.blob()
        objectUrls.push(URL.createObjectURL(blob))
        setFetchDone(i + 1)
      }

      setPhase('encoding')
      const totalFrames = samples.length * Math.round(30 * 0.8)
      setEncodeTotal(totalFrames)

      const videoBlob = await makeVideo(objectUrls, samples, (done, total) => {
        setEncodeDone(done)
        setEncodeTotal(total)
      })

      setDone({ blob: videoBlob, routeName: gpx.name, stats })
      setPhase('done')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.')
      setPhase('ready')
    } finally {
      objectUrls.forEach(u => URL.revokeObjectURL(u))
    }
  }, [ready])

  const handleReset = () => {
    setPhase('idle')
    setReady(null)
    setDone(null)
    setError(null)
  }

  return (
    <div style={{ maxWidth: 720, margin: '0 auto' }}>
      {phase === 'idle' && (
        <UploadZone onFile={handleFile} />
      )}

      {phase === 'ready' && ready && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          <div style={{
            background: 'var(--surface)',
            border: '1px solid var(--border)',
            borderRadius: 'var(--radius)',
            padding: '24px 28px',
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            gap: 1,
          }}>
            <Stat label="Route" value={ready.gpx.name} />
            <Stat label="Distance" value={`${ready.stats.totalDistanceKm} km`} />
            <Stat label="Frames" value={`${ready.stats.frameCount}`} />
          </div>

          {error && (
            <p style={{ fontSize: '0.8rem', color: '#e87060', padding: '12px 16px', background: 'rgba(232,112,96,0.08)', borderRadius: 'var(--radius)' }}>
              {error}
            </p>
          )}

          <div style={{ display: 'flex', gap: 12 }}>
            <button
              onClick={handleGenerate}
              style={{
                flex: 1,
                padding: '15px 24px',
                background: 'var(--text)',
                color: 'var(--bg)',
                fontSize: '0.8rem',
                fontWeight: 700,
                letterSpacing: '0.14em',
                textTransform: 'uppercase',
                borderRadius: 'var(--radius)',
                transition: 'opacity 0.15s',
              }}
              onMouseEnter={e => (e.currentTarget.style.opacity = '0.88')}
              onMouseLeave={e => (e.currentTarget.style.opacity = '1')}
            >
              Generate Preview
            </button>
            <button
              onClick={handleReset}
              style={{
                padding: '15px 24px',
                border: '1px solid var(--border)',
                color: 'var(--muted)',
                fontSize: '0.8rem',
                letterSpacing: '0.1em',
                textTransform: 'uppercase',
                borderRadius: 'var(--radius)',
                background: 'transparent',
                transition: 'border-color 0.15s, color 0.15s',
              }}
              onMouseEnter={e => {
                e.currentTarget.style.borderColor = 'rgba(255,255,255,0.2)'
                e.currentTarget.style.color = 'var(--text)'
              }}
              onMouseLeave={e => {
                e.currentTarget.style.borderColor = 'var(--border)'
                e.currentTarget.style.color = 'var(--muted)'
              }}
            >
              Change File
            </button>
          </div>
        </div>
      )}

      {(phase === 'fetching' || phase === 'encoding') && (
        <div style={{
          background: 'var(--surface)',
          border: '1px solid var(--border)',
          borderRadius: 'var(--radius)',
          padding: '36px 32px',
        }}>
          <p style={{ fontSize: '0.7rem', letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--accent)', marginBottom: 28 }}>
            Building your preview
          </p>
          <ProgressView
            phase={phase}
            fetchDone={fetchDone}
            fetchTotal={fetchTotal}
            encodeDone={encodeDone}
            encodeTotal={encodeTotal}
          />
        </div>
      )}

      {phase === 'done' && done && (
        <VideoResult
          videoBlob={done.blob}
          routeName={done.routeName}
          distanceKm={done.stats.totalDistanceKm}
          frameCount={done.stats.frameCount}
          stepMeters={done.stats.stepMeters}
          onReset={handleReset}
        />
      )}
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ padding: '4px 0' }}>
      <p style={{ fontSize: '0.65rem', letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--muted)', marginBottom: 4 }}>
        {label}
      </p>
      <p style={{ fontSize: '0.95rem', fontWeight: 600 }}>{value}</p>
    </div>
  )
}
