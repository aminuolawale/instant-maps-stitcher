import type { TrackPoint } from './gpx'
import { sampleRoute } from './sampler'

const API = 'https://commons.wikimedia.org/w/api.php'
const IMG_EXT = /\.(jpe?g|png|webp)$/i

export interface WikiPhoto {
  title: string
  imageUrl: string
  thumbUrl: string
  pageUrl: string
  lat: number
  lon: number
}

export interface PhotoHotspot {
  id: string
  lat: number
  lon: number
  routeIndex: number
  photos: WikiPhoto[]
}

interface GeoResult {
  pageid: number
  title: string
  lat: number
  lon: number
  dist: number
}

async function searchNear(lat: number, lon: number, radius = 900): Promise<GeoResult[]> {
  const url = new URL(API)
  url.searchParams.set('action', 'query')
  url.searchParams.set('list', 'geosearch')
  url.searchParams.set('gscoord', `${lat}|${lon}`)
  url.searchParams.set('gsradius', String(radius))
  url.searchParams.set('gslimit', '10')
  url.searchParams.set('gsnamespace', '6')
  url.searchParams.set('format', 'json')
  url.searchParams.set('origin', '*')
  try {
    const res = await fetch(url.toString())
    if (!res.ok) return []
    const data = await res.json()
    return (data.query?.geosearch ?? []).filter((r: GeoResult) => IMG_EXT.test(r.title))
  } catch {
    return []
  }
}

async function fetchImageInfo(geoResults: GeoResult[]): Promise<WikiPhoto[]> {
  if (geoResults.length === 0) return []
  const titleIndex = new Map(geoResults.map(r => [r.title, r]))
  const url = new URL(API)
  url.searchParams.set('action', 'query')
  url.searchParams.set('titles', geoResults.map(r => r.title).join('|'))
  url.searchParams.set('prop', 'imageinfo')
  url.searchParams.set('iiprop', 'url')
  url.searchParams.set('iiurlwidth', '800')
  url.searchParams.set('format', 'json')
  url.searchParams.set('origin', '*')
  try {
    const res = await fetch(url.toString())
    if (!res.ok) return []
    const data = await res.json()
    const photos: WikiPhoto[] = []
    for (const page of Object.values(data.query?.pages ?? {}) as any[]) {
      const info = page.imageinfo?.[0]
      if (!info?.url) continue
      const geo = titleIndex.get(page.title)
      photos.push({
        title: page.title,
        imageUrl: info.url,
        thumbUrl: info.thumburl ?? info.url,
        pageUrl: `https://commons.wikimedia.org/wiki/${encodeURIComponent(page.title)}`,
        lat: geo?.lat ?? 0,
        lon: geo?.lon ?? 0,
      })
    }
    return photos
  } catch {
    return []
  }
}

async function mapConcurrent<T, R>(
  items: T[],
  limit: number,
  fn: (item: T, i: number) => Promise<R>
): Promise<R[]> {
  const results = new Array<R>(items.length)
  let idx = 0
  async function work() {
    while (idx < items.length) {
      const i = idx++
      results[i] = await fn(items[i], i)
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, work))
  return results
}

export async function findHotspots(
  points: TrackPoint[],
  onProgress?: (done: number, total: number) => void
): Promise<PhotoHotspot[]> {
  const { samples } = sampleRoute(points, 28, 1000)
  const total = samples.length

  let searchDone = 0

  // Phase 1 — parallel geosearch (concurrency 6)
  const geoPerSample = await mapConcurrent(samples, 6, async (pt) => {
    const results = await searchNear(pt.lat, pt.lon)
    onProgress?.(++searchDone, total)
    return results
  })

  // Deduplicate across samples, track which sample each title belongs to
  const seen = new Set<string>()
  const buckets = new Map<number, GeoResult[]>()

  geoPerSample.forEach((results, sampleIdx) => {
    const fresh = results.filter(r => !seen.has(r.title))
    if (fresh.length === 0) return
    fresh.forEach(r => seen.add(r.title))
    buckets.set(sampleIdx, fresh)
  })

  // Phase 2 — batch imageinfo in chunks of 50
  const allGeo = [...buckets.values()].flat()
  const CHUNK = 50
  const allPhotos: WikiPhoto[] = []
  for (let i = 0; i < allGeo.length; i += CHUNK) {
    const chunk = allGeo.slice(i, i + CHUNK)
    const photos = await fetchImageInfo(chunk)
    allPhotos.push(...photos)
  }

  // Map photos back to their sample bucket
  const titleToSample = new Map<string, number>()
  buckets.forEach((results, sampleIdx) => {
    results.forEach(r => titleToSample.set(r.title, sampleIdx))
  })

  const hotspotPhotos = new Map<number, WikiPhoto[]>()
  allPhotos.forEach(p => {
    const idx = titleToSample.get(p.title)
    if (idx === undefined) return
    if (!hotspotPhotos.has(idx)) hotspotPhotos.set(idx, [])
    hotspotPhotos.get(idx)!.push(p)
  })

  const hotspots: PhotoHotspot[] = []
  hotspotPhotos.forEach((photos, sampleIdx) => {
    const pt = samples[sampleIdx]
    hotspots.push({
      id: `hs-${sampleIdx}`,
      lat: pt.lat,
      lon: pt.lon,
      routeIndex: sampleIdx,
      photos,
    })
  })

  return hotspots.sort((a, b) => a.routeIndex - b.routeIndex)
}
