export function isPoint(point) {
  return Number.isFinite(point?.lat) && Math.abs(point.lat) <= 90 &&
    Number.isFinite(point?.lng) && Math.abs(point.lng) <= 180 && (point.lat !== 0 || point.lng !== 0);
}

export function coordinates(point) {
  if (!point) return null;
  const { lat, lng } = typeof point.lat === 'function' ? point.toJSON() : point;
  return isPoint({ lat, lng }) ? { lat, lng } : null;
}

export function meters(a, b) {
  const scale = Math.cos((a.lat + b.lat) * Math.PI / 360);
  return 111195 * Math.hypot(a.lat - b.lat, (a.lng - b.lng) * scale);
}

export function distanceLabel(distance) {
  if (!Number.isFinite(distance)) return '—';
  return distance < 1000
    ? Math.round(distance / 5) * 5 + ' m'
    : (distance / 1000).toFixed(1) + ' km';
}

export function durationLabel(ms) {
  if (!Number.isFinite(ms)) return '—';
  const minutes = Math.max(1, Math.round(ms / 60000));
  return minutes < 60 ? minutes + ' min' : Math.floor(minutes / 60) + ' hr ' + minutes % 60 + ' min';
}

// Project a GPS fix onto the polyline. The distance along the road includes bends
// between the rider and the next turn, even on a hairpin.
function locate(point, path, offsets, from = 0) {
  let gap = Infinity;
  let along = 0;
  const scale = Math.cos(point.lat * Math.PI / 180);
  for (let i = 1; i < path.length; i++) {
    if (offsets[i] < from) continue;
    const a = path[i - 1];
    const b = path[i];
    const x = (b.lng - a.lng) * scale;
    const y = b.lat - a.lat;
    const px = (point.lng - a.lng) * scale;
    const py = point.lat - a.lat;
    const t = Math.max(0, Math.min(1, (px * x + py * y) / (x * x + y * y || 1)));
    const delta = Math.hypot(px - x * t, py - y * t) * 111195;
    if (delta < gap) {
      gap = delta;
      along = offsets[i - 1] + t * (offsets[i] - offsets[i - 1]);
    }
  }
  return { along, gap };
}

export function prepareRoute(route) {
  const path = (route.path || []).map(coordinates).filter(Boolean);
  if (path.length < 2) return null;
  const offsets = [0];
  for (let i = 1; i < path.length; i++) {
    offsets.push(offsets[i - 1] + meters(path[i - 1], path[i]));
  }
  const length = offsets.at(-1);
  const steps = [];
  let previous = 0;
  for (const leg of route.legs || []) {
    for (const step of leg.steps || []) {
      const start = coordinates(step.startLocation) || coordinates(step.path?.[0]);
      if (!start || !step.instructions) continue;
      const along = offsets[step.pathIndex] ?? locate(start, path, offsets, previous).along;
      previous = Math.max(previous, along);
      steps.push({ at: previous, text: step.instructions, maneuver: step.maneuver, point: start });
    }
  }
  steps.push({ at: length, text: 'Arrive at your destination', maneuver: 'ARRIVE', point: path.at(-1) });
  return {
    path, offsets, length, steps,
    distance: route.distanceMeters ?? length,
    duration: route.durationMillis,
    warnings: route.warnings || [],
    stops: (route.legs || []).slice(0, -1).map(leg => coordinates(leg.endLocation)).filter(Boolean),
  };
}

export function progressFor(route, point, entrance) {
  if (!isPoint(point)) return null;
  // Road providers can snap a destination to a road outside the property.
  // The final proximity indication must follow the customer's marker.
  const direct = isPoint(entrance) ? meters(point, entrance) : null;
  if (direct != null && direct < 25) {
    return { arrived: true, turn: { text: 'Check the marked entrance', maneuver: 'ARRIVE' },
      index: (route?.steps.length || 1) - 1, fraction: 1, distance: direct, duration: 0, gap: 0, untilTurn: direct };
  }
  if (!route) return null;
  const { along, gap } = locate(point, route.path, route.offsets);
  const fraction = route.length ? Math.max(0, 1 - along / route.length) : 0;
  const next = route.steps.findIndex(step => step.at > along + 3);
  const index = next < 0 ? route.steps.length - 1 : next;
  const turn = route.steps[index];
  const roadEnd = meters(point, route.path.at(-1)) < 25 && fraction * route.distance < 60;
  if (roadEnd && direct != null) {
    return { arrived: false, roadEnd: true, turn: { text: 'Road ends here. Check the entrance pin on the map.', maneuver: 'ARRIVE' },
      index, fraction: 1, distance: direct, duration: null, gap, untilTurn: direct };
  }
  return {
    gap, arrived: roadEnd, index, turn, then: route.steps[index + 1], fraction: 1 - fraction,
    untilTurn: Math.max(0, turn.at - along),
    distance: route.distance * fraction,
    duration: route.duration * fraction,
  };
}
