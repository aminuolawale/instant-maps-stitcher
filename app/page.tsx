import Stitcher from '@/components/Stitcher'

export default function Home() {
  return (
    <main>
      {/* Hero */}
      <section style={{
        minHeight: '100svh',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'flex-end',
        padding: '0 32px 80px',
        borderBottom: '1px solid var(--border)',
      }}>
        <div style={{ maxWidth: 1160, margin: '0 auto', width: '100%' }}>
          <p className="label">Route Preview</p>
          <h1 style={{
            fontSize: 'clamp(2.8rem, 7vw, 6.5rem)',
            fontWeight: 700,
            lineHeight: 1.05,
            letterSpacing: '-0.02em',
            marginBottom: 28,
            maxWidth: '14ch',
          }}>
            See your route before you ride.
          </h1>
          <p style={{
            fontSize: 'clamp(1rem, 2vw, 1.2rem)',
            color: 'var(--muted)',
            maxWidth: '48ch',
            lineHeight: 1.7,
          }}>
            Upload a GPX track. We sample points along the route, fetch Street View
            imagery at each one, and stitch it into a video you can watch before you go.
          </p>
        </div>
      </section>

      {/* Tool */}
      <section style={{
        padding: '100px 32px',
        borderBottom: '1px solid var(--border)',
      }}>
        <div style={{ maxWidth: 1160, margin: '0 auto' }}>
          <div className="tool-grid">
            <div className="tool-sidebar">
              <p className="label">01 — Generate</p>
              <h2 style={{
                fontSize: 'clamp(1.6rem, 3vw, 2.4rem)',
                fontWeight: 700,
                lineHeight: 1.15,
                letterSpacing: '-0.015em',
                marginBottom: 16,
              }}>
                Drop your file.
              </h2>
              <p style={{ fontSize: '0.9rem', color: 'var(--muted)', lineHeight: 1.75 }}>
                Supports any GPX track exported from Strava, Komoot, Garmin, or any
                mapping app. We sample up to 60 points across the route.
              </p>
            </div>
            <Stitcher />
          </div>
        </div>
      </section>

      {/* How it works */}
      <section style={{ padding: '100px 32px' }}>
        <div style={{ maxWidth: 1160, margin: '0 auto' }}>
          <p className="label">02 — How it works</p>
          <h2 style={{
            fontSize: 'clamp(1.6rem, 3vw, 2.4rem)',
            fontWeight: 700,
            lineHeight: 1.15,
            letterSpacing: '-0.015em',
            marginBottom: 64,
            maxWidth: '18ch',
          }}>
            Three steps, one video.
          </h2>

          <div className="steps-grid">
            {[
              {
                n: '01',
                title: 'Parse',
                body: 'We extract every track point from your GPX file and compute the total route distance.',
              },
              {
                n: '02',
                title: 'Sample',
                body: 'Points are sampled at even intervals — up to 60 frames — with headings calculated from the direction of travel.',
              },
              {
                n: '03',
                title: 'Stitch',
                body: 'Street View images are fetched for each point and encoded into a loopable .webm video with crossfade transitions.',
              },
            ].map(step => (
              <div key={step.n} style={{
                background: 'var(--surface)',
                padding: '36px 32px',
              }}>
                <p style={{
                  fontSize: '0.65rem',
                  fontWeight: 600,
                  letterSpacing: '0.18em',
                  textTransform: 'uppercase',
                  color: 'var(--accent)',
                  marginBottom: 20,
                }}>
                  {step.n}
                </p>
                <h3 style={{
                  fontSize: '1.25rem',
                  fontWeight: 700,
                  letterSpacing: '-0.01em',
                  marginBottom: 12,
                }}>
                  {step.title}
                </h3>
                <p style={{ fontSize: '0.875rem', color: 'var(--muted)', lineHeight: 1.75 }}>
                  {step.body}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </main>
  )
}
