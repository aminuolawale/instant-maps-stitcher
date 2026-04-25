export interface TrackPoint {
  lat: number
  lon: number
}

export interface GpxData {
  name: string
  points: TrackPoint[]
}

export function parseGpx(text: string): GpxData {
  const parser = new DOMParser()
  const doc = parser.parseFromString(text, 'application/xml')

  const nameEl = doc.querySelector('name')
  const name = nameEl?.textContent?.trim() ?? 'Unnamed Route'

  const trkpts = doc.querySelectorAll('trkpt')
  const points: TrackPoint[] = []

  trkpts.forEach(pt => {
    const lat = parseFloat(pt.getAttribute('lat') ?? '')
    const lon = parseFloat(pt.getAttribute('lon') ?? '')
    if (!isNaN(lat) && !isNaN(lon)) {
      points.push({ lat, lon })
    }
  })

  return { name, points }
}
