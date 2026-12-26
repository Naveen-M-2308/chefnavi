import { useEffect, useRef, useState } from 'react';
import { useDirections } from '../navigation/useDirections';
import { coordinates, distanceLabel, durationLabel } from '../navigation/routeProgress';
import { openMaps } from '../navigation/openRouting';
import OpenRouteMap from './OpenRouteMap';
import './navigation.css';

function marker(sdk, map, position, title, kind, text = '') {
  const pin = new sdk.AdvancedMarkerElement({
    map, position, title, zIndex: kind === 'rider' ? 10 : 5,
    anchorLeft: '-50%', anchorTop: kind === 'destination' ? '-100%' : '-50%',
  });
  const content = document.createElement('div');
  content.className = 'cn-marker cn-marker-' + kind;
  content.textContent = text;
  pin.append(content);
  return pin;
}

export const NavigationMap = openMaps ? OpenRouteMap : GoogleRouteMap;

function GoogleRouteMap({
  directions, origin, originLabel = 'Your location', destinationLabel, view = 'preview',
  camera = 'overview', onPan, northUp, satellite, focus, compact = false, zoom, zoomLevel = 18,
}) {
  const { sdk, end, route, routes, chosen, setChosen } = directions;
  const element = useRef(null);
  const [map, setMap] = useState(null);
  const rider = useRef(null);
  const fitted = useRef(false);
  const moving = view === 'navigate';
  const start = coordinates(origin);
  const center = end || start;
  const ready = Boolean(center && sdk.Map);

  useEffect(() => {
    if (!ready) return;
    const instance = new sdk.Map(element.current, {
      mapId: import.meta.env.VITE_GOOGLE_MAP_ID || 'DEMO_MAP_ID',
      mapTypeId: 'roadmap',
      center, zoom: 15, disableDefaultUI: false, clickableIcons: true, zoomControl: true,
      mapTypeControl: true,
      mapTypeControlOptions: { mapTypeIds: ['roadmap', 'hybrid'] },
      fullscreenControl: true, streetViewControl: false,
      gestureHandling: compact ? 'cooperative' : 'greedy',
      maxZoom: 20,
    });
    setMap(instance);
    return () => {
      instance.unbindAll();
      setMap(null);
    };
  }, [ready, sdk.Map, compact]);

  useEffect(() => {
    if (!map || !onPan) return;
    const listener = map.addListener('dragstart', onPan);
    const el = element.current;
    const pinch = (event) => { if (event.touches.length > 1) onPan(); };
    el.addEventListener('touchstart', pinch, { passive: true });
    el.addEventListener('wheel', onPan, { passive: true });
    return () => {
      listener.remove();
      el.removeEventListener('touchstart', pinch);
      el.removeEventListener('wheel', onPan);
    };
  }, [map, onPan]);

  useEffect(() => {
    map?.setMapTypeId(satellite ? 'hybrid' : 'roadmap');
  }, [map, satellite]);

  useEffect(() => {
    if (!map || !start) return;
    const pin = marker(sdk, map, start, originLabel, 'rider');
    rider.current = pin;
    return () => {
      pin.map = null;
      rider.current = null;
    };
  }, [map, Boolean(start), originLabel]);

  useEffect(() => {
    if (rider.current && start) rider.current.position = start;
  }, [map, start?.lat, start?.lng]);

  useEffect(() => {
    if (!map || !end) return;
    const pin = marker(sdk, map, end, destinationLabel, 'destination');
    return () => { pin.map = null; };
  }, [map, end?.lat, end?.lng, destinationLabel]);

  useEffect(() => {
    if (!map || !route || view === 'place') return;
    const lines = [];
    const pins = route.stops.map(point => marker(sdk, map, point, 'Stop', 'stop'));
    const listeners = [];
    routes.forEach((path, index) => {
      const active = path === route;
      const casing = new sdk.Polyline({
        map, path: path.path, strokeColor: active ? '#22148b' : '#5750cd',
        strokeWeight: active ? 9 : 5, zIndex: active ? 3 : 1, clickable: false,
      });
      const line = new sdk.Polyline({
        map, path: path.path, strokeColor: active ? '#522bff' : '#c6c1ff',
        strokeWeight: active ? 6 : 3, zIndex: active ? 4 : 2, clickable: !active && !moving,
      });
      lines.push(casing, line);
      if (!active && !moving) listeners.push(line.addListener('click', () => setChosen(index)));
      if (!compact && (!moving || !active)) {
        const diff = Math.round((path.duration - route.duration) / 60000);
        const text = active ? durationLabel(path.duration) : !diff ? 'Similar ETA' :
          Math.abs(diff) + ' min ' + (diff > 0 ? 'slower' : 'faster');
        const point = path.path[Math.floor(path.path.length * (active ? 0.52 : index % 2 ? 0.32 : 0.72))];
        pins.push(marker(sdk, map, point, text, active ? 'time' : 'alternative', text));
      }
    });
    return () => {
      listeners.forEach(listener => listener.remove());
      lines.forEach(line => line.setMap(null));
      pins.forEach(pin => { pin.map = null; });
    };
  }, [map, route, view, compact]);

  useEffect(() => {
    if (map && zoom) map.setZoom(map.getZoom() + zoom.delta);
  }, [map, zoom]);

  useEffect(() => {
    if (!map || camera === 'free') return;
    if (camera === 'follow' && start) {
      map.moveCamera({
        center: start, zoom: moving ? zoomLevel : 16, tilt: moving && !northUp ? 45 : 0,
        heading: moving && !northUp && Number.isFinite(origin.heading) ? origin.heading : 0,
      });
      return;
    }
    if (compact && fitted.current && map.getBounds()?.contains(start)) return;
    const bounds = new sdk.LatLngBounds();
    if (start) bounds.extend(start);
    if (end) bounds.extend(end);
    if (view !== 'place') route?.path.forEach(point => bounds.extend(point));
    const padding = compact ? 34 : { top: view === 'place' ? 95 : 132, left: 40, right: 65, bottom: 48 };
    if (start && end && !bounds.isEmpty()) {
      map.fitBounds(bounds, padding);
      fitted.current = !!route;
    } else if (center) {
      map.moveCamera({ center, zoom: 15 });
    }
  }, [map, camera, northUp, view, chosen, route, Boolean(start), end?.lat, end?.lng, zoomLevel,
    camera === 'follow' && start?.lat, camera === 'follow' && start?.lng, camera === 'follow' && origin?.heading]);

  useEffect(() => {
    if (map && focus) map.moveCamera({ center: focus.point, zoom: 17, tilt: 0, heading: 0 });
  }, [map, focus]);

  return <div className="cn-map-canvas" ref={element} aria-label={originLabel + ' to ' + destinationLabel} />;
}

