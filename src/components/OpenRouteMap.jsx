import { useCallback, useEffect, useRef, useState } from 'react';
import { buildUrbanRasterStyle, ensureUrbanPoiLayers, tileUrl, vectorStyleUrl } from '../navigation/openRouting';
import { coordinates, durationLabel } from '../navigation/routeProgress';

function leafletMarker(L, point, type, title, text) {
  const content = document.createElement('div');
  content.className = 'cn-marker cn-marker-' + type;
  content.textContent = text || '';
  return L.marker(point, {
    icon: L.divIcon({ className: 'cn-leaflet-marker', html: content, iconSize: [0, 0] }),
    interactive: false, keyboard: false, title, zIndexOffset: type === 'rider' ? 1000 : 100,
  });
}

function LeafletRouteMap({
  directions, origin, originLabel = 'Your location', destinationLabel, view = 'preview',
  camera = 'overview', onPan, focus, compact = false, pickPin, northUp, zoom, zoomLevel = 18,
}) {
  const { end, route, routes, setChosen } = directions;
  const element = useRef(null);
  const [mapState, setMapState] = useState(null);
  const [tileError, setTileError] = useState(false);
  const rider = useRef(null);
  const start = coordinates(origin);
  const moving = view === 'navigate';
  const map = mapState?.map;
  const L = mapState?.L;

  useEffect(() => {
    let disposed = false;
    let instance;
    let observer;
    Promise.all([import('leaflet'), import('leaflet/dist/leaflet.css')]).then(async ([mod]) => {
      // The rotation plugin reads window.L while loading. On a cold order
      // opening the rider may never have loaded the dashboard map.
      await import('leaflet-rotate');
      if (disposed || !element.current?.isConnected) return;
      const leaflet = mod.default || mod;
      instance = leaflet.map(element.current, {
        rotate: !compact, rotateControl: false, touchRotate: false,
        zoomControl: false, scrollWheelZoom: !compact, attributionControl: false,
        zoomAnimation: false, maxZoom: 19,
      });
      leaflet.control.attribution({ prefix: false }).addTo(instance);
      leaflet.tileLayer(tileUrl, {
        maxZoom: 19,
        attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors · <a href="https://www.openstreetmap.org/fixthemap">Fix map</a>',
      }).on('tileerror', () => setTileError(true)).on('tileload', () => setTileError(false)).addTo(instance);
      observer = new ResizeObserver(() => instance.invalidateSize({ animate: false, pan: true }));
      observer.observe(element.current);
      setMapState({ map: instance, L: leaflet });
    });
    return () => {
      disposed = true;
      observer?.disconnect();
      instance?.remove();
      setMapState(null);
    };
  }, [compact]);

  useEffect(() => {
    if (!map || !onPan) return;
    const el = element.current;
    const pinch = event => { if (event.touches.length > 1) onPan(); };
    map.on('dragstart dblclick', onPan);
    el.addEventListener('touchstart', pinch, { passive: true });
    el.addEventListener('wheel', onPan, { passive: true });
    return () => {
      map.off('dragstart dblclick', onPan);
      el.removeEventListener('touchstart', pinch);
      el.removeEventListener('wheel', onPan);
    };
  }, [map, onPan]);

  useEffect(() => {
    if (!map || !pickPin) return;
    const pick = ({ latlng }) => pickPin({ lat: latlng.lat, lng: latlng.lng });
    map.on('click', pick);
    return () => { map.off('click', pick); };
  }, [map, pickPin]);

  useEffect(() => {
    if (!map || !L || !start) return;
    rider.current = leafletMarker(L, start, 'rider', originLabel).addTo(map);
    return () => {
      rider.current?.remove();
      rider.current = null;
    };
  }, [map, L, Boolean(start), originLabel]);

  useEffect(() => {
    if (rider.current && start) rider.current.setLatLng(start);
  }, [start?.lat, start?.lng]);

  useEffect(() => {
    if (!map || !L || !end) return;
    const pin = leafletMarker(L, end, 'destination', destinationLabel).addTo(map);
    return () => { pin.remove(); };
  }, [map, L, end?.lat, end?.lng, destinationLabel]);

  useEffect(() => {
    if (!map || !L || !route || view === 'place') return;
    const group = L.layerGroup().addTo(map);
    route.stops.forEach(stop => leafletMarker(L, stop, 'stop', 'Stop').addTo(group));
    const paths = routes.map((path, index) => ({ path, index })).sort((a, b) => Number(a.path === route) - Number(b.path === route));
    paths.forEach(({ path, index }) => {
      const active = path === route;
      L.polyline(path.path, { color: active ? '#1e3a8a' : '#64748b', weight: active ? 10 : 6, interactive: false }).addTo(group);
      const line = L.polyline(path.path, {
        color: active ? '#2563eb' : '#cbd5e1', weight: active ? 6 : 4, interactive: !moving && !active,
      }).addTo(group);
      line.on('click', () => setChosen(index));
      if (!compact && (!moving || !active)) {
        const diff = Math.round((path.duration - route.duration) / 60000);
        const text = active ? durationLabel(path.duration) : !diff ? 'Similar ETA' :
          Math.abs(diff) + ' min ' + (diff > 0 ? 'slower' : 'faster');
        const point = path.path[Math.floor(path.path.length * (active ? 0.52 : index % 2 ? 0.32 : 0.72))];
        leafletMarker(L, point, active ? 'time' : 'alternative', text, text).addTo(group);
      }
    });
    return () => { group.remove(); };
  }, [map, L, route, view, compact, setChosen]);

  useEffect(() => {
    if (map && zoom) map.setZoom(map.getZoom() + zoom.delta);
  }, [map, zoom]);

  useEffect(() => {
    if (!map || !L || camera === 'free') return;
    map.invalidateSize({ animate: false, pan: true });
    if (!compact) map.setBearing(camera === 'follow' && moving && !northUp && Number.isFinite(origin?.heading) ? -origin.heading : 0);
    if (camera === 'follow' && start) {
      map.setView(start, moving ? zoomLevel : 16, { animate: false });
      if (moving) map.panBy([0, -Math.round(map.getSize().y * 0.16)], { animate: false });
    } else if (start && end) {
      const bounds = L.latLngBounds([start, end]);
      if (view !== 'place' && route) bounds.extend(L.latLngBounds(route.path));
      const top = Math.min(map.getSize().y / 3, view === 'place' ? 94 : 142);
      map.fitBounds(bounds, {
        paddingTopLeft: compact ? [30, 34] : [36, top], paddingBottomRight: compact ? [30, 30] : [52, 50],
        maxZoom: 17, animate: false,
      });
    } else if (start || end) {
      map.setView(end || start, 15, { animate: false });
    }
  }, [map, L, camera, view, compact, route, Boolean(start), end?.lat, end?.lng, zoomLevel, northUp, camera === 'follow' && origin?.heading,
    camera === 'follow' && start?.lat, camera === 'follow' && start?.lng]);

  useEffect(() => {
    if (map && focus) map.setView(focus.point, 17);
  }, [map, focus]);

  return (
    <>
      <div className="cn-map-canvas" ref={element} aria-label={originLabel + ' to ' + destinationLabel} />
      {tileError && <small className="cn-tile-error" role="status">Some map tiles could not load.</small>}
    </>
  );
}

