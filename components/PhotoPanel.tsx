import type { PhotoHotspot } from '@/lib/photos'

interface Props {
  hotspot: PhotoHotspot | null
  onClose: () => void
}

export default function PhotoPanel({ hotspot, onClose }: Props) {
  if (!hotspot) {
    return (
      <div className="photo-panel">
        <div className="panel-empty">
          <div className="panel-empty-icon">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/>
              <circle cx="12" cy="13" r="4"/>
            </svg>
          </div>
          <p>Select a marker on the map to see photos from that location.</p>
        </div>
      </div>
    )
  }

  const clean = (title: string) =>
    title.replace(/^File:/, '').replace(/\.[^.]+$/, '').replace(/_/g, ' ')

  return (
    <div className="photo-panel">
      <div className="panel-header">
        <div>
          <p className="label" style={{ marginBottom: 2 }}>
            {hotspot.photos.length} photo{hotspot.photos.length !== 1 ? 's' : ''} nearby
          </p>
        </div>
        <button
          onClick={onClose}
          aria-label="Close"
          style={{
            width: 28, height: 28,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            border: '1px solid var(--border)',
            borderRadius: '50%',
            color: 'var(--muted)',
            fontSize: '0.75rem',
            flexShrink: 0,
            transition: 'color 0.15s, border-color 0.15s',
          }}
          onMouseEnter={e => {
            e.currentTarget.style.color = 'var(--text)'
            e.currentTarget.style.borderColor = 'rgba(255,255,255,0.2)'
          }}
          onMouseLeave={e => {
            e.currentTarget.style.color = 'var(--muted)'
            e.currentTarget.style.borderColor = 'var(--border)'
          }}
        >
          ✕
        </button>
      </div>

      <div className="photo-grid">
        {hotspot.photos.map(photo => (
          <a
            key={photo.title}
            href={photo.pageUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="photo-item"
            title={clean(photo.title)}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={photo.thumbUrl}
              alt={clean(photo.title)}
              loading="lazy"
            />
            <div className="photo-caption">{clean(photo.title)}</div>
          </a>
        ))}
      </div>
    </div>
  )
}
