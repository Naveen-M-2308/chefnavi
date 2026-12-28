import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { MdLocationOn } from 'react-icons/md';
import { api } from '../api';
import './location.css';

const EntranceMap = lazy(() => import('./EntranceMap'));

// Profile edits and pickup edits are separate saves. A stale form must never
// send its copy of an old pickup point when changing just a name or photo.
export function profileFields(restaurant) {
  const fields = { ...restaurant };
  delete fields.geo;
  delete fields.pickupLocation;
  delete fields.deliveryAvailable;
  return fields;
}

export default function PickupEntrance({ restaurant, admin = false, onSaved }) {
  const section = useRef(null);
  useEffect(() => {
    if (admin) section.current?.scrollIntoView({ block: 'nearest' });
  }, [admin]);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const current = restaurant.pickupLocation;
  const pin = draft || current;
  const fallback = [restaurant.address, restaurant.city].filter(Boolean).join(', ');

  async function save(event) {
    event.preventDefault();
    if (!draft || saving) return;
    setSaving(true);
    setError('');
    try {
      const body = { pickupLocation: draft };
      const updated = admin ? (await api.updateRestaurant(restaurant._id, body)).item :
        (await api.restaurantUpdateProfile(body)).restaurant;
      if (updated?.pickupLocation?.lat !== draft.lat || updated.pickupLocation.lng !== draft.lng) {
        throw new Error('The saved entrance did not match the selected pin. Please retry.');
      }
      onSaved(updated);
      setDraft(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form ref={section} className="admin-card pickup-entrance" onSubmit={save} aria-label="Pickup entrance location">
      <div className="pickup-heading">
        <h4><MdLocationOn aria-hidden="true" /> Pickup entrance location</h4>
        <span role="status">{draft ? 'Unsaved pin' : current ? 'Saved' : 'Delivery unavailable'}</span>
      </div>
      <p>{restaurant.name} · {restaurant.branchCode}</p>
      {pin ? (
        <>
          <output>{pin.lat.toFixed(6)}, {pin.lng.toFixed(6)}</output>
          {draft ? (
            <label>Pickup address for riders
              <input required maxLength={500} value={draft.formattedAddress} disabled={saving}
                onChange={e => setDraft({ ...draft, formattedAddress: e.target.value })} />
            </label>
          ) : <p>{current.formattedAddress || fallback}</p>}
        </>
      ) : <p>Pin the door or gate where riders collect orders. Delivery is paused until you save it.</p>}
      {error && <div role="alert" className="error-banner">{error}</div>}
      <div className="pickup-actions">
        <button type="button" className={pin ? 'btn btn-ghost' : 'btn btn-primary'} disabled={saving}
          onClick={() => setOpen(true)}>{pin ? 'Edit pickup pin' : 'Pin pickup entrance'}</button>
        {draft && <>
          <button type="submit" disabled={saving || !draft.formattedAddress.trim()} className="btn btn-primary">
            {saving ? 'Saving…' : 'Save pickup entrance'}
          </button>
          <button type="button" className="btn btn-ghost" disabled={saving}
            onClick={() => { setDraft(null); setError(''); }}>Cancel</button>
        </>}
      </div>
      {open && <Suspense fallback={<p role="status">Loading map…</p>}>
        <EntranceMap pickup value={{ ...pin, street: pin?.formattedAddress || fallback }}
          onClose={() => setOpen(false)} onConfirm={picked => {
            const [lng, lat] = picked.coordinates || [picked.lng, picked.lat];
            setDraft({ lat, lng, formattedAddress: picked.formattedAddress || fallback });
            setError('');
            setOpen(false);
          }} />
      </Suspense>}
    </form>
  );
}
