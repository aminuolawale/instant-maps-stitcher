const R = 6_371_000

export function haversineMeters(
  a: { lat: number; lon: number },
  b: { lat: number; lon: number }
): number {
  const φ1 = (a.lat * Math.PI) / 180
  const φ2 = (b.lat * Math.PI) / 180
  const Δφ = ((b.lat - a.lat) * Math.PI) / 180
  const Δλ = ((b.lon - a.lon) * Math.PI) / 180
  const h =
    Math.sin(Δφ / 2) ** 2 +
    Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h))
}

export function bearing(
  a: { lat: number; lon: number },
  b: { lat: number; lon: number }
): number {
  const φ1 = (a.lat * Math.PI) / 180
  const φ2 = (b.lat * Math.PI) / 180
  const Δλ = ((b.lon - a.lon) * Math.PI) / 180
  const y = Math.sin(Δλ) * Math.cos(φ2)
  const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ)
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360
}

export function smoothBearings(bearings: number[]): number[] {
  const WINDOW = 3
  return bearings.map((_, i) => {
    const start = Math.max(0, i - WINDOW)
    const end = Math.min(bearings.length - 1, i + WINDOW)
    let sx = 0
    let sy = 0
    for (let j = start; j <= end; j++) {
      const rad = (bearings[j] * Math.PI) / 180
      sx += Math.cos(rad)
      sy += Math.sin(rad)
    }
    return ((Math.atan2(sy, sx) * 180) / Math.PI + 360) % 360
  })
}
