import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { MdDeliveryDining, MdHistory, MdPerson, MdWallet, MdMyLocation, MdOutlineNotificationsActive, MdStorefront } from 'react-icons/md';
import { api } from '../api';
import { useRiderLocation } from '../navigation/useRiderLocation';
import { useDeliveryEvents } from '../useDeliveryEvents';
import { PinMap } from './LocationPicker';
import EntranceMap from './EntranceMap';
import { distanceLabel } from '../navigation/routeProgress';
import './delivery.css';

const OrderNavigation = lazy(() => import('./OrderNavigation'));
const activeOrder = order => !['Delivered', 'Cancelled'].includes(order.status);
const isDrop = order => order.status === 'Delivered' ||
  ['Order Picked Up', 'On the Way', 'Arrived at Customer', 'OTP Verified'].includes(order.deliveryStatus);
const tabs = [['deliveries', 'Nearby', MdStorefront], ['active','Active', MdDeliveryDining],
  ['history','History',MdHistory], ['earnings','Earnings',MdWallet], ['profile','Profile',MdPerson]];
let audio;
function enableSound() {
  try {
    audio ||= new AudioContext();
    audio.resume().catch(() => {});
  } catch { /* Some browsers do not provide Web Audio. */ }
}
function ring() {
  if (audio?.state !== 'running') return;
  for (const [tone, delay] of [[650, 0], [880, 0.17]]) {
    const wave = audio.createOscillator();
    const gain = audio.createGain();
    gain.gain.value = 0.08;
    wave.frequency.value = tone;
    wave.connect(gain).connect(audio.destination);
    wave.start(audio.currentTime + delay);
    wave.stop(audio.currentTime + delay + 0.15);
  }
}

function Offer({ item, now, busy, accept, decline, open }) {
  const seconds = Math.max(0, Math.ceil((Date.parse(item.expiresAt) - now) / 1000));
  return <article className="rider-offer">
    <div className="rider-line"><span>New delivery · #{item.orderNumber}</span><b>{seconds}s</b></div>
    <button className="rider-trip" onClick={() => open(item._id)}>
      <span>Pickup · {distanceLabel(item.pickupMeters)}</span>
      <strong>{item.restaurant.name}</strong>
      <small>{item.pickupLocation?.formattedAddress || [item.restaurant.address, item.restaurant.city].filter(Boolean).join(', ')}</small>
      <span>Delivery · {distanceLabel(item.deliveryMeters)}</span>
      <strong>{item.customerInfo.city}</strong>
      <small>Approx. {distanceLabel(item.totalMeters)} total · {item.estimatedMinutes} min · {item.paymentMethod}</small>
      <small>Distances use direct estimates. Road directions open on the map.</small>
    </button>
    <div className="rider-line">
      <button className="rider-secondary" disabled={busy} onClick={() => decline(item)}>Reject</button>
      <button className="rider-primary" disabled={busy || !seconds} onClick={() => accept(item)}>Accept Order · ₹{item.payout}</button>
    </div>
  </article>;
}

function Trips({ list, open, empty }) {
  if (!list.length) return <p className="rider-empty">{empty}</p>;
  return list.map(order => <button key={order._id} className="rider-trip rider-list" onClick={() => open(order._id)}>
    <span>#{order.orderNumber} · {order.status === 'Delivered' ? 'Delivered' : order.deliveryStatus}</span>
    <strong>{isDrop(order) ? order.customerInfo.name : order.restaurant?.name || 'Pickup'}</strong>
    <small>{order.customerInfo.address || order.customerInfo.city} · {order.paymentMethod}</small>
    <b>{order.status === 'Delivered' ? '₹' + (order.payout ?? '—') + ' earned · ' +
      new Date(order.completedAt || order.updatedAt).toLocaleDateString() : 'Open active delivery →'}</b>
    {activeOrder(order) && Date.now() - Date.parse(order.createdAt) > 1800000 && <small>Delayed · over 30 min</small>}
    {order.issues?.at(-1)?.resolution && <small>Support · {order.issues.at(-1).resolution}</small>}
  </button>);
}

