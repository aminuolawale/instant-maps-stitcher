export default function Footer() {
  return (
    <footer style={{
      borderTop: '1px solid var(--border)',
      padding: '28px 32px',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 16,
      flexWrap: 'wrap',
    }}>
      <span style={{ fontSize: '0.75rem', color: 'var(--muted)', letterSpacing: '0.06em' }}>
        Route.Preview
      </span>
      <span style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>
        Imagery © Google Street View
      </span>
    </footer>
  )
}
