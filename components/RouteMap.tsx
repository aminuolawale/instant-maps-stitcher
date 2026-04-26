'use client'

import { useEffect, useRef } from 'react'
import type { SampledPoint } from '@/lib/sampler'
import type { PhotoHotspot } from '@/lib/photos'
import type { KomSegment } from '@/lib/strava'

interface Props {
  samples: SampledPoint[]
  hotspots: PhotoHotspot[]
  komSegments: KomSegment[]
  selectedId: string | null
  selectedKomId: number | null
  onSelect: (id: string | null) => void
  onKomSelect: (id: number | null) => void
}

export default function RouteMap({
  samples,
  hotspots,
  komSegments,
  selectedId,
  selectedKomId,
  onSelect,
  onKomSelect,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<any>(null)
  const photoMarkerElemsRef = useRef<Map<string, HTMLElement>>(new Map())
  const komMarkerElemsRef = useRef<Map<number, HTMLElement>>(new Map())

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return

    const lats = samples.map(s => s.lat)
    const lons = samples.map(s => s.lon)
    const minLat = Math.min(...lats)
    const maxLat = Math.max(...lats)
    const minLon = Math.min(...lons)
    const maxLon = Math.max(...lons)

    import('maplibre-gl').then(({ default: maplibregl }) => {
      if (!containerRef.current) return

      const map = new maplibregl.Map({
        container: containerRef.current,
        style: 'https://tiles.openfreemap.org/styles/dark',
        bounds: [[minLon, minLat], [maxLon, maxLat]],
        fitBoundsOptions: { padding: 80 },
        pitch: 58,
        bearing: -16,
      })

      mapRef.current = map

      map.on('load', () => {
        const coords = samples.map(s => [s.lon, s.lat])

        // ── Route ──────────────────────────────────────────────────────────
        map.addSource('route', {
          type: 'geojson',
          data: {
            type: 'Feature',
            geometry: { type: 'LineString', coordinates: coords },
            properties: {},
          },
        })

        map.addLayer({
          id: 'route-glow',
          type: 'line',
          source: 'route',
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': '#c8b490', 'line-width': 14, 'line-opacity': 0.15, 'line-blur': 8 },
        })

        map.addLayer({
          id: 'route-line',
          type: 'line',
          source: 'route',
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': '#c8b490', 'line-width': 3.5, 'line-opacity': 0.92 },
        })

        // ── KOM segments ───────────────────────────────────────────────────
        komSegments.forEach(seg => {
          if (seg.polyline.length < 2) return
          const sourceId = `kom-${seg.id}`

          map.addSource(sourceId, {
            type: 'geojson',
            data: {
              type: 'Feature',
              geometry: { type: 'LineString', coordinates: seg.polyline },
              properties: {},
            },
          })

          // Glow
          map.addLayer({
            id: `${sourceId}-glow`,
            type: 'line',
            source: sourceId,
            layout: { 'line-cap': 'round', 'line-join': 'round' },
            paint: { 'line-color': '#fc4c02', 'line-width': 16, 'line-opacity': 0.18, 'line-blur': 10 },
          })

          // Main line
          map.addLayer({
            id: `${sourceId}-line`,
            type: 'line',
            source: sourceId,
            layout: { 'line-cap': 'round', 'line-join': 'round' },
            paint: { 'line-color': '#fc4c02', 'line-width': 4, 'line-opacity': 0.88 },
          })

          // KOM marker at segment midpoint
          const mid = seg.polyline[Math.floor(seg.polyline.length / 2)]
          const el = document.createElement('div')
          el.className = 'kom-marker'
          el.innerHTML = `
            <div class="kom-marker-inner">
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/>
                <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/>
                <path d="M4 22h16"/>
                <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/>
                <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/>
                <path d="M18 2H6v7a6 6 0 0 0 12 0V2z"/>
              </svg>
              <span>${seg.name.length > 18 ? seg.name.slice(0, 17) + '…' : seg.name}</span>
            </div>
          `
          el.addEventListener('click', e => {
            e.stopPropagation()
            onKomSelect(seg.id)
          })
          komMarkerElemsRef.current.set(seg.id, el)

          new maplibregl.Marker({ element: el, anchor: 'center' })
            .setLngLat(mid as [number, number])
            .addTo(map)
        })

        // ── Photo hotspot markers ──────────────────────────────────────────
        hotspots.forEach(hotspot => {
          const el = document.createElement('div')
          el.className = 'map-marker'
          el.innerHTML = `
            <div class="map-marker-inner">
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/>
                <circle cx="12" cy="13" r="4"/>
              </svg>
              <span>${hotspot.photos.length}</span>
            </div>
          `
          el.addEventListener('click', e => {
            e.stopPropagation()
            onSelect(hotspot.id)
          })
          photoMarkerElemsRef.current.set(hotspot.id, el)

          new maplibregl.Marker({ element: el, anchor: 'center' })
            .setLngLat([hotspot.lon, hotspot.lat])
            .addTo(map)
        })

        map.on('click', () => {
          onSelect(null)
          onKomSelect(null)
        })
      })
    })

    return () => {
      photoMarkerElemsRef.current.clear()
      komMarkerElemsRef.current.clear()
      mapRef.current?.remove()
      mapRef.current = null
    }
  }, [samples, hotspots, komSegments, onSelect, onKomSelect])

  // Update photo marker selected state
  useEffect(() => {
    photoMarkerElemsRef.current.forEach((el, id) => {
      el.classList.toggle('selected', id === selectedId)
    })
  }, [selectedId])

  // Update KOM marker selected state + highlight segment line opacity
  useEffect(() => {
    komMarkerElemsRef.current.forEach((el, id) => {
      el.classList.toggle('selected', id === selectedKomId)
    })
    if (!mapRef.current) return
    komMarkerElemsRef.current.forEach((_, id) => {
      const lineId = `kom-${id}-line`
      if (mapRef.current.getLayer(lineId)) {
        mapRef.current.setPaintProperty(
          lineId,
          'line-opacity',
          id === selectedKomId ? 1 : 0.88,
        )
        mapRef.current.setPaintProperty(
          lineId,
          'line-width',
          id === selectedKomId ? 5.5 : 4,
        )
      }
    })
  }, [selectedKomId])

  // Fly to selected photo hotspot
  useEffect(() => {
    if (!mapRef.current || !selectedId) return
    const hotspot = hotspots.find(h => h.id === selectedId)
    if (!hotspot) return
    mapRef.current.flyTo({
      center: [hotspot.lon, hotspot.lat],
      zoom: Math.max(mapRef.current.getZoom(), 13),
      pitch: 58, bearing: -16, duration: 900, essential: true,
    })
  }, [selectedId, hotspots])

  // Fly to selected KOM segment midpoint
  useEffect(() => {
    if (!mapRef.current || selectedKomId === null) return
    const seg = komSegments.find(s => s.id === selectedKomId)
    if (!seg || seg.polyline.length === 0) return
    const mid = seg.polyline[Math.floor(seg.polyline.length / 2)]
    mapRef.current.flyTo({
      center: mid as [number, number],
      zoom: Math.max(mapRef.current.getZoom(), 13),
      pitch: 58, bearing: -16, duration: 900, essential: true,
    })
  }, [selectedKomId, komSegments])

  return <div ref={containerRef} style={{ width: '100%', height: '100%' }} />
}
