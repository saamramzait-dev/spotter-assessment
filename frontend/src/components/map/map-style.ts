import type { Map } from 'maplibre-gl'
import type { MapPalette, Theme } from '@/types'

/** One neutral style, repainted per theme, so switching never reloads the map. */
export const MAP_STYLE_URL = 'https://tiles.openfreemap.org/styles/dark'

export const MAP_PALETTES: Record<Theme, MapPalette> = {
  light: {
    land: '#eef1f7',
    green: '#e3ebec',
    water: '#c3d4f0',
    road: '#cdd5e6',
    border: '#98a3c0',
    label: '#525d7c',
    halo: '#fafbfe',
    mutedRoute: '#7d88a8',
  },
  dark: {
    land: '#0c1124',
    green: '#0f162b',
    water: '#14204a',
    road: '#232d52',
    border: '#45527f',
    label: '#8f9bc4',
    halo: '#0a0e1f',
    mutedRoute: '#6a78a8',
  },
}

export function paintBaseMap(map: Map, theme: Theme): void {
  const palette = MAP_PALETTES[theme]
  for (const layer of map.getStyle().layers) {
    // Our own route layers are painted separately.
    if (layer.type === 'background') {
      map.setPaintProperty(layer.id, 'background-color', palette.land)
    } else if (!('source' in layer) || layer.source !== 'openmaptiles') {
      continue
    } else if (layer.type === 'fill') {
      map.setPaintProperty(layer.id, 'fill-color', fillColor(layer.id, palette))
      if (layer.id === 'building') {
        map.setPaintProperty(layer.id, 'fill-outline-color', palette.road)
      }
    } else if (layer.type === 'line') {
      map.setPaintProperty(layer.id, 'line-color', lineColor(layer.id, palette))
    } else if (layer.type === 'symbol') {
      map.setPaintProperty(layer.id, 'text-color', palette.label)
      map.setPaintProperty(layer.id, 'text-halo-color', palette.halo)
    }
  }
}

function fillColor(id: string, palette: MapPalette): string {
  if (id === 'water') return palette.water
  if (id === 'landcover_wood' || id === 'landuse_park' || id === 'building') return palette.green
  return palette.land
}

function lineColor(id: string, palette: MapPalette): string {
  if (id === 'waterway') return palette.water
  if (id.startsWith('boundary')) return palette.border
  if (id === 'road_pier') return palette.land
  return palette.road
}
