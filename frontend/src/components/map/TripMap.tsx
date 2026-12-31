import {
  AttributionControl,
  LngLatBounds,
  Map,
  Marker,
  NavigationControl,
  setWorkerUrl,
} from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { isDesktop } from '@/hooks/use-is-desktop'
import { DURATION, gsap, prefersReducedMotion } from '@/lib/motion'
import { truckTracker } from '@/lib/truck-position'
import { useForecastStore } from '@/stores/forecast-store'
import { useTheme } from '@/stores/theme-store'
import type { Heatmap, TripMapProps } from '@/types'
import { CheckpointPin } from './CheckpointPin'
import { addHeatmap } from './heatmap-layer'
import { easeInOut, smoothMovement } from './map-movement'
import { MAP_STYLE_URL, paintBaseMap } from './map-style'
import {
  addRouteLayers,
  fadeCheckpoints,
  findTarget,
  paintRoutes,
  removeRouteLayers,
  selectRoute,
} from './route-layers'
import { TruckPin } from './TruckPin'

setWorkerUrl(workerUrl)

const USA_CENTER: [number, number] = [-97, 39.5]
const NARROW_DESKTOP = 1280

/** Room for the panels that float over the map on large screens. */
const cameraPadding = (isPanelCollapsed: boolean) =>
  isDesktop()
    ? {
        left: 95,
        right: isPanelCollapsed ? 95 : 505,
        top: 60,
        // The checkpoint panel needs a second row on narrower screens.
        bottom: window.innerWidth < NARROW_DESKTOP ? 450 : 370,
      }
    : { left: 40, right: 56, top: 64, bottom: 28 }

