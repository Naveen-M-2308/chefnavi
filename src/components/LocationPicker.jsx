import { useEffect, useRef, useState } from 'react';
import { api } from '../api';
import { loadGoogleMaps } from '../utils/googleMapsLoader';

const fields = {
  houseNumber: 'Door / House No. (optional)',
  floorNumber: 'Floor / Flat (optional)',
  street: 'Street / Road',
  village: 'Village / Area (optional)',
  city: 'Town / City',
  district: 'District',
  state: 'State',
  postalCode: 'PIN Code (6 digits)',
  landmark: 'Landmark (optional)',
  deliveryInstructions: 'Delivery Instructions (optional)',
};

const optionalFields = new Set(['houseNumber', 'floorNumber', 'village', 'district', 'state', 'landmark', 'deliveryInstructions']);

function isInsideTamilNadu(lat, lng) {
  return Number.isFinite(lat) && Number.isFinite(lng) && lat >= 8.0 && lat <= 13.6 && lng >= 76.1 && lng <= 80.4;
}

function parseGeocodeResult(result) {
  if (!result?.address_components) return {};
  const get = (type) => result.address_components.find((c) => c.types.includes(type))?.long_name || '';
  const street = [get('sublocality_level_2'), get('sublocality_level_1'), get('route')].filter(Boolean).join(', ');
  const village = get('sublocality_level_3') || get('neighborhood') || '';
  const taluk = get('administrative_area_level_3') || '';
  const city = get('locality') || taluk || '';
  const district = get('administrative_area_level_2') || '';
  const state = get('administrative_area_level_1') || '';
  const postalCode = get('postal_code').replace(/\D/g, '').slice(0, 6);
  return {
    street,
    village,
    taluk,
    city,
    district,
    state,
    districtState: [district, state].filter(Boolean).join(', '),
    postalCode,
    formattedAddress: result.formatted_address || '',
  };
}

