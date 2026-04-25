'use client'

import { useEffect, useRef } from 'react'
import type { SampledPoint } from '@/lib/sampler'
import type { PhotoHotspot } from '@/lib/photos'

interface Props {
  samples: SampledPoint[]
  hotspots: PhotoHotspot[]
  selectedId: string | null
  onSelect: (id: string | null) => void
}

export default function RouteMap({ samples, hotspots, selectedId, onSelect }: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<any>(null)
  const markerElemsRef = useRef<Map<string, HTMLElement>>(new Map())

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

        map.addSource('route', {
          type: 'geojson',
          data: {
            type: 'Feature',
            geometry: { type: 'LineString', coordinates: coords },
            properties: {},
          },
        })

        // Glow
        map.addLayer({
          id: 'route-glow',
          type: 'line',
          source: 'route',
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: {
            'line-color': '#c8b490',
            'line-width': 14,
            'line-opacity': 0.15,
            'line-blur': 8,
          },
        })

        // Route line
        map.addLayer({
          id: 'route-line',
          type: 'line',
          source: 'route',
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: {
            'line-color': '#c8b490',
            'line-width': 3.5,
            'line-opacity': 0.92,
          },
        })

        // Photo hotspot markers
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
          markerElemsRef.current.set(hotspot.id, el)

          new maplibregl.Marker({ element: el, anchor: 'center' })
            .setLngLat([hotspot.lon, hotspot.lat])
            .addTo(map)
        })

        // Click on map background deselects
        map.on('click', () => onSelect(null))
      })
    })

    return () => {
      markerElemsRef.current.clear()
      mapRef.current?.remove()
      mapRef.current = null
    }
  }, [samples, hotspots, onSelect])

  // Update selected marker appearance
  useEffect(() => {
    markerElemsRef.current.forEach((el, id) => {
      el.classList.toggle('selected', id === selectedId)
    })
  }, [selectedId])

  // Fly to selected hotspot
  useEffect(() => {
    if (!mapRef.current || !selectedId) return
    const hotspot = hotspots.find(h => h.id === selectedId)
    if (!hotspot) return
    mapRef.current.flyTo({
      center: [hotspot.lon, hotspot.lat],
      zoom: Math.max(mapRef.current.getZoom(), 13),
      pitch: 58,
      bearing: -16,
      duration: 900,
      essential: true,
    })
  }, [selectedId, hotspots])

  return <div ref={containerRef} style={{ width: '100%', height: '100%' }} />
}
