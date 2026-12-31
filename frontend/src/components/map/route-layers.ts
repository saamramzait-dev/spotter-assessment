import type { ExpressionSpecification } from '@maplibre/maplibre-gl-style-spec'
import type { GeoJSONSource, Map } from 'maplibre-gl'
import { measureLine, screenShare } from '@/lib/geometry'
import { RISK_COLORS, riskSpans } from '@/lib/risk'
import type { RiskLevel, RouteOption, Theme } from '@/types'
import { MAP_PALETTES } from './map-style'

const TRANSPARENT = 'rgba(0,0,0,0)'
const CHECKPOINTS = 'checkpoints'
const lineId = (routeId: string) => `route-${routeId}`
const glowId = (routeId: string) => `route-${routeId}-glow`

export function addRouteLayers(map: Map, routes: RouteOption[]): void {
  for (const route of routes) {
    map.addSource(lineId(route.id), {
      type: 'geojson',
      lineMetrics: true,
      data: {
        type: 'Feature',
        properties: {},
        geometry: { type: 'LineString', coordinates: route.geometry },
      },
    })
    const layout = { 'line-cap': 'round', 'line-join': 'round' } as const
    map.addLayer({
      id: glowId(route.id),
      type: 'line',
      source: lineId(route.id),
      layout,
      paint: { 'line-width': 18, 'line-blur': 14, 'line-opacity': 0 },
    })
    map.addLayer({ id: lineId(route.id), type: 'line', source: lineId(route.id), layout })
  }

  map.addSource(CHECKPOINTS, {
    type: 'geojson',
    data: { type: 'FeatureCollection', features: [] },
  })
  map.addLayer({
    id: CHECKPOINTS,
    type: 'circle',
    source: CHECKPOINTS,
    paint: { 'circle-stroke-width': 0, 'circle-radius': 0 },
  })
}

export function removeRouteLayers(map: Map, routes: RouteOption[]): void {
  if (map.getLayer(CHECKPOINTS)) map.removeLayer(CHECKPOINTS)
  if (map.getSource(CHECKPOINTS)) map.removeSource(CHECKPOINTS)
  for (const { id } of routes) {
    for (const layer of [glowId(id), lineId(id)]) if (map.getLayer(layer)) map.removeLayer(layer)
    if (map.getSource(lineId(id))) map.removeSource(lineId(id))
  }
}

/**
 * Draw every route up to `progress` (0 to 1): the selected one by risk, the others muted.
 * Only touches colours and widths, so it is safe to call on every frame or theme change.
 */
export function paintRoutes(
  map: Map,
  routes: RouteOption[],
  selectedId: string | null,
  progress: number,
  theme: Theme,
): void {
  const palette = MAP_PALETTES[theme]
  const colors = RISK_COLORS[theme].fill
  for (const route of routes) {
    const isSelected = route.id === selectedId
    const gradient = isSelected
      ? riskGradient(route, progress, colors)
      : gradientUpTo([[0, palette.mutedRoute]], progress)
    map.setPaintProperty(lineId(route.id), 'line-gradient', gradient)
    map.setPaintProperty(lineId(route.id), 'line-width', isSelected ? 5 : 3)
    map.setPaintProperty(lineId(route.id), 'line-opacity', isSelected ? 1 : 0.75)
    map.setPaintProperty(glowId(route.id), 'line-gradient', gradient)
    map.setPaintProperty(glowId(route.id), 'line-opacity', isSelected ? 0.45 : 0)
  }
  map.setPaintProperty(CHECKPOINTS, 'circle-color', palette.halo)
  map.setPaintProperty(CHECKPOINTS, 'circle-stroke-color', colorByRisk(colors))
}

/** Put the selected route and its checkpoints above the others. */
export function selectRoute(map: Map, route: RouteOption): void {
  map.moveLayer(glowId(route.id), CHECKPOINTS)
  map.moveLayer(lineId(route.id), CHECKPOINTS)
  map.getSource<GeoJSONSource>(CHECKPOINTS)?.setData({
    type: 'FeatureCollection',
    features: route.checkpoints.map((checkpoint, index) => ({
      type: 'Feature',
      properties: { index, risk: checkpoint.risk },
      geometry: { type: 'Point', coordinates: checkpoint.position },
    })),
  })
}

/** Show the first `count` checkpoints. */
export function showCheckpoints(map: Map, count: number): void {
  const shown = (size: number): ExpressionSpecification => ['case', ['<', ['get', 'index'], count], size, 0]
  map.setPaintProperty(CHECKPOINTS, 'circle-stroke-width', shown(2))
  map.setPaintProperty(CHECKPOINTS, 'circle-radius', [
    'interpolate',
    ['linear'],
    ['zoom'],
    4,
    shown(2.5),
    8,
    shown(6),
  ])
}

/** What the pointer is over: a checkpoint first, otherwise a route. */
export function findTarget(
  map: Map,
  { x, y }: { x: number; y: number },
  routes: RouteOption[],
): { checkpoint: number } | { routeId: string } | null {
  if (!map.getLayer(CHECKPOINTS)) return null
  const reach = 9
  const box: [[number, number], [number, number]] = [
    [x - reach, y - reach],
    [x + reach, y + reach],
  ]
  const [point] = map.queryRenderedFeatures(box, { layers: [CHECKPOINTS] })
  const index: unknown = point?.properties.index
  if (typeof index === 'number') return { checkpoint: index }

  const [line] = map.queryRenderedFeatures(box, { layers: routes.map(({ id }) => lineId(id)) })
  const route = routes.find(({ id }) => lineId(id) === line?.layer.id)
  return route ? { routeId: route.id } : null
}

function colorByRisk(colors: Record<RiskLevel, string>): ExpressionSpecification {
  return [
    'match',
    ['get', 'risk'],
    'low',
    colors.low,
    'moderate',
    colors.moderate,
    'high',
    colors.high,
    'severe',
    colors.severe,
    colors.no_travel,
  ]
}

const stopsByRoute = new WeakMap<RouteOption, { at: number; risk: RiskLevel }[]>()

/** Where each stretch of risk starts on the drawn line. Kept, because it is needed every frame. */
function riskStops(route: RouteOption): { at: number; risk: RiskLevel }[] {
  const known = stopsByRoute.get(route)
  if (known) return known
  const line = measureLine(route.geometry)
  const stops = riskSpans(route.checkpoints).map(({ risk, start }) => ({
    at: screenShare(line, start),
    risk,
  }))
  stopsByRoute.set(route, stops)
  return stops
}

function riskGradient(
  route: RouteOption,
  progress: number,
  colors: Record<RiskLevel, string>,
): ExpressionSpecification {
  const stops = riskStops(route).map(({ at, risk }): [number, string] => [at, colors[risk]])
  return gradientUpTo(stops, progress)
}

/** A MapLibre `step` expression with hard colour changes, transparent beyond `progress`. */
function gradientUpTo(stops: [number, string][], progress: number): ExpressionSpecification {
  const startColor = stops[0]?.[1] ?? TRANSPARENT
  const changes = stops.slice(1).filter(([at]) => at < progress)
  // `step` needs at least one change, even when the whole line has one colour.
  const last: [number, string] =
    progress < 1 ? [Math.max(progress, 0.0001), TRANSPARENT] : [1, stops.at(-1)?.[1] ?? TRANSPARENT]
  const [[firstAt, firstColor] = last, ...rest] = [...changes, last]
  return ['step', ['line-progress'], startColor, firstAt, firstColor, ...rest.flat()]
}
