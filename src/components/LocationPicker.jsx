import { lazy, Suspense, useState } from 'react';
import { api } from '../api';
export { PinMap } from './EntranceMap';

const EntranceMap = lazy(() => import('./EntranceMap'));

const fields = {
  houseNumber: 'Door / House No. (optional)',
  floorNumber: 'Floor / Flat (optional)',
  buildingName: 'Building / Apartment (optional)',
  street: 'Street / Road',
  village: 'Village / Area (optional)',
  city: 'Town / City',
  district: 'District',
  state: 'State',
  postalCode: 'PIN Code (6 digits)',
  landmark: 'Landmark (optional)',
  deliveryInstructions: 'Delivery Instructions (optional)',
};

const optionalFields = new Set(['houseNumber', 'floorNumber', 'buildingName', 'village', 'district', 'state', 'landmark', 'deliveryInstructions']);

export default function LocationPicker({ value, onChange }) {
  const [mapOpen, setMapOpen] = useState(false);
  const hasPin = Array.isArray(value?.coordinates) && value.coordinates.length === 2;

  return (
    <section className="address-picker">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <strong>Delivery Address</strong>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setMapOpen(true)}>
          Pin Delivery Location
        </button>
      </div>

      {hasPin && (
        <small className="pin-confirmed" style={{ color: 'var(--veg)', fontWeight: 600 }}>
          ✓ Pinned ({Number(value.coordinates[1]).toFixed(5)}, {Number(value.coordinates[0]).toFixed(5)})
        </small>
      )}
      {value.formattedAddress && <small>{value.formattedAddress}</small>}

      <div className="address-fields">
        {Object.entries(fields).map(([key, label]) => (
          <label key={key}>
            {label}
            <input
              name={key}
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
        <Suspense fallback={null}>
          <EntranceMap
            value={value}
            onClose={() => setMapOpen(false)}
            onConfirm={(picked) => {
              onChange({ ...value, ...picked });
              setMapOpen(false);
            }}
          />
        </Suspense>
      )}
    </section>
  );
}

export function hasEntrance(v) {
  return Boolean(v?.confirmed && Array.isArray(v?.coordinates) && v.coordinates.length === 2);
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