function glBadgeMarker(maplibregl, map, point, type, title, text, onClick) {
  const el = document.createElement('div');
  el.className = 'cn-marker cn-marker-' + type;
  el.title = title || '';
  el.textContent = text || '';
  if (onClick) {
    el.style.cursor = 'pointer';
    el.addEventListener('click', (e) => { e.stopPropagation(); onClick(); });
  }
  return new maplibregl.Marker({ element: el, anchor: type === 'destination' ? 'bottom' : 'center' })
    .setLngLat([point.lng, point.lat])
    .addTo(map);
}

function MapLibreRouteMap({
  directions, origin, originLabel = 'Your location', destinationLabel, view = 'preview',
  camera = 'overview', onPan, focus, compact = false, pickPin, northUp, zoom, zoomLevel = 18, onMapFailure,
}) {
  const { end, route, routes, setChosen } = directions;
  const element = useRef(null);
  const [glState, setGlState] = useState(null);
  const [routeSource, setRouteSource] = useState(null);
  const riderRef = useRef(null);
  const start = coordinates(origin);
  const moving = view === 'navigate';
  const map = glState?.map;
  const maplibregl = glState?.maplibregl;

  useEffect(() => {
    let disposed = false;
    let instance;
    let observer;
    Promise.all([import('maplibre-gl'), import('maplibre-gl/dist/maplibre-gl.css')]).then(([gl]) => {
      if (disposed || !element.current?.isConnected) return;
      let usingRaster = false;
      const center = start || end || { lat: 11.0168, lng: 76.9558 };
      instance = new gl.Map({
        container: element.current,
        style: vectorStyleUrl,
        center: [center.lng, center.lat],
        zoom: 14,
        maxZoom: 19,
        interactive: !compact || !!onPan || !!pickPin,
        scrollZoom: !compact,
        attributionControl: true,
      });
      if (!compact) {
        instance.addControl(new gl.FullscreenControl(), 'top-right');
      }
      const ensureRouteLayers = () => {
        if (disposed) return;
        ensureUrbanPoiLayers(instance);
        if (!instance.getSource('cn-routes')) {
          instance.addSource('cn-routes', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
          instance.addLayer({
            id: 'cn-route-alt',
            type: 'line',
            source: 'cn-routes',
            filter: ['==', ['get', 'active'], 0],
            layout: { 'line-join': 'round', 'line-cap': 'round' },
            paint: { 'line-color': '#94a3b8', 'line-width': 5, 'line-opacity': 0.8 },
          });
          instance.addLayer({
            id: 'cn-route-casing',
            type: 'line',
            source: 'cn-routes',
            filter: ['==', ['get', 'active'], 1],
            layout: { 'line-join': 'round', 'line-cap': 'round' },
            paint: { 'line-color': '#1e3a8a', 'line-width': 9 },
          });
          instance.addLayer({
            id: 'cn-route-active',
            type: 'line',
            source: 'cn-routes',
            filter: ['==', ['get', 'active'], 1],
            layout: { 'line-join': 'round', 'line-cap': 'round' },
            paint: { 'line-color': '#2563eb', 'line-width': 5.5 },
          });
        }
        // A raster fallback replaces the GeoJSON source. Re-apply the route
        // even if the directions themselves have not changed.
        setRouteSource(instance.getSource('cn-routes'));
      };
      instance.on('style.load', ensureRouteLayers);
      instance.on('webglcontextlost', onMapFailure);
      instance.on('error', (ev) => {
        if (!disposed && !usingRaster && (!ev?.sourceId || ev?.error?.status >= 400)) {
          usingRaster = true;
          try { instance.setStyle(buildUrbanRasterStyle(), { diff: false }); } catch { onMapFailure(); }
        }
      });
      observer = new ResizeObserver(() => instance.resize());
      observer.observe(element.current);
      setGlState({ map: instance, maplibregl: gl });
    }).catch(() => { if (!disposed) onMapFailure(); });
    return () => {
      disposed = true;
      observer?.disconnect();
      instance?.off('webglcontextlost', onMapFailure);
      setRouteSource(null);
      instance?.remove();
      setGlState(null);
    };
  }, [compact]);

  useEffect(() => {
    if (!map || !onPan) return;
    const el = element.current;
    const pinch = event => { if (event.touches.length > 1) onPan(); };
    map.on('dragstart', onPan);
    map.on('dblclick', onPan);
    el.addEventListener('touchstart', pinch, { passive: true });
    el.addEventListener('wheel', onPan, { passive: true });
    return () => {
      map.off('dragstart', onPan);
      map.off('dblclick', onPan);
      el.removeEventListener('touchstart', pinch);
      el.removeEventListener('wheel', onPan);
    };
  }, [map, onPan]);

  useEffect(() => {
    if (!map || !pickPin) return;
    const pick = (e) => pickPin({ lat: e.lngLat.lat, lng: e.lngLat.lng });
    map.on('click', pick);
    return () => { map.off('click', pick); };
  }, [map, pickPin]);

  useEffect(() => {
    if (!map || !maplibregl || !start) return;
    riderRef.current = glBadgeMarker(maplibregl, map, start, 'rider', originLabel);
    return () => {
      riderRef.current?.remove();
      riderRef.current = null;
    };
  }, [map, maplibregl, Boolean(start), originLabel]);

  useEffect(() => {
    if (riderRef.current && start) riderRef.current.setLngLat([start.lng, start.lat]);
  }, [start?.lat, start?.lng]);

  useEffect(() => {
    if (!map || !maplibregl || !end) return;
    const pin = glBadgeMarker(maplibregl, map, end, 'destination', destinationLabel);
    return () => { pin.remove(); };
  }, [map, maplibregl, end?.lat, end?.lng, destinationLabel]);

  useEffect(() => {
    if (!map || !maplibregl || !routeSource || map.getSource('cn-routes') !== routeSource) return;
    const src = routeSource;
    if (!route || view === 'place') {
      src.setData({ type: 'FeatureCollection', features: [] });
      return;
    }
    const markers = [];
    route.stops.forEach(stop => markers.push(glBadgeMarker(maplibregl, map, stop, 'stop', 'Stop')));
    const features = routes.map((path, index) => {
      const active = path === route;
      if (!compact && (!moving || !active)) {
        const diff = Math.round((path.duration - route.duration) / 60000);
        const text = active ? durationLabel(path.duration) : !diff ? 'Similar ETA' :
          Math.abs(diff) + ' min ' + (diff > 0 ? 'slower' : 'faster');
        const pt = path.path[Math.floor(path.path.length * (active ? 0.52 : index % 2 ? 0.32 : 0.72))];
        if (pt) markers.push(glBadgeMarker(maplibregl, map, pt, active ? 'time' : 'alternative', text, text, !moving && !active ? () => setChosen(index) : undefined));
      }
      return {
        type: 'Feature',
        properties: { active: active ? 1 : 0, index },
        geometry: { type: 'LineString', coordinates: path.path.map(p => [p.lng, p.lat]) },
      };
    });
    src.setData({ type: 'FeatureCollection', features });
    return () => { markers.forEach(m => m.remove()); };
  }, [map, maplibregl, routeSource, route, routes, view, compact, moving, setChosen]);

  // DOM markers can be visible even when WebGL has stopped drawing the road
  // geometry. Keep the current route and controls in the existing 2D renderer.
  useEffect(() => {
    if (!map || !route || view === 'place' || camera === 'free') return;
    const timer = setTimeout(() => {
      if (!map.getLayer('cn-route-active') ||
        !map.queryRenderedFeatures({ layers: ['cn-route-active'] }).length) onMapFailure();
    }, 5000);
    return () => clearTimeout(timer);
  }, [map, route, view, camera, onMapFailure]);

  useEffect(() => {
    if (map && zoom) map.setZoom(map.getZoom() + zoom.delta);
  }, [map, zoom]);

  useEffect(() => {
    if (!map || !maplibregl || camera === 'free') return;
    const bearing = !compact && camera === 'follow' && moving && !northUp && Number.isFinite(origin?.heading) ? origin.heading : 0;
    if (camera === 'follow' && start) {
      map.easeTo({
        center: [start.lng, start.lat],
        zoom: moving ? zoomLevel : 16,
        bearing,
        padding: moving ? { top: 0, bottom: Math.round(map.getContainer().clientHeight * 0.28), left: 0, right: 0 } : 0,
        duration: 250,
      });
    } else if (start && end) {
      const bounds = new maplibregl.LngLatBounds([start.lng, start.lat], [start.lng, start.lat]);
      bounds.extend([end.lng, end.lat]);
      if (view !== 'place' && route) {
        route.path.forEach(p => bounds.extend([p.lng, p.lat]));
      }
      const top = Math.min(map.getContainer().clientHeight / 3, view === 'place' ? 94 : 142);
      map.fitBounds(bounds, {
        padding: compact ? { top: 34, bottom: 30, left: 30, right: 30 } : { top, bottom: 50, left: 36, right: 52 },
        maxZoom: 17,
        bearing: 0,
        duration: 0,
      });
    } else if (start || end) {
      const pt = end || start;
      map.jumpTo({ center: [pt.lng, pt.lat], zoom: 15, bearing: 0 });
    }
  }, [map, maplibregl, camera, view, compact, route, Boolean(start), end?.lat, end?.lng, zoomLevel, northUp, camera === 'follow' && origin?.heading,
    camera === 'follow' && start?.lat, camera === 'follow' && start?.lng]);

  useEffect(() => {
    if (map && focus) map.easeTo({ center: [focus.point.lng, focus.point.lat], zoom: 17 });
  }, [map, focus]);

  return <div className="cn-map-canvas" ref={element} aria-label={originLabel + ' to ' + destinationLabel} />;
}

export default function OpenRouteMap(props) {
  const [glSupported, setGlSupported] = useState(() => {
    try {
      const c = document.createElement('canvas');
      return !!(window.WebGL2RenderingContext && c.getContext('webgl2')) ||
        !!(window.WebGLRenderingContext && c.getContext('webgl'));
    } catch { return false; }
  });
  const onMapFailure = useCallback(() => setGlSupported(false), []);
  return glSupported ? <MapLibreRouteMap {...props} onMapFailure={onMapFailure} /> : <LeafletRouteMap {...props} />;
}