function GooglePinModal({ initialValue, onClose, onConfirm }) {
  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const searchInputRef = useRef(null);
  const reqSeqRef = useRef(0);
  const lastGeocodedRef = useRef('');

  const initialLat = initialValue?.latitude ?? initialValue?.coordinates?.[1] ?? 11.0168;
  const initialLng = initialValue?.longitude ?? initialValue?.coordinates?.[0] ?? 76.9558;

  const [pin, setPin] = useState({ lat: initialLat, lng: initialLng });
  const [moving, setMoving] = useState(false);
  const [loadingAddr, setLoadingAddr] = useState(false);
  const [locating, setLocating] = useState(false);
  const [satellite, setSatellite] = useState(false);
  const [selectionMethod, setSelectionMethod] = useState(initialValue?.selectionMethod || 'map_drag');
  const [searchQuery, setSearchQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [addr, setAddr] = useState({
    formattedAddress: initialValue?.formattedAddress || '',
    street: initialValue?.street || '',
    village: initialValue?.village || '',
    taluk: initialValue?.taluk || '',
    city: initialValue?.city || '',
    district: initialValue?.district || '',
    state: initialValue?.state || 'Tamil Nadu',
    postalCode: initialValue?.postalCode || '',
  });

  async function reverseGeocode(lat, lng) {
    const key = `${lat.toFixed(5)},${lng.toFixed(5)}`;
    if (lastGeocodedRef.current === key) return;
    lastGeocodedRef.current = key;
    const seq = ++reqSeqRef.current;
    if (!isInsideTamilNadu(lat, lng)) {
      setErrorMsg('Delivery is currently available only within Tamil Nadu.');
      return;
    }
    setErrorMsg('');
    setLoadingAddr(true);
    try {
      const maps = await loadGoogleMaps();
      if (seq !== reqSeqRef.current) return;
      const geocoder = new maps.Geocoder();
      geocoder.geocode({ location: { lat, lng } }, async (results, status) => {
        if (seq !== reqSeqRef.current) return;
        if (status === 'OK' && results?.[0]) {
          setLoadingAddr(false);
          const parsed = parseGeocodeResult(results[0]);
          if (parsed.state && !/tamil\s*nadu/i.test(parsed.state)) {
            setErrorMsg('Selected location is outside Tamil Nadu. Please pin inside Tamil Nadu.');
          }
          setAddr((prev) => ({
            formattedAddress: parsed.formattedAddress || prev.formattedAddress,
            street: parsed.street || prev.street,
            village: parsed.village || prev.village,
            taluk: parsed.taluk || prev.taluk,
            city: parsed.city || prev.city,
            district: parsed.district || prev.district,
            state: parsed.state || 'Tamil Nadu',
            postalCode: parsed.postalCode || prev.postalCode,
          }));
          return;
        }
        try {
          const nomRes = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&addressdetails=1&lat=${lat}&lon=${lng}`
          );
          const hit = await nomRes.json();
          if (seq !== reqSeqRef.current) return;
          setLoadingAddr(false);
          if (hit?.address) {
            const a = hit.address;
            setAddr((prev) => ({
              formattedAddress: hit.display_name || prev.formattedAddress,
              street: a.road || a.suburb || a.neighbourhood || a.village || prev.street,
              village: a.village || a.hamlet || prev.village,
              taluk: a.county || prev.taluk,
              city: a.city || a.town || a.village || a.county || prev.city,
              district: a.state_district || prev.district,
              state: a.state || 'Tamil Nadu',
              postalCode: (a.postcode || '').replace(/\D/g, '').slice(0, 6) || prev.postalCode,
            }));
          }
        } catch {
          if (seq === reqSeqRef.current) setLoadingAddr(false);
        }
      });
    } catch {
      if (seq === reqSeqRef.current) setLoadingAddr(false);
    }
  }

  useEffect(() => {
    let active = true;
    loadGoogleMaps()
      .then((maps) => {
        if (!active || !mapContainerRef.current || mapRef.current) return;
        const map = new maps.Map(mapContainerRef.current, {
          center: { lat: initialLat, lng: initialLng },
          zoom: 17,
          mapTypeId: 'roadmap',
          mapTypeControl: false,
          streetViewControl: false,
          fullscreenControl: false,
          clickableIcons: true,
        });

        map.addListener('dragstart', () => setMoving(true));
        map.addListener('idle', () => {
          setMoving(false);
          const c = map.getCenter();
          if (!c) return;
          const lat = c.lat();
          const lng = c.lng();
          setPin({ lat, lng });
          setSelectionMethod('map_drag');
          reverseGeocode(lat, lng);
        });

        mapRef.current = map;

        if (searchInputRef.current && maps.places?.Autocomplete) {
          const tnBounds = new maps.LatLngBounds(
            new maps.LatLng(8.07, 76.23),
            new maps.LatLng(13.56, 80.35)
          );
          const ac = new maps.places.Autocomplete(searchInputRef.current, {
            componentRestrictions: { country: 'in' },
            bounds: tnBounds,
            strictBounds: true,
            fields: ['geometry', 'formatted_address', 'address_components'],
          });
          ac.addListener('place_changed', () => {
            const place = ac.getPlace();
            const loc = place?.geometry?.location;
            if (!loc) return;
            const lat = loc.lat();
            const lng = loc.lng();
            const parsed = parseGeocodeResult(place);
            if (!isInsideTamilNadu(lat, lng) || (parsed.state && !/tamil\s*nadu/i.test(parsed.state))) {
              setErrorMsg('Only locations within Tamil Nadu are supported.');
              return;
            }
            setErrorMsg('');
            setPin({ lat, lng });
            setSelectionMethod('places_autocomplete');
            setAddr((prev) => ({
              formattedAddress: place.formatted_address || parsed.formattedAddress || prev.formattedAddress,
              street: parsed.street || prev.street,
              village: parsed.village || prev.village,
              taluk: parsed.taluk || prev.taluk,
              city: parsed.city || prev.city,
              district: parsed.district || prev.district,
              state: parsed.state || 'Tamil Nadu',
              postalCode: parsed.postalCode || prev.postalCode,
            }));
            map.setCenter({ lat, lng });
            map.setZoom(18);
          });
        }
      })
      .catch((err) => {
        if (active) setErrorMsg(err.message || 'Unable to load Google Maps.');
      });
    return () => {
      active = false;
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (mapRef.current) {
      mapRef.current.setMapTypeId(satellite ? 'hybrid' : 'roadmap');
    }
  }, [satellite]);

  async function handleSearch() {
    const q = searchQuery.trim();
    if (!q) return;
    setSearching(true);
    setErrorMsg('');
    try {
      const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;
      if (apiKey) {
        const pRes = await fetch('https://places.googleapis.com/v1/places:searchText', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Goog-Api-Key': apiKey,
            'X-Goog-FieldMask': 'places.displayName,places.formattedAddress,places.location',
          },
          body: JSON.stringify({
            textQuery: /tamil\s*nadu/i.test(q) ? q : `${q}, Tamil Nadu, India`,
            locationRestriction: {
              rectangle: {
                low: { latitude: 8.07, longitude: 76.23 },
                high: { latitude: 13.56, longitude: 80.35 },
              },
            },
            maxResultCount: 1,
          }),
        });
        const pData = await pRes.json();
        const place = pData?.places?.[0];
        if (place?.location?.latitude != null && place?.location?.longitude != null) {
          const lat = place.location.latitude;
          const lng = place.location.longitude;
          if (isInsideTamilNadu(lat, lng)) {
            setSearching(false);
            setPin({ lat, lng });
            setSelectionMethod('places_autocomplete');
            setAddr((prev) => ({
              ...prev,
              formattedAddress: place.formattedAddress || place.displayName?.text || prev.formattedAddress,
            }));
            mapRef.current?.setCenter({ lat, lng });
            mapRef.current?.setZoom(18);
            reverseGeocode(lat, lng);
            return;
          }
        }
      }
      const nomRes = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=1&countrycodes=in&q=${encodeURIComponent(/tamil\s*nadu/i.test(q) ? q : `${q}, Tamil Nadu, India`)}`
      );
      const nomData = await nomRes.json();
      setSearching(false);
      const hit = nomData?.[0];
      if (!hit) {
        setErrorMsg('Location not found in Tamil Nadu. Try another village, street, or PIN.');
        return;
      }
      const lat = Number(hit.lat);
      const lng = Number(hit.lon);
      if (!isInsideTamilNadu(lat, lng)) {
        setErrorMsg('Only locations within Tamil Nadu are supported.');
        return;
      }
      const a = hit.address || {};
      setPin({ lat, lng });
      setSelectionMethod('search');
      setAddr((prev) => ({
        formattedAddress: hit.display_name || prev.formattedAddress,
        street: a.road || a.suburb || a.neighbourhood || prev.street,
        village: a.village || a.hamlet || prev.village,
        taluk: a.county || prev.taluk,
        city: a.city || a.town || a.village || prev.city,
        district: a.state_district || prev.district,
        state: a.state || 'Tamil Nadu',
        postalCode: (a.postcode || '').replace(/\D/g, '').slice(0, 6) || prev.postalCode,
      }));
      mapRef.current?.setCenter({ lat, lng });
      mapRef.current?.setZoom(18);
    } catch {
      setSearching(false);
      setErrorMsg('Location not found in Tamil Nadu. Try another village, street, or PIN.');
    }
  }

  function handleUseCurrentLocation() {
    if (!navigator.geolocation) {
      setErrorMsg('Geolocation is not supported by your browser.');
      return;
    }
    setLocating(true);
    setErrorMsg('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        if (!isInsideTamilNadu(lat, lng)) {
          setErrorMsg('Your current GPS location is outside Tamil Nadu.');
          return;
        }
        setPin({ lat, lng });
        setSelectionMethod('gps');
        mapRef.current?.setCenter({ lat, lng });
        mapRef.current?.setZoom(18);
        reverseGeocode(lat, lng);
      },
      (err) => {
        setLocating(false);
        setErrorMsg(err.code === 1 ? 'GPS permission denied. Move the map or search instead.' : 'GPS unavailable. Move the map to pin.');
      },
      { enableHighAccuracy: true, timeout: 15000 }
    );
  }

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 120, background: 'rgba(0,0,0,0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 12 }}>
      <div style={{ background: '#fff', borderRadius: 16, width: '100%', maxWidth: 680, height: '90vh', display: 'flex', flexDirection: 'column', overflow: 'hidden', boxShadow: '0 20px 50px rgba(0,0,0,0.25)' }}>
        <div style={{ padding: '12px 16px', borderBottom: '1px solid #e5e7eb', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>Choose Delivery Location</h3>
          <button type="button" className="close-btn" onClick={onClose}>×</button>
        </div>

        <div style={{ padding: '10px 14px', borderBottom: '1px solid #e5e7eb', display: 'flex', gap: 8 }}>
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleSearch();
              }
            }}
            placeholder="Search Tamil Nadu village, kovil, hospital, street or PIN..."
            style={{ flex: 1, padding: '10px 12px', borderRadius: 10, border: '1px solid #d1d5db', fontSize: 14 }}
          />
          <button type="button" className="btn btn-primary" onClick={handleSearch} disabled={searching}>
            {searching ? '…' : 'Search'}
          </button>
          <button type="button" className="btn btn-ghost" onClick={() => setSatellite((s) => !s)}>
            {satellite ? '🗺️ Map' : '🛰️ Satellite'}
          </button>
        </div>

        <div style={{ position: 'relative', flex: 1, minHeight: 260 }}>
          <div ref={mapContainerRef} style={{ width: '100%', height: '100%' }} />

          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              left: '50%',
              top: '50%',
              transform: moving ? 'translate(-50%, -120%) scale(1.12)' : 'translate(-50%, -100%) scale(1)',
              transition: 'transform 0.18s ease',
              pointerEvents: 'none',
              zIndex: 500,
              fontSize: 34,
              filter: 'drop-shadow(0 4px 6px rgba(0,0,0,0.35))',
            }}
          >
            📍
          </div>

          <button
            type="button"
            onClick={handleUseCurrentLocation}
            disabled={locating}
            style={{
              position: 'absolute',
              left: 12,
              bottom: 14,
              zIndex: 500,
              background: '#fff',
              color: '#111827',
              border: '1px solid #d1d5db',
              borderRadius: 999,
              padding: '8px 14px',
              fontSize: 13,
              fontWeight: 600,
              boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
              cursor: 'pointer',
            }}
          >
            {locating ? 'Locating…' : '🎯 Use Current GPS'}
          </button>
        </div>

        <div style={{ padding: '12px 16px', background: '#fff', borderTop: '1px solid #e5e7eb', display: 'flex', flexDirection: 'column', gap: 6 }}>
          {errorMsg && <div className="error-banner" style={{ margin: 0 }}>{errorMsg}</div>}
          <div style={{ fontSize: 13, fontWeight: 600, color: '#111827' }}>
            {loadingAddr ? 'Fetching Tamil Nadu address…' : (addr.formattedAddress || 'Move the map to pin your exact location')}
          </div>
          <div style={{ fontSize: 12, color: '#6b7280' }}>
            Coordinates: {pin.lat.toFixed(6)}, {pin.lng.toFixed(6)}
          </div>
          <button
            type="button"
            className="btn btn-primary"
            disabled={Boolean(errorMsg) || !isInsideTamilNadu(pin.lat, pin.lng)}
            style={{ width: '100%', justifyContent: 'center', marginTop: 4 }}
            onClick={() =>
              onConfirm({
                ...addr,
                coordinates: [pin.lng, pin.lat],
                latitude: pin.lat,
                longitude: pin.lng,
                selectionMethod,
                confirmedAt: new Date().toISOString(),
                confirmed: true,
              })
            }
          >
            Confirm Delivery Location
          </button>
        </div>
      </div>
    </div>
  );
}

