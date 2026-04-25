import type { TrackPoint } from './gpx'
import { haversineMeters, bearing, smoothBearings } from './geo'

export interface SampledPoint {
  lat: number
  lon: number
  heading: number
  distanceFromStart: number
}

export interface RouteStats {
  totalDistanceKm: number
  frameCount: number
  stepMeters: number
}

export function sampleRoute(
  points: TrackPoint[],
  maxFrames = 60,
  minStepMeters = 50
): { samples: SampledPoint[]; stats: RouteStats } {
  if (points.length < 2) {
    return { samples: [], stats: { totalDistanceKm: 0, frameCount: 0, stepMeters: 0 } }
  }

  let totalDistance = 0
  const cumulativeDist: number[] = [0]
  for (let i = 1; i < points.length; i++) {
    totalDistance += haversineMeters(points[i - 1], points[i])
    cumulativeDist.push(totalDistance)
  }

  const stepMeters = Math.max(minStepMeters, totalDistance / maxFrames)

  const rawSamples: { lat: number; lon: number; distanceFromStart: number }[] = []
  let nextTarget = 0

  for (let i = 0; i < points.length; i++) {
    if (cumulativeDist[i] >= nextTarget) {
      rawSamples.push({ ...points[i], distanceFromStart: cumulativeDist[i] })
      nextTarget += stepMeters
    }
  }

  const last = points[points.length - 1]
  const lastSample = rawSamples[rawSamples.length - 1]
  if (!lastSample || lastSample.lat !== last.lat || lastSample.lon !== last.lon) {
    rawSamples.push({ ...last, distanceFromStart: totalDistance })
  }

  const rawBearings = rawSamples.map((pt, i) => {
    if (i < rawSamples.length - 1) return bearing(pt, rawSamples[i + 1])
    return i > 0 ? bearing(rawSamples[i - 1], pt) : 0
  })

  const smoothed = smoothBearings(rawBearings)

  const samples: SampledPoint[] = rawSamples.map((pt, i) => ({
    ...pt,
    heading: Math.round(smoothed[i]),
  }))

  return {
    samples,
    stats: {
      totalDistanceKm: Math.round((totalDistance / 1000) * 10) / 10,
      frameCount: samples.length,
      stepMeters: Math.round(stepMeters),
    },
  }
}
