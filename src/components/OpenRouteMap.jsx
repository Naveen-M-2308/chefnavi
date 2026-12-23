import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet-rotate';
import 'leaflet/dist/leaflet.css';
import { tileUrl } from '../navigation/openRouting';
import { coordinates, durationLabel } from '../navigation/routeProgress';

function marker(point, type, title, text) {
  const content = document.createElement('div');
  content.className = 'cn-marker cn-marker-' + type;
  content.textContent = text || '';
  return L.marker(point, {
    icon: L.divIcon({ className: 'cn-leaflet-marker', html: content, iconSize: [0, 0] }),
    interactive: false, keyboard: false, title, zIndexOffset: type === 'rider' ? 1000 : 100,
  });
}

export default function OpenRouteMap({
  directions, origin, originLabel = 'Your location', destinationLabel, view = 'preview',
  camera = 'overview', onPan, focus, compact = false, pickPin, northUp, zoom, zoomLevel = 18,
}) {
  const { end, route, routes, setChosen } = directions;
  const element = useRef(null);
  const [map, setMap] = useState(null);
  const [tileError, setTileError] = useState(false);
  const rider = useRef(null);
  const start = coordinates(origin);
  const moving = view === 'navigate';

  useEffect(() => {
    const instance = L.map(element.current, {
      rotate: !compact, rotateControl: false, touchRotate: false,
      zoomControl: false, scrollWheelZoom: !compact, attributionControl: false,
      zoomAnimation: false, maxZoom: 19,
    });
    L.control.attribution({ prefix: false }).addTo(instance);
    L.tileLayer(tileUrl, {
      maxZoom: 19,
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors · <a href="https://www.openstreetmap.org/fixthemap">Fix map</a>',
    }).on('tileerror', () => setTileError(true)).on('tileload', () => setTileError(false)).addTo(instance);
    const observer = new ResizeObserver(() => instance.invalidateSize({ animate: false, pan: true }));
    observer.observe(element.current);
    setMap(instance);
    return () => {
      observer.disconnect();
      instance.remove();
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
    if (!map || !start) return;
    rider.current = marker(start, 'rider', originLabel).addTo(map);
    return () => {
      rider.current?.remove();
      rider.current = null;
    };
  }, [map, Boolean(start), originLabel]);

  useEffect(() => {
    if (rider.current && start) rider.current.setLatLng(start);
  }, [start?.lat, start?.lng]);

  useEffect(() => {
    if (!map || !end) return;
    const pin = marker(end, 'destination', destinationLabel).addTo(map);
    return () => { pin.remove(); };
  }, [map, end?.lat, end?.lng, destinationLabel]);

  useEffect(() => {
    if (!map || !route || view === 'place') return;
    const group = L.layerGroup().addTo(map);
    route.stops.forEach(stop => marker(stop, 'stop', 'Stop').addTo(group));
    const paths = routes.map((path, index) => ({ path, index })).sort((a, b) => Number(a.path === route) - Number(b.path === route));
    paths.forEach(({ path, index }) => {
      const active = path === route;
      L.polyline(path.path, { color: active ? '#231486' : '#655bcb', weight: active ? 10 : 6, interactive: false }).addTo(group);
      const line = L.polyline(path.path, {
        color: active ? '#5026ff' : '#c7c6ff', weight: active ? 6 : 4, interactive: !moving && !active,
      }).addTo(group);
      line.on('click', () => setChosen(index));
      if (!compact && (!moving || !active)) {
        const diff = Math.round((path.duration - route.duration) / 60000);
        const text = active ? durationLabel(path.duration) : !diff ? 'Similar ETA' :
          Math.abs(diff) + ' min ' + (diff > 0 ? 'slower' : 'faster');
        const point = path.path[Math.floor(path.path.length * (active ? 0.52 : index % 2 ? 0.32 : 0.72))];
        marker(point, active ? 'time' : 'alternative', text, text).addTo(group);
      }
    });
    return () => { group.remove(); };
  }, [map, route, view, compact, setChosen]);

  useEffect(() => {
    if (map && zoom) map.setZoom(map.getZoom() + zoom.delta);
  }, [map, zoom]);

  useEffect(() => {
    if (!map || camera === 'free') return;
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
  }, [map, camera, view, compact, route, Boolean(start), end?.lat, end?.lng, zoomLevel, northUp, camera === 'follow' && origin?.heading,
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
