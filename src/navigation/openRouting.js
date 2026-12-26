import { isPoint, prepareRoute } from './routeProgress';
import { api } from '../api';
import circle from '@turf/circle';
import { point as turfPoint } from '@turf/helpers';

// Default to the zero-budget OpenStreetMap + MapLibre + Nominatim + OSRM stack.
// Set VITE_MAP_PROVIDER=google to switch back to Google Maps if configured later.
const router = import.meta.env.VITE_VALHALLA_URL || '';
export const mapProvider = import.meta.env.VITE_MAP_PROVIDER || 'open';
export const openMaps = mapProvider !== 'google';
export const tileUrl = import.meta.env.VITE_TILE_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
export const vectorStyleUrl = import.meta.env.VITE_MAPLIBRE_STYLE_URL || 'https://tiles.openfreemap.org/styles/liberty';

export const TAMIL_NADU_BOUNDS = { minLat: 8.0, maxLat: 13.65, minLng: 76.2, maxLng: 80.4 };
export function isWithinTamilNadu(lat, lng) {
  return Number.isFinite(lat) && Number.isFinite(lng) &&
    lat >= TAMIL_NADU_BOUNDS.minLat && lat <= TAMIL_NADU_BOUNDS.maxLat &&
    lng >= TAMIL_NADU_BOUNDS.minLng && lng <= TAMIL_NADU_BOUNDS.maxLng;
}

export function accuracyCircleGeoJson(lat, lng, accuracyMeters) {
  const radiusKm = Math.max(0.015, Math.min(2, (accuracyMeters || 50) / 1000));
  return circle(turfPoint([lng, lat]), radiusKm, { steps: 48, units: 'kilometers' });
}

export function buildUrbanRasterStyle() {
  return {
    version: 8,
    sources: {
      osm: {
        type: 'raster',
        tiles: [tileUrl],
        tileSize: 256,
        attribution: '© OpenStreetMap contributors',
      },
    },
    layers: [{ id: 'osm-tiles', type: 'raster', source: 'osm', minzoom: 0, maxzoom: 19 }],
  };
}

export function ensureUrbanPoiLayers(map) {
  const zoomRanges = { poi_r1: 13.5, poi_r7: 14.5, poi_r20: 15.5 };
  for (const id of ['poi_r1', 'poi_r7', 'poi_r20', 'poi_transit']) {
    if (!map.getLayer(id)) continue;
    try {
      map.setLayoutProperty(id, 'visibility', 'visible');
      if (zoomRanges[id]) map.setLayerZoomRange(id, zoomRanges[id], 24);
    } catch { /* ignore style transition errors */ }
  }
}

const profiles = { TWO_WHEELER: 'motor_scooter', DRIVING: 'auto', WALKING: 'pedestrian' };
const maneuvers = {
  1: 'DEPART', 2: 'DEPART', 3: 'DEPART', 8: 'TURN_SLIGHT_RIGHT', 9: 'TURN_RIGHT',
  10: 'TURN_SHARP_RIGHT', 11: 'UTURN_RIGHT', 12: 'UTURN_LEFT', 13: 'TURN_SHARP_LEFT',
  14: 'TURN_LEFT', 15: 'TURN_SLIGHT_LEFT', 17: 'FORK_RIGHT', 18: 'FORK_LEFT',
  19: 'FORK_RIGHT', 20: 'FORK_LEFT', 22: 'FORK_RIGHT', 23: 'FORK_LEFT', 25: 'ROUNDABOUT_RIGHT',
};

// Valhalla's native JSON format stores each leg as a polyline with six
// decimal places. Maneuver indices refer to positions inside this leg.
function decode(shape) {
  let index = 0;
  let lat = 0;
  let lng = 0;
  const path = [];
  function delta() {
    let value = 0;
    let shift = 0;
    let chunk;
    do {
      if (index >= shape.length || shift > 30) throw new Error('Invalid route geometry');
      chunk = shape.charCodeAt(index++) - 63;
      value |= (chunk & 31) << shift;
      shift += 5;
    } while (chunk >= 32);
    return value & 1 ? ~(value >> 1) : value >> 1;
  }
  while (index < shape.length) {
    lat += delta();
    lng += delta();
    path.push({ lat: lat / 1e6, lng: lng / 1e6 });
  }
  return path;
}

function readTrip(trip) {
  const path = [];
  const legs = trip.legs.map((leg, index) => {
    const points = decode(leg.shape);
    const startIndex = path.length;
    for (const point of points) path.push(point);
    const steps = leg.maneuvers.flatMap(m => {
      const arrival = [4, 5, 6].includes(m.type);
      if (arrival && index === trip.legs.length - 1) return [];
      return [{
        instructions: arrival ? 'Arrive at your stop' : m.instruction,
        maneuver: arrival ? 'ARRIVE' : maneuvers[m.type],
        startLocation: points[m.begin_shape_index],
        pathIndex: startIndex + m.begin_shape_index,
      }];
    });
    return { steps, endLocation: points.at(-1) };
  });
  return prepareRoute({
    path, legs, durationMillis: trip.summary.time * 1000, distanceMeters: trip.summary.length * 1000,
    warnings: ['OpenStreetMap · Estimated times exclude live traffic.'],
  });
}

let nextCall = 0;
export async function openRoutes(origin, destination, mode, stop, compact, signal, orderNumber) {
  const points = [origin, ...(stop ? [stop] : []), destination];
  if (!points.every(isPoint)) throw new Error('Select a valid map pin.');
  const params = {
    locations: points.map(({ lat, lng }) => ({ lat, lon: lng })),
    costing: profiles[mode], units: 'kilometers', language: 'en-US',
    alternates: compact || stop ? 0 : 2,
  };
  const delay = Math.max(0, nextCall - Date.now());
  nextCall = Date.now() + delay + 1100;
  if (delay) await new Promise(resolve => setTimeout(resolve, delay));
  if (signal.aborted) return [];
  let data;
  if (!router) data = await api.calculateRoute(params, orderNumber);
  else {
    const response = await fetch(router, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Client-Id': 'ChefNavi-Web' },
      body: JSON.stringify(params), signal,
    });
    if (!response.ok) throw new Error('Routing service unavailable');
    data = await response.json();
  }
  return [data.trip, ...(data.alternates || []).map(item => item.trip)].filter(Boolean).map(readTrip).filter(Boolean);
}
