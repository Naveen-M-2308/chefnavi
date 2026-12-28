import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { MdMyLocation, MdClose, MdLocationOn, MdSearch } from 'react-icons/md';
import { api } from '../api';
import { accuracyCircleGeoJson, buildUrbanRasterStyle, ensureUrbanPoiLayers, isWithinTamilNadu, openMaps, tileUrl, vectorStyleUrl } from '../navigation/openRouting';
import { isPoint, meters } from '../navigation/routeProgress';
import { loadGoogleMaps, authEvent, authFailed } from '../utils/googleMapsLoader';
import './location.css';

// This is only an initial camera position. No marker is selected until the user acts.
const startView = { lat: 11.0168, lng: 76.9558 };
export function entrance(value) {
  const pt = value?.coordinates ? { lat: value.coordinates[1], lng: value.coordinates[0] } : value;
  return isPoint(pt) ? { lat: pt.lat, lng: pt.lng } : null;
}

const POI_COLORS = {
  hospital: '#dc2626',
  pharmacy: '#e11d48',
  hotel: '#7c3aed',
  restaurant: '#ea580c',
  shop: '#0284c7',
  bank: '#0f766e',
  fuel: '#d97706',
  education: '#4f46e5',
  transit: '#2563eb',
  worship: '#9333ea',
  civic: '#475569',
  park: '#16a34a',
  landmark: '#334155',
};

function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGL2RenderingContext && c.getContext('webgl2')) ||
      !!(window.WebGLRenderingContext && c.getContext('webgl'));
  } catch { return false; }
}

