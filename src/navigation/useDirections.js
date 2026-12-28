import { useEffect, useMemo, useRef, useState } from 'react';
import { coordinates, isPoint, meters, prepareRoute, progressFor } from './routeProgress';
import { openMaps, openRoutes } from './openRouting';

import { loadGoogleMaps, authEvent, authFailed, authError } from '../utils/googleMapsLoader';

function useMapLibraries(retry) {
  const [state, setState] = useState({});
  useEffect(() => {
    if (openMaps) return;
    let disposed = false;
    const onFailure = () => setState({ error: authError });
    window.addEventListener(authEvent, onFailure);
    loadGoogleMaps().then(async maps => {
      const [{ Map, Polyline }, { AdvancedMarkerElement }, { LatLngBounds }, { Route }] = await Promise.all([
        maps.importLibrary('maps'), maps.importLibrary('marker'),
        maps.importLibrary('core'), maps.importLibrary('routes'),
      ]);
      if (!disposed && !authFailed) setState({ Map, Polyline, AdvancedMarkerElement, LatLngBounds, Route });
    }).catch(() => {
      if (!disposed) setState({ error: authFailed ? authError : 'Could not load the map. Check your connection or retry.' });
    });
    return () => {
      disposed = true;
      window.removeEventListener(authEvent, onFailure);
    };
  }, [retry]);
  return state;
}

async function requestRoutes(Route, origin, destination, mode, stop, compact) {
  const motorized = mode === 'DRIVING' || mode === 'TWO_WHEELER';
  const request = {
    origin, destination, travelMode: mode, region: 'in', language: 'en',
    fields: ['path', 'distanceMeters', 'durationMillis', 'warnings', ...(compact ? [] : ['legs'])],
    ...(motorized && { routingPreference: 'TRAFFIC_AWARE' }),
    ...(stop ? { intermediates: [{ location: stop }] } : { computeAlternativeRoutes: !compact && motorized }),
  };
  const result = await Route.computeRoutes(request);
  return (result.routes || []).map(prepareRoute).filter(Boolean);
}

// Keep an in-flight request alive as GPS fixes arrive. Only a route change,
// explicit retry or unmount can discard its response.
export function useDirections(origin, destination, { mode = 'TWO_WHEELER', stop = '', compact = false, live = false, enabled = true, orderNumber } = {}) {
  const [retryId, setRetryId] = useState(0);
  const [sdkRetry, setSdkRetry] = useState(0);
  const sdk = useMapLibraries(sdkRetry);
  const [result, setResult] = useState({});
  const [chosen, setChosen] = useState(0);
  const [reroute, refresh] = useState(0);
  const target = typeof destination === 'string' ? destination.trim() : coordinates(destination);
  const pinnedOrigin = origin?.source === 'manual' ? [origin.lng, origin.lat] : null;
  const key = JSON.stringify([target, mode, stop, retryId, enabled, orderNumber, pinnedOrigin]);
  const current = result.key === key ? result : {};
  const routes = current.routes || [];
  const route = routes[chosen] || routes[0];
  const progress = useMemo(() => progressFor(route, origin, !stop && target),
    [route, origin?.lat, origin?.lng, key]);
  const job = useRef(null);

  useEffect(() => {
    const task = { busy: false };
    job.current = task;
    setChosen(0);
    return () => {
      clearTimeout(task.timeout);
      clearTimeout(task.detour);
      task.controller?.abort();
      job.current = null;
    };
  }, [key, sdk.Route]);

  useEffect(() => {
    const task = job.current;
    if (!enabled || progress?.arrived || (!openMaps && !sdk.Route) || !isPoint(origin) || !target || !task || task.busy) return;
    const start = coordinates(origin);
    const age = Date.now() - task.time;
    const offRoute = progress && progress.gap > Math.max(55, origin.accuracy || 0);
    if (task.start) {
      if (!live || progress?.arrived || task.failed || mode === 'TRANSIT') return;
      clearTimeout(task.detour);
      if (offRoute && age < 12000) {
        task.detour = setTimeout(() => refresh(value => value + 1), 12000 - age);
        return;
      }
      if (!offRoute && (age < 30000 || meters(task.start, start) < 70)) return;
      // Keep the rider's chosen alternative or intermediate stop until a detour.
      if (!offRoute && (chosen || stop || openMaps)) return;
    }

    task.busy = true;
    task.start = start;
    task.time = Date.now();
    setResult(old => ({ ...(old.key === key ? old : {}), key, busy: true, error: '' }));
    task.controller = new AbortController();
    task.timeout = setTimeout(() => {
      if (job.current === task) {
        task.failed = true;
        task.controller.abort();
        setResult(old => ({ ...old, busy: false, error: 'Directions timed out. Try again.' }));
      }
    }, 20000);

    const request = openMaps
      ? openRoutes(start, target, mode, stop, compact, task.controller.signal, orderNumber)
      : requestRoutes(sdk.Route, start, target, mode, stop, compact);
    request.then(paths => {
      if (job.current !== task || task.failed) return;
      if (!paths.length) throw new Error('No route');
      setChosen(0);
      setResult({ key, routes: paths });
    }).catch(() => {
      if (job.current !== task || task.failed) return;
      task.failed = true;
      setResult(old => ({
        ...old, busy: false,
        error: 'No directions available. Check the destination, retry or choose another travel mode.',
      }));
    }).finally(() => {
      clearTimeout(task.timeout);
      task.busy = false;
    });
  }, [key, sdk.Route, origin?.lat, origin?.lng, live, chosen, progress, reroute]);

  function retry() {
    if (sdk.error) setSdkRetry(id => id + 1);
    setRetryId(id => id + 1);
  }

  return {
    sdk, route, routes, chosen, setChosen, progress, retry,
    end: coordinates(target) || route?.path.at(-1),
    error: sdk.error || (!target ? 'Confirm the exact entrance in order tracking to load directions.' : !progress?.arrived && current.error),
    loading: enabled && !progress?.arrived && !sdk.error && Boolean(target) && ((!openMaps && !sdk.Route) || current.busy),
  };
}