export function RouteWarnings({ route, mode }) {
  if (!route) return null;
  const warnings = route.warnings.length ? route.warnings :
    ['TWO_WHEELER', 'WALKING', 'BICYCLING'].includes(mode)
      ? ['Beta directions may miss sidewalks, footpaths or cycle lanes.'] : [];
  return warnings.length ? <small className="cn-warnings">{warnings.join(' ')}</small> : null;
}

// Compact view for the customer. It never requests location from this device.
export default function RouteMap({ origin, destination, originLabel, destinationLabel, orderNumber, height = 320 }) {
  const directions = useDirections(origin, destination, { compact: true, live: true, orderNumber });
  const { route, progress, error, retry } = directions;
  return (
    <div className="cn-tracker">
      <div style={{ height }}><NavigationMap {...{ origin, directions, originLabel, destinationLabel }} compact /></div>
      {error ? <span role="status">{error} <button onClick={retry}>Retry</button></span> :
        progress ? <strong>{progress.arrived ? 'Rider nearby' : progress.roadEnd ? distanceLabel(progress.distance) + ' from your pin' :
          distanceLabel(progress.distance) + ' · ' + durationLabel(progress.duration)}</strong> :
          <span>Loading route…</span>}
      <RouteWarnings route={route} mode="TWO_WHEELER" />
    </div>
  );
}