async function maplibreMap(element, initial, select, label, centerPin, onPoiSelect) {
  if (!hasWebGL()) return leafletMap(element, initial, select, label, centerPin);
  const [maplibregl] = await Promise.all([
    import('maplibre-gl'),
    import('maplibre-gl/dist/maplibre-gl.css'),
  ]);
  if (!element.isConnected) return;

  let usingRaster = false;
  const map = new maplibregl.Map({
    container: element,
    style: vectorStyleUrl,
    center: [initial?.lng ?? startView.lng, initial?.lat ?? startView.lat],
    zoom: initial ? 17 : 12,
    maxZoom: 19,
    attributionControl: true,
  });

  map.on('error', (ev) => {
    if (!usingRaster && (!ev?.sourceId || ev?.error?.status >= 400)) {
      usingRaster = true;
      try { map.setStyle(buildUrbanRasterStyle()); } catch {}
    }
  });

  if (select) {
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
    map.addControl(new maplibregl.FullscreenControl(), 'top-right');
  }

  let marker = null;
  const poiMarkers = new Map();
  let poiTimer = null;

  const ensureAccuracyLayer = () => {
    if (!map.getSource('gps-accuracy')) {
      map.addSource('gps-accuracy', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
      map.addLayer({
        id: 'gps-accuracy-fill',
        type: 'fill',
        source: 'gps-accuracy',
        paint: { 'fill-color': '#1688ec', 'fill-opacity': 0.14 },
      });
      map.addLayer({
        id: 'gps-accuracy-line',
        type: 'line',
        source: 'gps-accuracy',
        paint: { 'line-color': '#1688ec', 'line-width': 1.5, 'line-opacity': 0.7 },
      });
    }
  };

  map.on('load', () => {
    ensureAccuracyLayer();
    ensureUrbanPoiLayers(map);
  });
  map.on('styledata', () => ensureUrbanPoiLayers(map));

  const loadPois = async () => {
    if (!select || map.getZoom() < 15) return;
    const b = map.getBounds();
    try {
      const res = await api.nearbyPois({
        south: b.getSouth(), west: b.getWest(), north: b.getNorth(), east: b.getEast(),
      });
      for (const poi of res?.pois || []) {
        if (poiMarkers.has(poi.id)) continue;
        if (poiMarkers.size > 80) break;
        const el = document.createElement('button');
        el.type = 'button';
        el.className = 'cn-poi-dot';
        el.title = `${poi.name} (${poi.category})`;
        el.style.cssText = `width:12px;height:12px;border-radius:999px;border:2px solid #fff;background:${POI_COLORS[poi.category] || '#334155'};box-shadow:0 1px 4px rgba(0,0,0,.35);cursor:pointer;padding:0;`;
        el.addEventListener('click', (ev) => {
          ev.stopPropagation();
          onPoiSelect?.({
            placeId: poi.id,
            name: poi.name,
            category: poi.category,
            address: '',
            location: { lat: poi.lat, lng: poi.lng },
          });
        });
        const m = new maplibregl.Marker({ element: el }).setLngLat([poi.lng, poi.lat]).addTo(map);
        poiMarkers.set(poi.id, m);
      }
    } catch { /* graceful degradation */ }
  };

  if (select) {
    map.on('click', (e) => {
      if (onPoiSelect) {
        const poiLayers = ['poi_r1', 'poi_r7', 'poi_r20', 'poi_transit'].filter(id => map.getLayer(id));
        const hits = poiLayers.length ? map.queryRenderedFeatures(e.point, { layers: poiLayers }) : [];
        const hit = hits[0];
        if (hit?.properties?.name) {
          onPoiSelect({
            placeId: String(hit.id || hit.properties.osm_id || hit.properties.name),
            name: hit.properties.name,
            category: hit.properties.subclass || hit.properties.class || 'Landmark',
            address: '',
            location: { lat: e.lngLat.lat, lng: e.lngLat.lng },
          });
          return;
        }
      }
      select({ lat: e.lngLat.lat, lng: e.lngLat.lng }, 'map_click');
    });
    if (centerPin) {
      map.on('dragend', () => {
        const c = map.getCenter();
        select({ lat: c.lat, lng: c.lng }, 'map_drag');
      });
    }
    map.on('moveend', () => {
      clearTimeout(poiTimer);
      poiTimer = setTimeout(loadPois, 450);
    });
  }

  const resize = new ResizeObserver(() => map.resize());
  resize.observe(element);

  return {
    satellite(enabled) {
      usingRaster = enabled;
      map.setStyle(enabled ? buildUrbanRasterStyle() : vectorStyleUrl);
      map.once('styledata', ensureAccuracyLayer);
    },
    move(pt, accuracy) {
      if (!pt) return;
      if (!centerPin) {
        if (!marker) {
          const el = document.createElement('div');
          el.className = 'pickup-dot';
          el.style.width = '32px';
          el.style.height = '44px';
          el.innerHTML = '<svg viewBox="0 0 32 44" aria-hidden="true"><path fill="#d93025" d="M16 44C13 33 1 27 1 16a15 15 0 1 1 30 0c0 11-12 17-15 28Z"/><circle fill="#fff" cx="16" cy="16" r="6"/></svg>';
          marker = new maplibregl.Marker({ element: el, draggable: !!select, anchor: 'bottom' })
            .setLngLat([pt.lng, pt.lat]).addTo(map);
          if (select) {
            marker.on('dragend', () => {
              const p = marker.getLngLat();
              select({ lat: p.lat, lng: p.lng }, 'map_drag');
            });
          }
        } else {
          marker.setLngLat([pt.lng, pt.lat]);
        }
      }
      try {
        ensureAccuracyLayer();
        const src = map.getSource('gps-accuracy');
        if (src) {
          src.setData(accuracy > 0 ? accuracyCircleGeoJson(pt.lat, pt.lng, accuracy) : { type: 'FeatureCollection', features: [] });
        }
      } catch { /* style not ready yet */ }
      const cur = map.getCenter();
      if (meters({ lat: cur.lat, lng: cur.lng }, pt) > 1.5 || map.getZoom() < 17) {
        map.jumpTo({ center: [pt.lng, pt.lat], zoom: Math.max(map.getZoom(), 17) });
      }
    },
    dispose() {
      clearTimeout(poiTimer);
      resize.disconnect();
      poiMarkers.forEach(m => m.remove());
      poiMarkers.clear();
      marker?.remove();
      map.remove();
    },
  };
}

async function leafletMap(element, initial, select, label, centerPin) {
  const [L] = await Promise.all([import('leaflet'), import('leaflet/dist/leaflet.css')]);
  if (!element.isConnected) return;
  const map = L.map(element, { scrollWheelZoom: !!select, zoomControl: !!select, attributionControl: true })
    .setView(initial || startView, initial ? 18 : 12);
  const streets = L.tileLayer(tileUrl, { maxZoom: 20, maxNativeZoom: 19,
    attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).addTo(map);
  const imagery = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    { maxZoom: 20, maxNativeZoom: 19, attribution: 'Tiles &copy; Esri and contributors' });
  const icon = L.divIcon(select ? { className: 'pickup-dot', iconSize: [32, 44], iconAnchor: [16, 44],
    html: '<svg viewBox="0 0 32 44" aria-hidden="true"><path fill="#d93025" d="M16 44C13 33 1 27 1 16a15 15 0 1 1 30 0c0 11-12 17-15 28Z"/><circle fill="#fff" cx="16" cy="16" r="6"/></svg>'
  } : { className: 'rider-dot', iconSize: [20, 20] });
  let marker, ring;
  if (select) {
    map.on('click', ({ latlng }) => select(latlng, 'map_click'));
    if (centerPin) {
      map.on('dragend', () => select(map.getCenter(), 'map_drag'));
    }
  }
  const resize = new ResizeObserver(() => map.invalidateSize());
  resize.observe(element);
  return {
    satellite(enabled) {
      map.removeLayer(enabled ? streets : imagery);
      (enabled ? imagery : streets).addTo(map);
    },
    move(pt, accuracy) {
      if (!pt) return;
      if (!centerPin) {
        if (!marker) {
          marker = L.marker(pt, { draggable: !!select, icon, title: label }).addTo(map);
          if (select) marker.on('dragend', () => select(marker.getLatLng(), 'map_drag'));
        } else marker.setLatLng(pt);
      }
      if (ring) ring.remove();
      if (accuracy > 0) ring = L.circle(pt, { radius: accuracy, color: '#1688ec', weight: 1 }).addTo(map);
      const cur = map.getCenter();
      if (meters({ lat: cur.lat, lng: cur.lng }, pt) > 1.5 || map.getZoom() < 18) {
        map.setView(pt, Math.max(map.getZoom(), 18), { animate: false });
      }
    },
    dispose() { resize.disconnect(); map.remove(); },
  };
}

async function googleMap(element, initial, select, label, centerPin, onPoiSelect) {
  const maps = await loadGoogleMaps();
  const [{ Map }, { AdvancedMarkerElement }] = await Promise.all([maps.importLibrary('maps'), maps.importLibrary('marker')]);
  if (!element.isConnected) return;
  if (authFailed) throw new Error('Map unavailable');
  const map = new Map(element, {
    center: initial || startView,
    zoom: initial ? 18 : 12,
    mapId: import.meta.env.VITE_GOOGLE_MAP_ID || 'DEMO_MAP_ID',
    mapTypeId: 'roadmap',
    streetViewControl: false,
    mapTypeControl: true,
    mapTypeControlOptions: { mapTypeIds: ['roadmap', 'hybrid'] },
    zoomControl: true,
    fullscreenControl: true,
    clickableIcons: true,
    gestureHandling: 'greedy',
  });
  const marker = centerPin ? null : new AdvancedMarkerElement({ map, title: label, gmpDraggable: !!select });
  const click = select && map.addListener('click', async (e) => {
    if (e.placeId && onPoiSelect) {
      e.stop?.();
      try {
        const { Place } = await maps.importLibrary('places');
        const place = new Place({ id: e.placeId });
        await place.fetchFields({ fields: ['displayName', 'primaryTypeDisplayName', 'formattedAddress', 'location'] });
        const loc = place.location?.toJSON?.() || e.latLng?.toJSON?.();
        onPoiSelect({
          placeId: e.placeId,
          name: place.displayName || 'Selected Place',
          category: place.primaryTypeDisplayName || 'Point of Interest',
          address: place.formattedAddress || '',
          location: loc || null,
        });
      } catch {
        const loc = e.latLng?.toJSON?.();
        if (loc) onPoiSelect({ placeId: e.placeId, name: 'Point of Interest', category: 'Landmark', address: '', location: loc });
      }
      return;
    }
    select(e.latLng.toJSON(), 'map_click');
  });
  const drag = marker && select && marker.addListener('dragend', e => select(e.latLng?.toJSON() || marker.position?.toJSON?.() || marker.position, 'map_drag'));
  const centerDrag = centerPin && select && map.addListener('dragend', () => {
    const c = map.getCenter()?.toJSON();
    if (c) select(c, 'map_drag');
  });
  return {
    satellite(enabled) {
      map.setMapTypeId(enabled ? 'hybrid' : 'roadmap');
    },
    move(pt) {
      if (!pt) return;
      if (marker) marker.position = pt;
      const c = map.getCenter()?.toJSON();
      if (!c || meters(c, pt) > 1.5 || map.getZoom() < 18) {
        map.setCenter(pt);
        if (map.getZoom() < 18) map.setZoom(18);
      }
    },
    dispose() { click?.remove(); drag?.remove(); centerDrag?.remove(); if (marker) marker.map = null; map.unbindAll(); },
  };
}

export function PinMap({ fix, accuracy, label = 'Your live location', onSelect, onPoiSelect, useOpen = openMaps, satellite = false, onFallback, centerPin = false }) {
  const element = useRef(null);
  const latest = useRef();
  const latestPoi = useRef();
  const [controller, setController] = useState(null);
  const [error, setError] = useState(false);
  const [fallback, setFallback] = useState(false);
  latest.current = onSelect;
  latestPoi.current = onPoiSelect;
  const interactive = !!onSelect;
  const pt = entrance(fix);
  const visible = !!pt || interactive;
  useEffect(() => {
    if (!visible) return;
    let active = true, instance;
    const useLeaflet = useOpen || fallback;
    const fail = () => {
      if (!active) return;
      if (useLeaflet) setError(true);
      else { setFallback(true); onFallback?.(); }
    };
    if (!useLeaflet) window.addEventListener(authEvent, fail);
    const init = useLeaflet ? maplibreMap : googleMap;
    // Delay initialization past the development StrictMode effect cleanup.
    Promise.resolve().then(() => active && init(element.current, pt,
      interactive ? (...args) => latest.current(...args) : undefined, label, centerPin,
      (...args) => latestPoi.current?.(...args))).then(map => {
      if (!map) return;
      if (!active) return map.dispose();
      instance = map;
      setController(map);
    }).catch(fail);
    return () => {
      active = false;
      window.removeEventListener(authEvent, fail);
      instance?.dispose();
      setController(null);
    };
  }, [visible, interactive, useOpen, fallback]);
  useEffect(() => { controller?.move(pt, accuracy); }, [controller, pt?.lat, pt?.lng, accuracy]);
  useEffect(() => { controller?.satellite?.(satellite); }, [controller, satellite]);
  if (!visible) return <div className="pin-wait">Waiting for GPS…</div>;
  return <div key={useOpen || fallback ? "open" : "google"} className="delivery-pin-map" ref={element} aria-label={label}>
    {error && <p role="alert">Map unavailable. Retry or use your GPS at the entrance.</p>}
  </div>;
}

function extractGoogleComponents(components, formattedAddress, loc, extra = {}) {
  const field = name => (components || []).find(c => (c.types || []).includes(name))?.longText ||
    (components || []).find(c => (c.types || []).includes(name))?.long_name || '';
  const sublocality = field('sublocality_level_1') || field('neighborhood') || field('sublocality');
  const premise = field('premise');
  const subpremise = field('subpremise');
  const streetNum = field('street_number');
  return {
    coordinates: [loc.lng, loc.lat],
    formattedAddress: formattedAddress || '',
    premise,
    subpremise,
    buildingName: premise,
    houseNumber: [subpremise, streetNum].filter(Boolean).join(', '),
    street: field('route') || field('sublocality_level_2') || sublocality,
    village: sublocality,
    city: field('locality') || field('postal_town') || field('administrative_area_level_3'),
    district: field('administrative_area_level_2') || field('administrative_area_level_3'),
    state: field('administrative_area_level_1'),
    postalCode: field('postal_code'),
    country: field('country'),
    placeId: extra.placeId || '',
    plusCode: extra.plusCode || '',
    locationType: extra.locationType || '',
  };
}

async function lookup(input, useOpen, sessionToken) {
  if (useOpen) return (await api.lookup(input)).places;
  const maps = await loadGoogleMaps();
  if (input.q && !/^\d{6}$/.test(input.q.trim())) {
    try {
      const { AutocompleteSuggestion } = await maps.importLibrary('places');
      if (AutocompleteSuggestion?.fetchAutocompleteSuggestions) {
        const { suggestions } = await AutocompleteSuggestion.fetchAutocompleteSuggestions({
          input: input.q,
          includedRegionCodes: ['in'],
          locationBias: { west: 76.2, south: 8.0, east: 80.4, north: 13.65 },
          ...(sessionToken ? { sessionToken } : {}),
        });
        const resolved = await Promise.all((suggestions || []).slice(0, 5).map(async (s) => {
          const place = s.placePrediction?.toPlace?.();
          if (!place) return null;
          await place.fetchFields({ fields: ['displayName', 'formattedAddress', 'location', 'addressComponents', 'plusCode', 'id'] });
          const loc = place.location?.toJSON?.();
          if (!loc) return null;
          return extractGoogleComponents(place.addressComponents, place.formattedAddress, loc, {
            placeId: place.id || '',
            plusCode: place.plusCode?.globalCode || place.plusCode?.compoundCode || '',
            locationType: 'ROOFTOP',
          });
        }));
        const valid = resolved.filter(Boolean);
        if (valid.length) return valid;
      }
    } catch { /* fallback to Geocoder */ }
  }
  const { Geocoder } = await maps.importLibrary('geocoding');
  const request = input.q ? { address: input.q, region: 'IN', componentRestrictions: { country: 'IN' } } : { location: input };
  const { results } = await new Geocoder().geocode(request);
  return results.slice(0, 5).map(result => {
    const loc = result.geometry.location.toJSON();
    return extractGoogleComponents(result.address_components, result.formatted_address, loc, {
      placeId: result.place_id || '',
      plusCode: result.plus_code?.global_code || result.plus_code?.compound_code || '',
      locationType: result.geometry?.location_type || '',
    });
  });
}

export default function EntranceMap({ value, onConfirm, onClose, pickup = false, rider = false, online = false }) {
  const dialog = useRef(null);
  const version = useRef(0);
  const debounceTimer = useRef(null);
  const sessionTokenRef = useRef(null);
  const [useOpen, setOpen] = useState(() => openMaps || authFailed);
  const [satellite, setSatellite] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [accuracy, setAccuracy] = useState(value.accuracy);
  const [changed, setChanged] = useState(false);
  const [searching, setSearching] = useState(false);
  const [searchPending, setSearchPending] = useState(false);
  const [query, setQuery] = useState([value.street, value.area, value.city, value.postalCode].filter(Boolean).join(', '));
  const [matches, setMatches] = useState([]);
  const [pin, setPin] = useState(() => entrance(value));
  const [method, setMethod] = useState(value.selectionMethod || 'map_pin');
  const [place, setPlace] = useState(pickup && value.formattedAddress ? value : null);
  const [finding, setFinding] = useState(false);
  const [selectedPoi, setSelectedPoi] = useState(null);
  const [referenceLandmark, setReferenceLandmark] = useState(value.landmark || '');
  const [message, setMessage] = useState(rider ? 'Pin where you are now. This point stays fixed until you move it or enable GPS.' : pickup
    ? 'Tap the entrance or use GPS, then drag the marker to the handoff point.'
    : 'Move the map under the pin, search, or use GPS.');
  useLayoutEffect(() => {
    const el = dialog.current;
    el.showModal();
    return () => {
      version.current++;
      clearTimeout(debounceTimer.current);
      el.close();
    };
  }, []);

  const outside = !rider && pin && (!isWithinTamilNadu(pin.lat, pin.lng) ||
    (place?.state && !/tamil\s*nadu|தமிழ்நாடு/i.test(place.state)));

  async function places(input) {
    if (useOpen || authFailed) return lookup(input, true);
    let timer;
    try {
      if (input.q && !sessionTokenRef.current && window.google?.maps?.places?.AutocompleteSessionToken) {
        sessionTokenRef.current = new window.google.maps.places.AutocompleteSessionToken();
      }
      const res = await Promise.race([lookup(input, false, sessionTokenRef.current), new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('Address lookup timed out')), 7000);
      })]);
      if (input.q) sessionTokenRef.current = null;
      return res;
    }
    catch {
      setOpen(true);
      return lookup(input, true);
    } finally { clearTimeout(timer); }
  }
  function select(input, how, match) {
    const pt = entrance(input);
    if (!pt) return setMessage('Invalid point. Select a different entrance.');
    const id = ++version.current;
    clearTimeout(debounceTimer.current);
    setMatches([]);
    setFinding(false);
    setPin(pt);
    setChanged(true);
    if (how !== 'search') setQuery('');
    setSearchPending(false);
    setAccuracy(how === 'gps' ? input.accuracy : undefined);
    setResolving(false);
    setSearching(false);
    setMethod(how);
    setPlace(match || null);
    if (rider) {
      setMessage('Confirm your current position. Manual pins do not share live GPS.');
      return;
    }
    setMessage(
      how === 'gps'
        ? input.accuracy > 100
          ? `GPS accuracy ±${Math.ceil(input.accuracy)} m (low accuracy). Move the map under the pin to adjust.`
          : `GPS accuracy ±${Math.ceil(input.accuracy)} m. Check the entrance.`
        : 'Check the pin is on the correct entrance before confirming.'
    );
    // A reverse lookup may suggest address text, but never moves a pin or overrides a newer selection.
    setResolving(true);
    const runReverse = () => places(pt).then(list => {
      if (id !== version.current) return;
      const nearby = list.filter(p => entrance(p) && meters(pt, entrance(p)) < 1000);
      const best = nearby[0] || match;
      if (!best) throw new Error('No nearby result');
      const details = { ...best };
      for (const key of ['city', 'state', 'district', 'postalCode', 'village', 'taluk', 'buildingName']) {
        if (!details[key]) details[key] = nearby.find(p => p[key])?.[key] || match?.[key] || '';
      }
      if (meters(pt, entrance(best)) > 35) details.houseNumber = '';
      setPlace(details);
      if (!pickup && details.locationType && details.locationType !== 'ROOFTOP' && !details.houseNumber) {
        setMessage('Approximate street address found. Add door/building details in the form below.');
      }
    }).catch(() => {
      if (id === version.current) setMessage(pickup ? 'Pin selected. Check the pickup address before saving.' :
        'Pin selected. Check the street, city and PIN code in the address form.');
    }).finally(() => { if (id === version.current) setResolving(false); });

    if (how === 'map_drag') {
      debounceTimer.current = setTimeout(runReverse, 280);
    } else {
      runReverse();
    }
  }
  function locate() {
    if (!window.isSecureContext || !navigator.geolocation) return setMessage('GPS needs HTTPS or localhost. Tap the entrance on the map.');
    const id = ++version.current;
    setFinding(true);
    setResolving(false);
    setSearching(false);
    setMatches([]);
    setMessage('Finding your current position…');
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      if (id === version.current) select({ lat: coords.latitude, lng: coords.longitude, accuracy: coords.accuracy }, 'gps');
    }, () => {
      if (id !== version.current) return;
      setFinding(false);
      setMessage('GPS unavailable. Allow location permission or tap the map to select an entrance.');
    }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 });
  }
  async function search(event) {
    event.preventDefault();
    const q = query.trim();
    if (q.length < 4) return setMessage('Enter a street or landmark and city.');
    const coords = q.match(/^(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)$/);
    if (coords) return select({ lat: Number(coords[1]), lng: Number(coords[2]) }, 'map_click');
    const id = ++version.current;
    setFinding(false);
    setSearching(true);
    setResolving(false);
    setMatches([]);
    setMessage('Looking for places…');
    try {
      const list = (await places({ q: !/tamil\s*nadu/i.test(q) && q.length < 199 ? q + ', Tamil Nadu, India' : q })).filter(entrance);
      if (id !== version.current) return;
      setMatches(list);
      setMessage(list.length ? 'Select a result and check the entrance.' : 'No matches. Try a nearby street or use GPS.');
    } catch {
      if (id === version.current) setMessage('Search unavailable. Use GPS or tap a point on the map.');
    } finally { if (id === version.current) setSearching(false); }
  }
  function confirm() {
    if (!pin || searchPending || outside || resolving || searching || finding) return;
    if (rider) return onConfirm({ coordinates: [pin.lng, pin.lat] });
    if (!changed) return onConfirm({ ...value, confirmed: true });
    const details = {};
    const previous = entrance(value);
    const moved = previous && meters(pin, previous) > 35;
    if (pickup) {
      details.formattedAddress = place?.formattedAddress ||
        [place?.street, place?.village, place?.city, place?.postalCode].filter(Boolean).join(', ');
    } else {
      for (const key of ['street','village','city','district','state','taluk','postalCode','houseNumber','buildingName','premise','subpremise','country','placeId','plusCode']) {
        const text = key === 'village' ? place?.village || place?.area : place?.[key];
        details[key] = String(text || (!moved && value[key]) || '').trim();
      }
      if (!moved && value.houseNumber) details.houseNumber = value.houseNumber;
      if (moved) Object.assign(details, { floorNumber: '', landmark: '', deliveryInstructions: '' });
      if (referenceLandmark) details.landmark = referenceLandmark;
      Object.assign(details, { area: '', districtState: '', formattedAddress: '' });
    }
    onConfirm({ ...details, ...(referenceLandmark ? { landmark: referenceLandmark } : {}), coordinates: [pin.lng, pin.lat], latitude: pin.lat, longitude: pin.lng,
      accuracy, confirmed: true, selectionMethod: method });
  }
  return createPortal(
    <dialog ref={dialog} className="entrance-dialog" aria-label="Select entrance" onCancel={onClose}
      onClick={e => e.stopPropagation()} onSubmit={e => e.stopPropagation()}>
      <div className="entrance-top">
        <div className="entrance-row">
          <strong>{rider ? 'Pin my location' : pickup ? 'Pin Pickup Location' : 'Pin Delivery Location'}</strong>
          <button type="button" className="close-btn" aria-label="Close map" onClick={onClose}><MdClose /></button>
        </div>
        <form role="search" className="entrance-search" onSubmit={search}>
          <input aria-label="Search address" placeholder="Search a place or enter latitude, longitude" value={query}
            onChange={e => { setQuery(e.target.value); setSearchPending(!!e.target.value.trim()); setMatches([]); }} maxLength={220} />
          <button type="submit" className="btn btn-primary" aria-label="Search map"><MdSearch /></button>
        </form>
        {matches.length > 0 && <div className="entrance-results">{matches.map((p,i) =>
          <button type="button" key={i} onClick={() => select(p, 'search', p)}>{p.formattedAddress}</button>)}</div>}
      </div>
      <div className="entrance-canvas">
        <PinMap fix={pin} accuracy={accuracy} satellite={satellite} label="Entrance map" onSelect={select}
          onPoiSelect={poi => (pickup || rider) && poi.location ? select(poi.location, 'map_click') : setSelectedPoi(poi)}
          useOpen={useOpen} centerPin={!pickup} onFallback={() => setOpen(true)} />
        {!pickup && <div className="center-pin-overlay pickup-dot" aria-hidden="true">
          <svg viewBox="0 0 32 44" width="34" height="46"><path fill="#d93025" d="M16 44C13 33 1 27 1 16a15 15 0 1 1 30 0c0 11-12 17-15 28Z"/><circle fill="#fff" cx="16" cy="16" r="6"/></svg>
        </div>}
        <button className="entrance-layer" type="button" onClick={() => setSatellite(x => !x)}>
          {satellite ? 'Roadmap' : 'Hybrid'}
        </button>
        {selectedPoi && (
          <div className="poi-details-card" role="region" aria-label="Selected place details">
            <div className="entrance-row">
              <strong>{selectedPoi.name}</strong>
              <button type="button" className="close-btn" aria-label="Close place details" onClick={() => setSelectedPoi(null)}><MdClose /></button>
            </div>
            <small>{selectedPoi.category}{pin && selectedPoi.location ? ` · ${Math.round(meters(pin, selectedPoi.location))} m from pin` : ''}</small>
            {selectedPoi.address && <div className="poi-address">{selectedPoi.address}</div>}
            {selectedPoi.location && <small>{selectedPoi.location.lat.toFixed(6)}, {selectedPoi.location.lng.toFixed(6)}</small>}
            {!pickup && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  setReferenceLandmark(selectedPoi.name);
                  setMessage(`Reference landmark set: ${selectedPoi.name}. Delivery pin unchanged.`);
                }}
              >
                Use as Reference Landmark
              </button>
            )}
          </div>
        )}
      </div>
      <div className="entrance-bottom">
        <div className="entrance-row">
          <span>{pin ? <><MdLocationOn /> {pin.lat.toFixed(6)}, {pin.lng.toFixed(6)}</> : rider ? 'Select your position' : 'No entrance selected'}</span>
          {!rider && <button type="button" className="btn btn-ghost btn-sm" disabled={finding} onClick={locate}>
            <MdMyLocation /> {finding ? 'Locating…' : 'Use my GPS'}
          </button>}
        </div>
        {pin && !rider && !place && !resolving && !finding && !outside && changed &&
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => select({ ...pin, accuracy }, method)}>
            Retry address lookup
          </button>}
        {place?.formattedAddress && <div className="entrance-address">{place.formattedAddress}</div>}
        <small role="status">{outside ? 'Delivery is available only within Tamil Nadu.' :
          resolving ? 'Finding the address for this pin…' : message}</small>
        <button type="button" className="btn btn-primary" disabled={!pin || searchPending || finding || resolving || searching || !!outside} onClick={confirm}>
          {rider ? online ? 'Use this pin' : 'Use pin & go online' : pickup ? 'Confirm Pickup Location' : 'Confirm Delivery Location'}
        </button>
      </div>
    </dialog>, document.body);
}
