interface Props {
  phase: 'fetching' | 'encoding'
  fetchDone: number
  fetchTotal: number
  encodeDone: number
  encodeTotal: number
}

export default function ProgressView({
  phase,
  fetchDone,
  fetchTotal,
  encodeDone,
  encodeTotal,
}: Props) {
  const fetchPct = fetchTotal > 0 ? Math.round((fetchDone / fetchTotal) * 100) : 0
  const encodePct = encodeTotal > 0 ? Math.round((encodeDone / encodeTotal) * 100) : 0

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 32 }}>
      <ProgressRow
        label="Fetching imagery"
        detail={`${fetchDone} / ${fetchTotal} frames`}
        pct={fetchPct}
        done={phase === 'encoding' || fetchDone === fetchTotal}
        active={phase === 'fetching'}
      />
      <ProgressRow
        label="Encoding video"
        detail={encodeTotal > 0 ? `${encodePct}%` : 'waiting…'}
        pct={encodePct}
        done={encodeDone === encodeTotal && encodeTotal > 0}
        active={phase === 'encoding'}
      />
    </div>
  )
}

function ProgressRow({
  label,
  detail,
  pct,
  done,
  active,
}: {
  label: string
  detail: string
  pct: number
  done: boolean
  active: boolean
}) {
  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10 }}>
        <span style={{
          fontSize: '0.8rem',
          fontWeight: 500,
          letterSpacing: '0.08em',
          color: active ? 'var(--text)' : done ? 'var(--accent)' : 'var(--muted)',
          transition: 'color 0.3s',
        }}>
          {done && !active ? '✓ ' : ''}{label}
        </span>
        <span style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>{detail}</span>
      </div>
      <div style={{
        height: 2,
        background: 'var(--border)',
        borderRadius: 1,
        overflow: 'hidden',
      }}>
        <div style={{
          height: '100%',
          width: `${pct}%`,
          background: done ? 'var(--accent)' : 'var(--text)',
          borderRadius: 1,
          transition: 'width 0.15s ease-out',
        }} />
      </div>
    </div>
  )
}
