import { NextRequest, NextResponse } from 'next/server'

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl
  const lat = searchParams.get('lat')
  const lon = searchParams.get('lon')
  const heading = searchParams.get('heading') ?? '0'
  const size = searchParams.get('size') ?? '640x360'

  if (!lat || !lon) {
    return NextResponse.json({ error: 'lat and lon are required' }, { status: 400 })
  }

  const key = process.env.GOOGLE_STREETVIEW_API_KEY
  if (!key) {
    return NextResponse.json({ error: 'API key not configured' }, { status: 500 })
  }

  const url = new URL('https://maps.googleapis.com/maps/api/streetview')
  url.searchParams.set('size', size)
  url.searchParams.set('location', `${lat},${lon}`)
  url.searchParams.set('heading', heading)
  url.searchParams.set('pitch', '0')
  url.searchParams.set('fov', '90')
  url.searchParams.set('key', key)

  const res = await fetch(url.toString())

  if (!res.ok) {
    return NextResponse.json({ error: 'Street View API error' }, { status: res.status })
  }

  const buffer = await res.arrayBuffer()
  return new NextResponse(buffer, {
    headers: {
      'Content-Type': res.headers.get('Content-Type') ?? 'image/jpeg',
      'Cache-Control': 'public, max-age=86400',
    },
  })
}