export default function LocationPicker({ value, onChange }) {
  const [mapOpen, setMapOpen] = useState(false);
  const hasPin = Array.isArray(value?.coordinates) && value.coordinates.length === 2;

  return (
    <section className="address-picker">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <strong>Delivery Address</strong>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setMapOpen(true)}>
          📍 Pin Delivery Location
        </button>
      </div>

      {hasPin && (
        <small style={{ color: 'var(--veg)', fontWeight: 600 }}>
          ✓ Pinned ({Number(value.coordinates[1]).toFixed(5)}, {Number(value.coordinates[0]).toFixed(5)})
        </small>
      )}
      {value.formattedAddress && <small>{value.formattedAddress}</small>}

      <div className="address-fields">
        {Object.entries(fields).map(([key, label]) => (
          <label key={key}>
            {label}
            <input
              required={!optionalFields.has(key)}
              value={value[key] || ''}
              maxLength={key === 'postalCode' ? 6 : 180}
              pattern={key === 'postalCode' ? '[0-9]{6}' : undefined}
              onChange={(e) => onChange({ ...value, [key]: e.target.value })}
            />
          </label>
        ))}
      </div>

      {mapOpen && (
        <GooglePinModal
          initialValue={value}
          onClose={() => setMapOpen(false)}
          onConfirm={(picked) => {
            onChange({ ...value, ...picked });
            setMapOpen(false);
          }}
        />
      )}
    </section>
  );
}

export function hasEntrance(v) {
  return Boolean(v?.confirmed && Array.isArray(v?.coordinates) && v.coordinates.length === 2);
}

export function PinMap({ fix, label = 'Delivery pin' }) {
  const lat = fix?.lat ?? 11.0168;
  const lng = fix?.lng ?? 76.9558;
  return (
    <div className="delivery-pin-map" aria-label={label} style={{ padding: 12, borderRadius: 10, border: '1px solid var(--border)', background: 'var(--surface)' }}>
      📍 {label}: {Number(lat).toFixed(5)}, {Number(lng).toFixed(5)}
    </div>
  );
}

export function ConfirmAddress({ order, done }) {
  const [value, setValue] = useState({ city: order.customerInfo?.city });
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');
  if (!open) return <button type="button" className="btn btn-primary" onClick={() => setOpen(true)}>Pin Delivery Location</button>;
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        try {
          done((await api.confirmDestination(order, value)).order);
          setOpen(false);
        } catch (err) {
          setError(err.message);
        }
      }}
    >
      <LocationPicker value={value} onChange={setValue} />
      {error && <div className="error-banner">{error}</div>}
      <button type="submit" className="btn btn-primary">Confirm Delivery Location</button>
      <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>Cancel</button>
    </form>
  );
}
