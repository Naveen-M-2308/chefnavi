import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { api } from '../api';
import { PinMap, ConfirmAddress } from './LocationPicker';
import { useDeliveryEvents } from '../useDeliveryEvents';
import { distanceLabel } from '../navigation/routeProgress';

const Fleet = lazy(() => import('../tracking/Trip').then(m => ({ default: m.Fleet })));

export default function DispatchPanel({ refresh }) {
  const [data, setData] = useState(null);
  const [config, setConfig] = useState(null);
  const [riderId, setRiderId] = useState('');
  const [candidates, setCandidates] = useState({});
  const [message, setMessage] = useState('');
  const version = useRef(0);
  async function load() {
    const id = ++version.current;
    try {
      const state = await api.dispatch();
      if (version.current !== id) return;
      setData(state);
      setConfig(old => old || state.config);
    } catch (err) { setMessage(err.message); }
  }
  const lastGps = useRef(0);
  useDeliveryEvents(({ kind }) => {
    if (kind === 'gps' && Date.now() - lastGps.current < 5000) return;
    lastGps.current = Date.now();
    load();
  });
  useEffect(() => {
    load();
    const timer = setInterval(load, 25000);
    return () => { clearInterval(timer); version.current++; };
  }, []);
  async function run(action, success) {
    try {
      await action();
      setMessage(success);
      setCandidates({});
      load();
      refresh();
    } catch (err) { setMessage(err.message); }
  }
  const rider = data?.riders.find(item => item._id === riderId);
  if (!data) return <p>{message || 'Loading live deliveries…'}</p>;
  return (
    <section className="admin-card" style={{ marginBottom: 18 }}>
      <h3>Dispatch and monitoring</h3>
      <Suspense fallback={<p>Loading rider map…</p>}>
        <Fleet active={data.orders.length} cache={data.cache} sockets={data.sockets} pings={data.pings || []}
          riders={data.riders.filter(r => r.approved && Number.isFinite(r.location?.lat) && Number.isFinite(r.location?.lng))
            .map(r => ({ id: r._id, name: r.name, heading: r.heading, ...r.location }))} />
      </Suspense>
      {message && <p role="status" className="rider-alert">{message}</p>}
      <form className="admin-form-grid" onSubmit={event => {
        event.preventDefault();
        run(() => api.configure(config), 'Settings saved for new offers.');
      }}>
        {Object.entries({ radiusKm: 'Pickup radius (km, 0 = all)', countdown: 'Offer time (s)', payout: 'Payout (₹)' }).map(([key,label]) =>
          <label key={key}>{label}<br /><input type="number" required min={key === 'radiusKm' ? 0 : key === 'countdown' ? 5 : 0}
            step={key === 'radiusKm' ? 0.1 : 1} value={config[key]} onChange={e => setConfig({ ...config, [key]: Number(e.target.value) })} /></label>)}
        <button className="btn btn-primary">Save settings</button>
      </form>
      <h4 style={{ marginTop: 20 }}>Rider performance</h4>
      <div className="table-wrap" style={{ overflowX: 'auto' }}>
        <table className="admin-table">
          <thead><tr>{['Rider','Availability','Trips today','Total km','Accepted','Balance','Actions'].map(h => <th key={h}>{h}</th>)}</tr></thead>
          <tbody>{data.riders.map(r => <tr key={r._id}>
            <td>{r.name}</td>
            <td>{!r.approved ? 'Not approved' : r.status === 'Offline' ? 'Offline' :
              !r.geo ? 'Location expired' : r.locationSource === 'manual' ? r.status + ' · Manual pin' : r.status}</td>
            <td>{r.stats.todayCount}</td><td>{r.stats.distanceKm.toFixed(1)}</td>
            <td>{r.stats.acceptanceRate == null ? '—' : r.stats.acceptanceRate + '%'}</td>
            <td>₹{r.earnings}</td>
            <td>
              {r.lastFix && r.status !== 'Offline' && <button className="btn btn-ghost btn-sm" onClick={() => setRiderId(r._id)}>Map</button>}
              {r.approved && <button className="btn btn-ghost btn-sm" onClick={() => {
                const amount = Number(window.prompt('Balance adjustment in rupees. Use a negative value for a debit.'));
                if (!amount) return;
                const reason = window.prompt('Reason for this adjustment');
                if (reason) run(() => api.adjust(r._id, amount, reason), 'Payout adjusted.');
              }}>Adjust</button>}
            </td>
          </tr>)}</tbody>
        </table>
      </div>
      {rider && rider.status !== 'Offline' && <>
        <p>{rider.name} · {rider.locationSource === 'manual' ? 'Manual pin' : 'GPS'} at {new Date(rider.lastFix).toLocaleString()}</p>
        <PinMap fix={rider.location} accuracy={rider.geo?.accuracy} label={rider.name} />
      </>}
      <h4 style={{ marginTop: 20 }}>Active orders · {data.orders.length}</h4>
      {data.orders.map(o => {
        const missing = o.needsConfirmation ?? (!o.deliveryLocation?.coordinates && !Number.isFinite(o.customerLocation?.lat));
        const open = o.issues?.filter(i => !i.resolvedAt);
        return <article className="order-card" key={o._id}>
          <b>#{o.orderNumber} · {o.restaurant?.name}</b>
          <p>{o.status} · {o.deliveryStatus} · {o.deliveryPartner?.name || 'Unassigned'}</p>
          {open?.length > 0 && <div className="error-banner">
            {open.map(issue => <p key={issue._id}>{issue.reason}</p>)}
            <button className="btn btn-ghost btn-sm" onClick={() => {
              const text = window.prompt('Describe the resolution');
              if (text) run(() => api.resolve(o._id, text), 'Issue resolved.');
            }}>Resolve issue</button>
          </div>}
          {missing && <><p>Confirm with customer · {o.customerInfo.address}</p><ConfirmAddress order={o} done={load} /></>}
          {!o.pickupLocation?.coordinates && <p>Restaurant pickup pin required. Ask the kitchen to save its entrance.</p>}
          {!missing && o.pickupLocation?.coordinates && !o.deliveryPartner?.partnerId && o.status === 'Out for Delivery' &&
            <button className="btn btn-ghost btn-sm" onClick={async () => {
              try {
                const { riders } = await api.nearbyRiders(o._id);
                setCandidates(old => ({ ...old, [o._id]: riders }));
              } catch (err) { setMessage(err.message); }
            }}>Find nearby riders</button>}
          {candidates[o._id]?.length === 0 && <span>No eligible riders in range.</span>}
          {candidates[o._id]?.map(r => <button key={r._id} className="btn btn-primary btn-sm"
            onClick={() => run(() => api.adminUpdateOrder(o._id, { deliveryPartner: { partnerId: r._id } }), 'Rider assigned.')}>
            Assign {r.name} · {distanceLabel(r.pickupMeters)}
          </button>)}
        </article>;
      })}
    </section>
  );
}