export default function DeliveryDashboard({ onClose, onLogout, practice = false }) {
  const [pinOrigin, setPinOrigin] = useState(null);
  const [tab, setTab] = useState('deliveries');
  const [data, setData] = useState(null);
  const [profile, setProfile] = useState(null);
  const [toast, setToast] = useState('');
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [selectedId, setSelectedId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [joining, setJoining] = useState(false);
  const [clock, setClock] = useState(Date.now);
  const [expanded, setExpanded] = useState(false);
  const [alerts, setAlerts] = useState([]);
  const seen = useRef(new Set());
  const openedAssignment = useRef(null);
  const version = useRef(0);
  const writing = useRef(false);
  const toastTimer = useRef(null);
  const orders = data?.orders || [];
  const active = orders.filter(activeOrder);
  const completed = orders.filter(o => o.status === 'Delivered');
  const online = Boolean(data && data.partner.status !== 'Offline');
  const [tryingGps, setTryingGps] = useState(false);
  const manualFix = online && data.partner.locationSource === 'manual' ?
    { ...data.partner.location, timestamp: Date.parse(data.partner.lastFix), source: 'manual' } : null;
  const gps = useRiderLocation(online, load, active[0]?.deliveryStatus, !data || (!!manualFix && !tryingGps));
  const { point, gpsError, syncError } = gps;
  const activePoint = manualFix || point;
  const hasGpsError = manualFix ? '' : gpsError;
  const location = { point: activePoint, gpsError: hasGpsError, syncError, retry: retryGps,
    pin: (origin = activePoint) => { setJoining(false); setPinOrigin(origin || {}); }, manual: !!manualFix };
  const now = clock + (data?.skew || 0);
  const available = online && data.eligible && activePoint && !hasGpsError && !syncError && !active.length ?
    data.availableOrders.filter(o => Date.parse(o.expiresAt) > now) : [];
  const offer = available.find(o => o._id === selectedId);
  const selected = offer || orders.find(o => o._id === selectedId && o.status !== 'Cancelled');
  const metrics = data?.stats;
  useDeliveryEvents(load);
  useEffect(() => {
    const timer = setInterval(() => setClock(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  function open(id) {
    setActionError('');
    setSelectedId(id);
  }
  function notify(msg) {
    clearTimeout(toastTimer.current);
    setToast(msg);
    setAlerts(old => [msg, ...old].slice(0, 20));
    toastTimer.current = setTimeout(() => setToast(''), 3500);
  }

  async function load() {
    if (writing.current) return;
    const request = ++version.current;
    try {
      const res = await api.deliveryDashboard();
      if (request !== version.current) return;
      setError('');
      const received = Date.now();
      setClock(received);
      setData({ ...res, skew: res.serverTime - received });
      if (res.partner.locationSource !== 'manual') setTryingGps(false);
      const unseen = res.availableOrders.filter(item => !seen.current.has(item.offerId));
      if (unseen.length) {
        unseen.forEach(item => seen.current.add(item.offerId));
        ring();
        notify('New pickup · ' + unseen[0].restaurant.name);
        setExpanded(true);
        setTab(current => current === 'profile' ? current : 'deliveries');
      }
      const current = res.orders.find(activeOrder);
      if (current && openedAssignment.current !== current._id) {
        setTab('active');
        open(current._id);
      }
      openedAssignment.current = current?._id || null;
      setProfile(old => old || res.partner);
    } catch (err) {
      if (request === version.current) setError(err.message);
    }
  }

  useEffect(() => {
    load();
    const refresh = () => { if (!document.hidden) load(); };
    const timer = setInterval(refresh, 20000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      version.current++;
      clearInterval(timer);
      clearTimeout(toastTimer.current);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);

  useEffect(() => {
    if (selectedId && !selected) {
      open(null);
      notify('This order is no longer available.');
    }
  }, [selectedId, selected]);

  async function save(action) {
    if (writing.current) return false;
    writing.current = true;
    version.current++;
    setBusy(true);
    setActionError('');
    try {
      await action();
      return true;
    } catch (err) {
      setActionError(err.message);
      return false;
    } finally {
      writing.current = false;
      setBusy(false);
      load();
    }
  }

  function handleSaveProfile(e) {
    e.preventDefault();
    const { name, phone, zone, profileImage, bankDetails } = profile;
    save(async () => {
      const result = await api.deliveryUpdateProfile({ name, phone, zone, profileImage, bankDetails });
      setProfile(result.partner);
      notify('Profile & bank details saved.');
    });
  }

  function setAvailability(goOnline, fix) {
    save(async () => {
      const result = await api.riderStatus(goOnline, fix);
      setData(old => ({ ...old, partner: result.partner, availableOrders: [] }));
      notify(goOnline ? 'Online · Listening for orders.' : 'You are offline.');
    });
  }

  function retryGps() {
    if (manualFix) setTryingGps(true);
    gps.retry();
  }

  useEffect(() => {
    if (!tryingGps || !gpsError) return;
    setTryingGps(false);
    notify('GPS unavailable. Your manual pin is still selected.');
  }, [tryingGps, gpsError]);

  function confirmManualPin(value) {
    const [lng, lat] = value.coordinates || [value.lng, value.lat];
    setPinOrigin(null);
    setJoining(false);
    setTryingGps(false);
    save(async () => {
      const result = await api.riderStatus(true, { source: 'manual', lat, lng });
      setData(old => ({ ...old, partner: result.partner }));
      notify('Manual pin saved. Update it as you move.');
    });
  }

  function toggleAvailability() {
    if (joining) return setJoining(false);
    if (online) return setAvailability(false);
    if (activePoint && !hasGpsError && Math.abs(Date.now() - activePoint.timestamp) < 55000) {
      return setAvailability(true, activePoint);
    }
    setActionError('');
    setJoining(true);
    location.retry();
  }

  useEffect(() => {
    if (!joining) return;
    if (online || gpsError) {
      setJoining(false);
      return;
    }
    if (!busy && point && Math.abs(Date.now() - point.timestamp) < 55000) {
      setJoining(false);
      setAvailability(true, point);
    }
  }, [joining, online, gpsError, point, busy]);

  // Never change availability from a callback that arrives long after a permission prompt.
  useEffect(() => {
    if (!joining) return;
    const timeout = setTimeout(() => setJoining(false), 30000);
    return () => clearTimeout(timeout);
  }, [joining]);

  function accept(item) {
    return save(async () => {
      const { order } = await api.deliveryAcceptOrder(item._id);
      openedAssignment.current = order._id;
      setData(old => ({ ...old, orders: [order, ...old.orders], availableOrders: [] }));
      setTab('active');
      open(order._id);
      notify('Accepted #' + order.orderNumber);
    });
  }

  function requestDestination() {
    return save(async () => {
      const { order } = await api.requestDestination(selected._id);
      setData(old => ({ ...old, orders: old.orders.map(item => item._id === order._id ?
        { ...order, restaurant: item.restaurant } : item) }));
    });
  }

  function advance(nextStatus, details = {}) {
    return save(async () => {
      const { order } = await api.deliveryUpdateOrder(selected._id, nextStatus, details);
      setData(old => ({
        ...old, orders: old.orders.map(item => item._id === order._id ?
          { ...item, ...order, restaurant: item.restaurant } : item),
      }));
      if (nextStatus === 'Delivered') {
        open(null);
        notify('Delivered #' + order.orderNumber + ' · ₹' + order.payout + ' earned');
      }
    });
  }

  function reject() {
    const reason = window.prompt('Why are you rejecting this delivery?')?.trim();
    if (!reason) return;
    save(async () => {
      await api.deliveryRejectOrder(selected._id, reason);
      setData(old => ({ ...old, orders: old.orders.filter(item => item._id !== selected._id) }));
      open(null);
      notify('Order returned to available riders.');
    });
  }

  function decline(order) {
    save(async () => { await api.decline(order._id); open(null); });
  }
  function report() {
    const reason = window.prompt('Describe the delivery problem for support.')?.trim();
    if (!reason) return;
    save(async () => {
      await api.reportIssue(selected._id, reason);
      notify('Issue sent to admin.');
      open(null);
    });
  }
  async function leave(action) {
    if (online && !active.length) {
      try { await api.riderStatus(false); }
      catch (err) { setError(err.message); return; }
    }
    action();
  }
  const drag = useRef(null);
  return (
    <main className="rider" onPointerDown={enableSound}>
      <header className="rider-head">
        <div><b>CHEFNAVI</b><span>{practice ? 'Test ride · No payment' : 'Delivery partner'}</span></div>
        <button aria-label="Notifications" className="bell" onClick={() => setTab('alerts')}><MdOutlineNotificationsActive />{alerts.length}</button>
        <button type="button" className={'rider-switch' + (online ? ' on' : '')} role="switch" aria-checked={online}
          disabled={!data || busy || Boolean(active.length && online)} onClick={toggleAvailability}>
          <i /> {online ? 'Online' : joining ? 'Cancel' : 'Go online'}
        </button>
      </header>
      <section className="rider-map">
        {activePoint ? <PinMap fix={activePoint} accuracy={activePoint.accuracy} /> :
          <div className="rider-location-help">
            <div>
              <MdMyLocation aria-hidden="true" />
              <h2>{gpsError ? 'Location needed' : 'Finding your location…'}</h2>
              {gpsError ? <>
                <p>Turn on device location and allow this site to use your location in browser settings.</p>
                <p>On a laptop, enable Wi-Fi for a better reading. For delivery, use a phone with precise location enabled.</p>
              </> : <p>{joining ? 'You’ll go online once your location is confirmed.' :
                'Allow location access to see your position on the map.'}</p>}
            </div>
          </div>}
        <div className="gps-status" role="status">
          <MdMyLocation />
          <span>{hasGpsError || syncError || (activePoint ? (manualFix ? 'Manual pin · ' : 'GPS ±' + Math.ceil(activePoint.accuracy) + ' m · ') +
            new Date(activePoint.timestamp).toLocaleTimeString() : joining ? 'Checking GPS to go online…' : 'Waiting for GPS…')}</span>
          <button onClick={retryGps}>{manualFix ? 'Use GPS' : gpsError || syncError ? 'Retry' : 'Refresh'}</button>
        </div>
      </section>
      <aside className={'rider-sheet' + (expanded ? ' expanded' : '') + (tab === 'deliveries' && available.length ? ' incoming' : '')}>
        <button className="rider-drag" aria-label="Resize dashboard" aria-expanded={expanded}
          onPointerDown={e => { drag.current = e.clientY; e.currentTarget.setPointerCapture(e.pointerId); }}
          onPointerUp={e => { const diff = e.clientY - drag.current; setExpanded(Math.abs(diff) < 10 ? !expanded : diff < 0); }}
          onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') setExpanded(!expanded); }}><i /></button>
        <div className="rider-inner">
          {toast && <div className="rider-alert" role="status">{toast}</div>}
          {(error || actionError) && <div role="alert" className="error-banner">{actionError || error} <button onClick={load}>Retry</button></div>}
          {!data ? <div className="rider-skeleton" aria-label="Loading deliveries" /> : <>
            <div className="rider-line"><h1>{tab === 'deliveries' ? 'Hi, ' + data.partner.name.split(' ')[0] :
              tab === 'alerts' ? 'Notifications' : tabs.find(item => item[0] === tab)[1]}</h1>
              <small>{data.config?.radiusKm > 0 ? data.config.radiusKm + ' km radius' : 'All delivery zones'}</small>
            </div>
            {['deliveries','earnings'].includes(tab) && <div className="rider-kpis">
              <span>Today’s earnings<b>₹{metrics.todayEarnings}</b></span>
              <span>Delivered today<b>{metrics.todayCount}</b></span>
            </div>}
            {tab === 'deliveries' && <>
              {active.length > 0 && <Trips list={active} open={open} />}
              <div className="manual-origin">
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => location.pin()} disabled={busy}>
                  {manualFix ? 'Update my pin' : 'Pin my location manually'}
                </button>
                {manualFix && <small>{!active.length && !data.eligible ? 'Confirm your pin again to receive orders.' :
                  'Use GPS for live tracking. Confirm your pin every 15 min for new offers.'}</small>}
              </div>
              <h2>Available orders · Self-accept</h2>
              {available.map(item => <Offer key={item.offerId} {...{ item, now, busy, accept, decline, open }} />)}
              {!available.length && <p className="rider-empty">{active.length ? 'Complete your current delivery to receive more orders.' :
                joining ? 'Waiting for a fresh location to go online.' :
                !online ? hasGpsError ? 'Pin your location to go online, or retry GPS.' :
                  'Go online to receive nearby orders.' : !activePoint || !data.eligible ?
                  manualFix ? 'Waiting for a current pin.' : 'Waiting for a recent GPS fix.' : data.config?.radiusKm > 0 ? 'Listening for orders ready for pickup within ' + data.config.radiusKm + ' km.' : 'Listening for orders ready for pickup.'}</p>}
            </>}
            {tab === 'active' && <Trips open={open} list={active} empty="Your accepted deliveries will appear here." />}
            {tab === 'history' && <Trips open={open} list={completed} empty="No completed deliveries yet." />}
            {tab === 'alerts' && (alerts.length ? alerts.map((alert, i) => <p className="rider-alert" key={i}>{alert}</p>) :
              <p className="rider-empty">No new notifications this session.</p>)}
            {tab === 'earnings' && <>
              <div className="rider-kpis">
                <span>Total earnings<b>₹{metrics.earnings}</b></span><span>Completed<b>{metrics.completedCount}</b></span>
                <span>Distance recorded<b>{metrics.distanceKm.toFixed(1)} km</b></span>
                <span>Acceptance rate<b>{metrics.acceptanceRate == null ? '—' : metrics.acceptanceRate + '%'}</b></span>
              </div>
              {data.partner.adjustments?.map(a => <p key={a._id}>{a.reason} · ₹{a.amount}</p>)}
              <Trips open={open} list={completed} empty="Your payouts will appear here." />
            </>}
            {tab === 'profile' && profile && <>
              <div className="rider-line">
                {profile.profileImage && <img src={profile.profileImage} alt="" />}
                <span>{profile.vehicleType} · {profile.vehicleNumber}</span>
              </div>
              {practice ? <p className="rider-empty">Temporary test account. No real orders, payments or bank details.</p> :
              <form className="admin-card admin-form-grid" onSubmit={handleSaveProfile}>
            <h4 style={{ gridColumn: '1 / -1', margin: 0 }}>Rider Profile & Bank Account</h4>
            <input required placeholder="Full Name" value={profile.name || ''} onChange={(e) => setProfile({ ...profile, name: e.target.value })} />
            <input required placeholder="Phone" value={profile.phone || ''} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} />
            <input placeholder="Zone" value={profile.zone || ''} onChange={(e) => setProfile({ ...profile, zone: e.target.value })} />

            <input placeholder="Account Holder Name" value={profile.bankDetails?.accountHolder || ''} onChange={(e) => setProfile({ ...profile, bankDetails: { ...profile.bankDetails, accountHolder: e.target.value } })} />
            <input placeholder="Bank Account Number" value={profile.bankDetails?.accountNumber || ''} onChange={(e) => setProfile({ ...profile, bankDetails: { ...profile.bankDetails, accountNumber: e.target.value } })} />
            <input placeholder="IFSC Code" value={profile.bankDetails?.ifscCode || ''} onChange={(e) => setProfile({ ...profile, bankDetails: { ...profile.bankDetails, ifscCode: e.target.value } })} />
            <input placeholder="Bank Name" value={profile.bankDetails?.bankName || ''} onChange={(e) => setProfile({ ...profile, bankDetails: { ...profile.bankDetails, bankName: e.target.value } })} />
            <button type="submit" className="btn btn-primary">Save Details</button>
          </form>}
              <div className="rider-line">
                {!practice && <button className="rider-secondary" onClick={() => leave(onClose)}>Storefront</button>}
                <button className="rider-secondary" onClick={() => leave(onLogout)}>Sign out</button>
              </div>
            </>}
          </>}
        </div>
      </aside>
      <nav className="rider-tabs">{tabs.map(([key,title,Icon]) => <button key={key} aria-pressed={tab === key}
        onClick={() => { setTab(key); setExpanded(key !== 'deliveries'); }}><Icon />{title}</button>)}</nav>
      {pinOrigin && <EntranceMap rider online={online} value={pinOrigin}
        onConfirm={confirmManualPin} onClose={() => setPinOrigin(null)} />}
      {selected && (
        <Suspense fallback={<div className="overlay center" role="status">Opening order…</div>}>
          <OrderNavigation key={selected._id + (isDrop(selected) ? '-delivery' : '-pickup')}
            order={selected} drop={isDrop(selected)} available={Boolean(offer)} location={location} practice={practice}
            onClose={() => open(null)} onAccept={() => accept(selected)} onAdvance={advance} onRequestPin={requestDestination}
            onReject={() => offer ? decline(offer) : reject()} onReport={report} busy={busy} error={actionError} />
        </Suspense>
      )}
    </main>
  );
}
