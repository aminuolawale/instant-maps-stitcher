export interface VideoOptions {
  width?: number
  height?: number
  fps?: number
  secondsPerFrame?: number
  fadeDurationSeconds?: number
}

type GeoPoint = { lat: number; lon: number }

export async function makeVideo(
  objectUrls: string[],
  routePoints: GeoPoint[],
  onProgress?: (done: number, total: number) => void,
  opts: VideoOptions = {}
): Promise<Blob> {
  const {
    width = 640,
    height = 360,
    fps = 30,
    secondsPerFrame = 0.8,
    fadeDurationSeconds = 0.25,
  } = opts

  const images = await Promise.all(objectUrls.map(loadImage))

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')!

  const stream = canvas.captureStream(fps)
  const chunks: Blob[] = []

  const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
    ? 'video/webm;codecs=vp9'
    : 'video/webm'

  const recorder = new MediaRecorder(stream, {
    mimeType,
    videoBitsPerSecond: 4_000_000,
  })
  recorder.ondataavailable = e => {
    if (e.data.size > 0) chunks.push(e.data)
  }

  const framesPerImage = Math.round(fps * secondsPerFrame)
  const fadeFrames = Math.round(fps * fadeDurationSeconds)
  const totalFrames = images.length * framesPerImage

  // Pre-compute map layout once
  const MAP_W = 160
  const MAP_H = 100
  const MAP_X = width - MAP_W - 12
  const MAP_Y = height - MAP_H - 12
  const mapLayout = routePoints.length >= 2
    ? computeMapLayout(routePoints, MAP_X, MAP_Y, MAP_W, MAP_H)
    : null

  recorder.start()

  await new Promise<void>(resolve => {
    let frameIndex = 0

    const tick = () => {
      if (frameIndex >= totalFrames) {
        recorder.stop()
        recorder.onstop = () => resolve()
        return
      }

      const imgIndex = Math.min(Math.floor(frameIndex / framesPerImage), images.length - 1)
      const frameInImage = frameIndex % framesPerImage
      const curr = images[imgIndex]
      const next = images[Math.min(imgIndex + 1, images.length - 1)]

      ctx.globalAlpha = 1
      ctx.drawImage(curr, 0, 0, width, height)

      if (frameInImage >= framesPerImage - fadeFrames && imgIndex < images.length - 1) {
        const t = (frameInImage - (framesPerImage - fadeFrames)) / fadeFrames
        ctx.globalAlpha = t
        ctx.drawImage(next, 0, 0, width, height)
        ctx.globalAlpha = 1
      }

      if (mapLayout) {
        drawMapOverlay(ctx, routePoints, mapLayout, imgIndex, MAP_X, MAP_Y, MAP_W, MAP_H)
      }

      onProgress?.(frameIndex, totalFrames)
      frameIndex++
      requestAnimationFrame(tick)
    }

    requestAnimationFrame(tick)
  })

  return new Blob(chunks, { type: mimeType })
}

// ── Map layout pre-computation ────────────────────────────────────────────────

interface MapLayout {
  minLon: number
  maxLat: number
  lonScale: number
  scale: number
  offsetX: number
  offsetY: number
}

const PAD = 13

function computeMapLayout(
  points: GeoPoint[],
  mapX: number, mapY: number, mapW: number, mapH: number
): MapLayout {
  const lats = points.map(p => p.lat)
  const lons = points.map(p => p.lon)
  const minLat = Math.min(...lats)
  const maxLat = Math.max(...lats)
  const minLon = Math.min(...lons)
  const maxLon = Math.max(...lons)
  const avgLat = (minLat + maxLat) / 2

  const latRange = maxLat - minLat || 0.0001
  const lonRange = maxLon - minLon || 0.0001
  const lonScale = Math.cos((avgLat * Math.PI) / 180)

  const innerW = mapW - PAD * 2
  const innerH = mapH - PAD * 2
  const scaleX = innerW / (lonRange * lonScale)
  const scaleY = innerH / latRange
  const scale = Math.min(scaleX, scaleY)

  const routeW = lonRange * lonScale * scale
  const routeH = latRange * scale

  return {
    minLon,
    maxLat,
    lonScale,
    scale,
    offsetX: mapX + PAD + (innerW - routeW) / 2,
    offsetY: mapY + PAD + (innerH - routeH) / 2,
  }
}

function toPixel(layout: MapLayout, lat: number, lon: number) {
  return {
    px: layout.offsetX + (lon - layout.minLon) * layout.lonScale * layout.scale,
    py: layout.offsetY + (layout.maxLat - lat) * layout.scale,
  }
}

// ── Map overlay drawing ───────────────────────────────────────────────────────

function drawMapOverlay(
  ctx: CanvasRenderingContext2D,
  points: GeoPoint[],
  layout: MapLayout,
  currentIndex: number,
  mapX: number, mapY: number, mapW: number, mapH: number
) {
  // Background
  ctx.save()
  ctx.globalAlpha = 0.78
  ctx.fillStyle = '#0f0f0f'
  tracRoundRect(ctx, mapX, mapY, mapW, mapH, 5)
  ctx.fill()
  ctx.globalAlpha = 1
  ctx.restore()

  // Border
  ctx.strokeStyle = 'rgba(255,255,255,0.1)'
  ctx.lineWidth = 0.5
  tracRoundRect(ctx, mapX, mapY, mapW, mapH, 5)
  ctx.stroke()

  // Full route (dim)
  ctx.beginPath()
  ctx.strokeStyle = 'rgba(255,255,255,0.22)'
  ctx.lineWidth = 1.5
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  points.forEach((pt, i) => {
    const { px, py } = toPixel(layout, pt.lat, pt.lon)
    i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)
  })
  ctx.stroke()

  // Completed portion (bright)
  if (currentIndex > 0) {
    ctx.beginPath()
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'
    ctx.lineWidth = 2
    for (let i = 0; i <= currentIndex; i++) {
      const { px, py } = toPixel(layout, points[i].lat, points[i].lon)
      i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)
    }
    ctx.stroke()
  }

  // Start dot (dim white)
  const start = toPixel(layout, points[0].lat, points[0].lon)
  ctx.beginPath()
  ctx.fillStyle = 'rgba(255,255,255,0.4)'
  ctx.arc(start.px, start.py, 2.5, 0, Math.PI * 2)
  ctx.fill()

  // Current position (warm accent + white centre)
  const curr = toPixel(layout, points[currentIndex].lat, points[currentIndex].lon)
  ctx.beginPath()
  ctx.fillStyle = '#c8b490'
  ctx.arc(curr.px, curr.py, 5, 0, Math.PI * 2)
  ctx.fill()
  ctx.beginPath()
  ctx.fillStyle = '#ffffff'
  ctx.arc(curr.px, curr.py, 2, 0, Math.PI * 2)
  ctx.fill()
}

function tracRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number, y: number, w: number, h: number, r: number
) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.lineTo(x + w - r, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + r)
  ctx.lineTo(x + w, y + h - r)
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
  ctx.lineTo(x + r, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - r)
  ctx.lineTo(x, y + r)
  ctx.quadraticCurveTo(x, y, x + r, y)
  ctx.closePath()
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = src
  })
}
