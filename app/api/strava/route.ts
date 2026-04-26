import { NextRequest, NextResponse } from 'next/server'

// Module-level token cache — survives between requests in the same server process
let cachedToken: string | null = null
let tokenExpiry = 0

async function getAccessToken(): Promise<string> {
  if (cachedToken && Date.now() < tokenExpiry) return cachedToken

  const { STRAVA_CLIENT_ID, STRAVA_CLIENT_SECRET, STRAVA_REFRESH_TOKEN } = process.env
  if (!STRAVA_CLIENT_ID || !STRAVA_CLIENT_SECRET || !STRAVA_REFRESH_TOKEN) {
    throw new Error('Strava credentials not configured')
  }

  const res = await fetch('https://www.strava.com/oauth/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      client_id: STRAVA_CLIENT_ID,
      client_secret: STRAVA_CLIENT_SECRET,
      refresh_token: STRAVA_REFRESH_TOKEN,
      grant_type: 'refresh_token',
    }),
  })

  if (!res.ok) throw new Error(`Token refresh failed: ${res.status}`)
  const data = await res.json()
  cachedToken = data.access_token
  tokenExpiry = data.expires_at * 1000 - 60_000  // refresh 1 min before expiry
  return cachedToken!
}

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl
  const action = searchParams.get('action')

  let token: string
  try {
    token = await getAccessToken()
  } catch {
    // Return empty data when Strava isn't configured rather than an error
    if (action === 'explore') return NextResponse.json({ segments: [] })
    if (action === 'leaderboard') return NextResponse.json({ entries: [] })
    return NextResponse.json({ error: 'Strava not configured' }, { status: 503 })
  }

  const headers = {
    Authorization: `Bearer ${token}`,
  }

  if (action === 'explore') {
    const bounds = searchParams.get('bounds')
    if (!bounds) return NextResponse.json({ error: 'Missing bounds' }, { status: 400 })

    const res = await fetch(
      `https://www.strava.com/api/v3/segments/explore?bounds=${bounds}&activity_type=riding`,
      { headers }
    )
    const data = await res.json()
    return NextResponse.json(data, {
      headers: { 'Cache-Control': 'public, s-maxage=3600' },
    })
  }

  if (action === 'leaderboard') {
    const segmentId = searchParams.get('segmentId')
    if (!segmentId) return NextResponse.json({ error: 'Missing segmentId' }, { status: 400 })

    const res = await fetch(
      `https://www.strava.com/api/v3/segments/${segmentId}/leaderboard?per_page=1`,
      { headers }
    )
    const data = await res.json()
    return NextResponse.json(data, {
      headers: { 'Cache-Control': 'public, s-maxage=3600' },
    })
  }

  return NextResponse.json({ error: 'Unknown action' }, { status: 400 })
}