export default function TripMap({
  plan,
  forecast,
  selectedRouteId,
  selectedCheckpoint,
  isPanelCollapsed,
  onSelectRoute,
  onSelectCheckpoint,
}: TripMapProps) {
  const theme = useTheme()
  const containerRef = useRef<HTMLDivElement>(null)
  const drawnRef = useRef(1)
  const heatmapRef = useRef<Heatmap | null>(null)
  const [map, setMap] = useState<Map | null>(null)
  const [pinElement] = useState(() => document.createElement('div'))
  const [truckElement] = useState(() => document.createElement('div'))

  const selectedRoute = plan?.routes.find(({ id }) => id === selectedRouteId)
  const checkpoint = selectedRoute?.checkpoints[selectedCheckpoint]

  const handleClick = useEffectEvent((target: Map, point: { x: number; y: number }) => {
    const found = findTarget(target, point, plan?.routes ?? [])
    if (found && 'checkpoint' in found) onSelectCheckpoint(found.checkpoint)
    else if (found) onSelectRoute(found.routeId)
  })
  const updateCursor = useEffectEvent((target: Map, point: { x: number; y: number }) => {
    // Looking up what is under the pointer can wait until the map stands still.
    if (target.isMoving()) return
    const found = findTarget(target, point, plan?.routes ?? [])
    target.getCanvas().style.cursor = found ? 'pointer' : ''
  })
  const paint = useEffectEvent((target: Map) => {
    if (plan) paintRoutes(target, plan.routes, selectedRouteId, drawnRef.current, theme)
  })
  const paintWeather = useEffectEvent(() => {
    const { hour, view } = useForecastStore.getState()
    heatmapRef.current?.paint(hour, view, theme)
  })
  const paintBase = useEffectEvent((target: Map) => paintBaseMap(target, theme))

  // Create the map once.
  useEffect(() => {
    if (!containerRef.current) return
    const instance = new Map({
      container: containerRef.current,
      style: MAP_STYLE_URL,
      center: USA_CENTER,
      zoom: isDesktop() ? 4 : 2.6,
      attributionControl: false,
      // On phones the page scrolls past the map, so moving it takes two fingers.
      cooperativeGestures: !isDesktop(),
    })
    // Clear of the trip panel, which is on the right on large screens.
    const corner = isDesktop() ? 'top-left' : 'top-right'
    instance.addControl(new NavigationControl({ showCompass: false }), corner)
    instance.addControl(new AttributionControl({ compact: true }), corner)
    if (isDesktop()) smoothMovement(instance)
    // Before any tile is drawn, so the neutral colours never show.
    instance.on('style.load', () => paintBase(instance))
    instance.on('load', () => setMap(instance))
    instance.on('click', ({ point }) => handleClick(instance, point))
    instance.on('mousemove', ({ point }) => updateCursor(instance, point))
    return () => {
      setMap(null)
      instance.remove()
    }
  }, [])

  // A new plan: add its layers and end markers, then draw the routes.
  useEffect(() => {
    if (!map || !plan) return
    addRouteLayers(map, plan.routes)
    // Fold the map credits into their button, so they don't cover the routes.
    map.getContainer().querySelector('.maplibregl-compact-show')?.classList.remove('maplibregl-compact-show')
    const ends = [plan.origin, plan.destination].map((place) =>
      new Marker({ element: createPlaceLabel(place.name), anchor: 'top', offset: [0, -8] })
        .setLngLat(place.position)
        .addTo(map),
    )

    drawnRef.current = prefersReducedMotion() ? 1 : 0
    paint(map)
    const tween = gsap.to(drawnRef, {
      current: 1,
      duration: DURATION.draw,
      ease: 'power2.inOut',
      onUpdate: () => paint(map),
    })
    return () => {
      tween.kill()
      ends.forEach((marker) => marker.remove())
      if (map.style) removeRouteLayers(map, plan.routes)
    }
  }, [map, plan])

  // The heatmap: painted now, and again whenever the slider or view changes.
  useEffect(() => {
    if (!map || !plan || !forecast) return
    const heatmap = addHeatmap(
      map,
      forecast,
      plan.routes.map(({ geometry }) => geometry),
    )
    heatmapRef.current = heatmap
    paintWeather()
    let frame = 0
    const unsubscribe = useForecastStore.subscribe((state, previous) => {
      if (state.hour === previous.hour && state.view === previous.view) return
      // However often the slider reports, paint once per screen frame.
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => paintWeather())
    })
    return () => {
      unsubscribe()
      cancelAnimationFrame(frame)
      heatmapRef.current = null
      heatmap.remove()
    }
  }, [map, plan, forecast])

  // The truck follows the slider along the selected route.
  useEffect(() => {
    if (!map || !selectedRoute || !forecast) return
    const placeAt = truckTracker(selectedRoute)
    const marker = new Marker({
      element: truckElement,
      rotationAlignment: 'map',
      // Above the checkpoint label, which is added again whenever it moves.
      className: 'z-1',
    })
    const move = ({ hour }: { hour: number }) => {
      const { position, heading } = placeAt(hour)
      marker.setLngLat(position).setRotation(heading)
    }
    move(useForecastStore.getState())
    marker.addTo(map)
    const unsubscribe = useForecastStore.subscribe(move)
    return () => {
      unsubscribe()
      marker.remove()
    }
  }, [map, selectedRoute, forecast, truckElement])

  // The theme changed: new colours only, nothing moves or redraws.
  useEffect(() => {
    if (!map) return
    paintBaseMap(map, theme)
    paint(map)
    paintWeather()
  }, [map, theme])

  // A route was chosen: colour it and bring in its checkpoints.
  useEffect(() => {
    if (!map || !selectedRoute) return
    selectRoute(map, selectedRoute)
    paint(map)

    if (prefersReducedMotion()) {
      fadeCheckpoints(map, 1)
      return
    }
    const shown = { opacity: 0 }
    fadeCheckpoints(map, 0)
    const tween = gsap.to(shown, {
      opacity: 1,
      duration: DURATION.base,
      delay: DURATION.quick,
      ease: 'none',
      onUpdate: () => fadeCheckpoints(map, shown.opacity),
    })
    return () => {
      tween.kill()
    }
  }, [map, selectedRoute])

  // Glide to the chosen route, and again when the panel gives or takes space.
  useEffect(() => {
    if (!map || !selectedRoute) return
    const bounds = new LngLatBounds()
    selectedRoute.geometry.forEach((position) => bounds.extend(position))
    map.fitBounds(bounds, {
      padding: cameraPadding(isPanelCollapsed),
      duration: DURATION.draw * 1000,
      easing: easeInOut,
      linear: true,
    })
  }, [map, selectedRoute, isPanelCollapsed])

  // Move the pin to the chosen checkpoint.
  useEffect(() => {
    if (!map || !checkpoint) return
    const marker = new Marker({ element: pinElement, anchor: 'bottom' })
      .setLngLat(checkpoint.position)
      .addTo(map)
    return () => {
      marker.remove()
    }
  }, [map, checkpoint, pinElement])

  return (
    <>
      <div
        ref={containerRef}
        role="region"
        aria-label="Map of the routes"
        className="size-full"
      />
      {checkpoint && createPortal(<CheckpointPin checkpoint={checkpoint} />, pinElement)}
      {createPortal(<TruckPin />, truckElement)}
    </>
  )
}

function createPlaceLabel(name: string): HTMLElement {
  const element = document.createElement('div')
  element.className = 'pointer-events-none flex flex-col items-center gap-1 text-xs font-semibold'
  const dot = document.createElement('span')
  dot.className = 'size-4 rounded-full border-4 border-primary bg-background'
  const label = document.createElement('span')
  label.className = 'max-w-28 truncate rounded-md bg-background/85 px-1.5 py-0.5'
  label.textContent = name
  element.append(dot, label)
  return element
}
