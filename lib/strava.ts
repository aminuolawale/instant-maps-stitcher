import type { TrackPoint } from '@/lib/gpx'

export interface KomEntry {
  athleteName: string
  athleteId: number
  athleteProfile: string
  elapsedTime: number    // seconds
  avgSpeedKph: number    // km/h, computed from segment distance / elapsed_time
  startDate: string      // ISO 8601 local date string
  activityId: number
}

export interface KomSegment {
  id: number
  name: string
  distance: number       // metres
  avgGrade: number       // percent
  startLat: number
  startLon: number
  endLat: number
  endLon: number
  polyline: [number, number][]  // [lon, lat] pairs, MapLibre order
  kom: KomEntry | null
}

// Google/Strava encoded polyline decoder → [lon, lat] for MapLibre
function decodePolyline(encoded: string): [number, number][] {
  const coords: [number, number][] = []
  let index = 0, lat = 0, lng = 0
  while (index < encoded.length) {
    let b, shift = 0, result = 0
    do {
      b = encoded.charCodeAt(index++) - 63
      result |= (b & 0x1f) << shift
      shift += 5
    } while (b >= 0x20)
    lat += result & 1 ? ~(result >> 1) : (result >> 1)

    shift = 0; result = 0
    do {
      b = encoded.charCodeAt(index++) - 63
      result |= (b & 0x1f) << shift
      shift += 5
    } while (b >= 0x20)
    lng += result & 1 ? ~(result >> 1) : (result >> 1)

    coords.push([lng / 1e5, lat / 1e5])
  }
  return coords
}

function getBounds(points: TrackPoint[]) {
  let minLat = Infinity, maxLat = -Infinity, minLon = Infinity, maxLon = -Infinity
  for (const p of points) {
    if (p.lat < minLat) minLat = p.lat
    if (p.lat > maxLat) maxLat = p.lat
    if (p.lon < minLon) minLon = p.lon
    if (p.lon > maxLon) maxLon = p.lon
  }
  return { minLat, maxLat, minLon, maxLon }
}

// Rough filter: is any segment endpoint within ~400 m of any route point?
function isNearRoute(
  segLat: number, segLon: number,
  points: TrackPoint[],
  thresholdM = 400,
): boolean {
  const latRad = segLat * (Math.PI / 180)
  for (const p of points) {
    const dLat = (p.lat - segLat) * (Math.PI / 180)
    const dLon = (p.lon - segLon) * (Math.PI / 180)
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(latRad) * Math.cos(p.lat * (Math.PI / 180)) * Math.sin(dLon / 2) ** 2
    const d = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 6_371_000
    if (d < thresholdM) return true
  }
  return false
}

async function stravaProxy(params: Record<string, string>) {
  const url = new URL('/api/strava', location.origin)
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v)
  const res = await fetch(url.toString())
  if (!res.ok) throw new Error(`Strava proxy ${res.status}`)
  return res.json()
}

export async function findKomSegments(
  points: TrackPoint[],
  onProgress?: (done: number, total: number) => void,
): Promise<KomSegment[]> {
  if (points.length < 2) return []

  try {
    const { minLat, maxLat, minLon, maxLon } = getBounds(points)
    const exploreData = await stravaProxy({
      action: 'explore',
      bounds: `${minLat},${minLon},${maxLat},${maxLon}`,
    })

    const raw: any[] = exploreData.segments ?? []
    // Keep only segments whose start or end is reasonably close to the route
    const nearby = raw.filter(
      s =>
        isNearRoute(s.start_latlng[0], s.start_latlng[1], points) ||
        isNearRoute(s.end_latlng[0], s.end_latlng[1], points),
    )

    if (nearby.length === 0) return []

    let done = 0
    onProgress?.(0, nearby.length)

    const segments = await Promise.all(
      nearby.map(async (seg): Promise<KomSegment> => {
        let kom: KomEntry | null = null
        try {
          const lb = await stravaProxy({ action: 'leaderboard', segmentId: String(seg.id) })
          const entry = lb.entries?.[0]
          if (entry?.elapsed_time) {
            kom = {
              athleteName: entry.athlete_name ?? 'Unknown',
              athleteId: entry.athlete_id ?? 0,
              athleteProfile: entry.athlete_profile ?? '',
              elapsedTime: entry.elapsed_time,
              avgSpeedKph:
                Math.round((seg.distance / entry.elapsed_time) * 3.6 * 10) / 10,
              startDate: entry.start_date_local ?? entry.start_date ?? '',
              activityId: entry.activity_id ?? 0,
            }
          }
        } catch {
          // leaderboard unavailable — still show the segment
        }
        onProgress?.(++done, nearby.length)
        return {
          id: seg.id,
          name: seg.name,
          distance: seg.distance,
          avgGrade: seg.avg_grade,
          startLat: seg.start_latlng[0],
          startLon: seg.start_latlng[1],
          endLat: seg.end_latlng[0],
          endLon: seg.end_latlng[1],
          polyline: seg.points ? decodePolyline(seg.points) : [],
          kom,
        }
      }),
    )

    return segments
  } catch {
    return []
  }
}

export function formatElapsed(seconds: number): string {
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = seconds % 60
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  return `${m}:${String(s).padStart(2, '0')}`
}

export function formatDate(iso: string): string {
  if (!iso) return ''
  return new Date(iso).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}
