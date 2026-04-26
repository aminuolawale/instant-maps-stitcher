import type { KomSegment } from '@/lib/strava'
import { formatElapsed, formatDate } from '@/lib/strava'

const STRAVA_ORANGE = '#fc4c02'

interface Props {
  segments: KomSegment[]
  selectedId: number | null
  onSelect: (id: number | null) => void
}

function TrophyIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/>
      <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/>
      <path d="M4 22h16"/>
      <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/>
      <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/>
      <path d="M18 2H6v7a6 6 0 0 0 12 0V2z"/>
    </svg>
  )
}

function StravaIcon() {
  return (
    <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor">
      <path d="M15.387 17.944l-2.089-4.116h-3.065L15.387 24l5.15-10.172h-3.066m-7.008-5.599l2.836 5.598h4.172L10.463 0l-7 13.828h4.169"/>
    </svg>
  )
}

export default function KomPanel({ segments, selectedId, onSelect }: Props) {
  if (segments.length === 0) {
    return (
      <div className="photo-panel">
        <div className="panel-empty">
          <div className="panel-empty-icon">
            <TrophyIcon />
          </div>
          <p>
            No KOM segments found along this route, or Strava credentials are not configured.
          </p>
        </div>
      </div>
    )
  }

  const selected = segments.find(s => s.id === selectedId) ?? null

  return (
    <div className="photo-panel">
      <div className="panel-header" style={{ paddingBottom: 12 }}>
        <p className="label" style={{ marginBottom: 0 }}>
          {segments.length} KOM segment{segments.length !== 1 ? 's' : ''}
        </p>
      </div>

      <div style={{ flex: 1, overflowY: 'auto' }} className="kom-scroll">
        {segments.map(seg => {
          const isSelected = seg.id === selectedId
          return (
            <div key={seg.id}>
              <button
                onClick={() => onSelect(isSelected ? null : seg.id)}
                className="kom-segment-row"
                style={{
                  background: isSelected ? 'rgba(252,76,2,0.08)' : 'transparent',
                  borderLeft: isSelected
                    ? `3px solid ${STRAVA_ORANGE}`
                    : '3px solid transparent',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                  <span style={{ color: STRAVA_ORANGE, flexShrink: 0 }}>
                    <TrophyIcon />
                  </span>
                  <span className="kom-segment-name">{seg.name}</span>
                </div>
                <div style={{ display: 'flex', gap: 10, marginTop: 5, paddingLeft: 21 }}>
                  <span className="kom-stat-chip">
                    {(seg.distance / 1000).toFixed(1)} km
                  </span>
                  <span className="kom-stat-chip">
                    {seg.avgGrade > 0 ? '+' : ''}{seg.avgGrade.toFixed(1)}%
                  </span>
                  {seg.kom && (
                    <span className="kom-stat-chip" style={{ color: STRAVA_ORANGE }}>
                      KOM {formatElapsed(seg.kom.elapsedTime)}
                    </span>
                  )}
                </div>
              </button>

              {isSelected && seg.kom && (
                <div className="kom-detail">
                  {/* Athlete profile */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
                    {seg.kom.athleteProfile ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={seg.kom.athleteProfile}
                        alt={seg.kom.athleteName}
                        className="kom-avatar"
                      />
                    ) : (
                      <div className="kom-avatar kom-avatar-placeholder" />
                    )}
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 600, fontSize: '0.88rem', marginBottom: 2 }}>
                        {seg.kom.athleteName}
                      </div>
                      <a
                        href={`https://www.strava.com/athletes/${seg.kom.athleteId}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="kom-link"
                      >
                        <StravaIcon />
                        View profile
                      </a>
                    </div>
                  </div>

                  {/* KOM stats */}
                  <div className="kom-stats-grid">
                    <div className="kom-stat-block">
                      <div className="kom-stat-value">{seg.kom.avgSpeedKph} km/h</div>
                      <div className="kom-stat-label">avg speed</div>
                    </div>
                    <div className="kom-stat-block">
                      <div className="kom-stat-value">{formatElapsed(seg.kom.elapsedTime)}</div>
                      <div className="kom-stat-label">duration</div>
                    </div>
                    <div className="kom-stat-block">
                      <div className="kom-stat-value">{formatDate(seg.kom.startDate)}</div>
                      <div className="kom-stat-label">date set</div>
                    </div>
                  </div>

                  {/* Segment link */}
                  <a
                    href={`https://www.strava.com/segments/${seg.id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="kom-segment-link"
                  >
                    <StravaIcon />
                    View segment on Strava
                  </a>
                </div>
              )}

              {isSelected && !seg.kom && (
                <div className="kom-detail" style={{ color: 'var(--muted)', fontSize: '0.8rem' }}>
                  KOM data unavailable for this segment.
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
