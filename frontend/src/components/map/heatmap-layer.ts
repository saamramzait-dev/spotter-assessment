import type { CanvasSource, Map } from 'maplibre-gl'
import { buildHeatmapShape, paintHeatmap, valuesAt } from '@/lib/heatmap'
import { DURATION } from '@/lib/motion'
import { colorTable } from '@/lib/weather-layers'
import type { CorridorForecast, Heatmap, LonLat } from '@/types'

const HEATMAP = 'weather-heatmap'
/** The first road layer of the base map: the heatmap covers land, but no road, border or name. */
const FIRST_ROAD_LAYER = 'highway_path'

/** Add the heatmap to the map. It is one small image that the graphics card stretches smoothly. */
export function addHeatmap(map: Map, forecast: CorridorForecast, lines: LonLat[][]): Heatmap {
  const shape = buildHeatmapShape(forecast.grid, lines)
  const canvas = document.createElement('canvas')
  canvas.width = shape.width
  canvas.height = shape.height
  const context = canvas.getContext('2d')
  const image = new ImageData(shape.width, shape.height)

  map.addSource(HEATMAP, { type: 'canvas', canvas, coordinates: shape.corners, animate: false })
  map.addLayer(
    {
      id: HEATMAP,
      type: 'raster',
      source: HEATMAP,
      paint: {
        'raster-opacity': 0,
        'raster-opacity-transition': { duration: DURATION.base * 1000 },
        'raster-fade-duration': 0,
      },
    },
    map.getLayer(FIRST_ROAD_LAYER) ? FIRST_ROAD_LAYER : undefined,
  )
  map.setPaintProperty(HEATMAP, 'raster-opacity', 1)

  /** Playing and pausing at once copies the canvas to the map a single time. */
  const refresh = () => {
    const source = map.getSource<CanvasSource>(HEATMAP)
    source?.play()
    source?.pause()
  }
  // A heatmap that was out of view while it changed still holds its old picture.
  map.on('moveend', refresh)

  return {
    paint: (hour, view, theme) => {
      const values = valuesAt(forecast.views[view], hour)
      paintHeatmap(shape, values, colorTable(view, theme), image.data)
      context?.putImageData(image, 0, 0)
      refresh()
    },
    remove: () => {
      map.off('moveend', refresh)
      if (!map.style) return
      if (map.getLayer(HEATMAP)) map.removeLayer(HEATMAP)
      if (map.getSource(HEATMAP)) map.removeSource(HEATMAP)
    },
  }
}
