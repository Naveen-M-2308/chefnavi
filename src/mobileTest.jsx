import { createRoot } from 'react-dom/client';
import { useEffect, useRef, useState } from 'react';
import { MdDeliveryDining, MdLocationOn, MdStorefront, MdMyLocation } from 'react-icons/md';
import L from 'leaflet';
import { api } from './api';
import DeliveryDashboard from './components/DeliveryDashboard';
import { tileUrl } from './navigation/openRouting';
import './mobileTest.css';

async function call(path, data) {
  const r = await fetch(path, data ? {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data),
  } : {});
  const result = await r.json().catch(() => null);
  if (!r.ok || !result) throw new Error(result?.message || 'Open the original private link again.');
  return result;
}

function Brand() {
  return <header><b>CHEFNAVI</b><span>Practice delivery</span></header>;
}

function Rider() {
  const [signed, setSigned] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  function leave() {
    api.logout().catch(() => {});
    setSigned(false);
  }
  useEffect(() => {
    api.me().then(() => setSigned(true)).catch(() => {});
    window.addEventListener('session-expired', leave);
    return () => window.removeEventListener('session-expired', leave);
  }, []);
  if (signed) return <DeliveryDashboard practice onLogout={leave} />;
  async function login() {
    setBusy(true);
    setError('');
    try {
      await call('/ride-login', {});
      setSigned(true);
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  return <main className="practice login">
    <Brand />
    <article>
      <div className="ride-art" aria-hidden="true"><MdDeliveryDining /><span/><MdLocationOn /></div>
      <h1>Take a test ride</h1>
      <p>Allow precise location and tap <b>Go online</b>. Open the separate order link to set both stops and get the two handoff codes.</p>
      <button className="send" onClick={login} disabled={busy}>{busy ? 'Signing in…' : 'Sign in as test rider'}</button>
      {error && <p role="alert">{error}</p>}
      <small>This session uses real GPS. The test desk can see your position while online. Directions use OpenStreetMap and Valhalla. No real payment or payout.</small>
    </article>
  </main>;
}

function TripMap({ location, pickup, drop, choose }) {
  const ref = useRef(null);
  const canvas = useRef(null);
  const select = useRef();
  select.current = choose;
  useEffect(() => {
    const m = L.map(canvas.current, { attributionControl: false }).setView(location, 16);
    ref.current = m;
    L.control.attribution({ prefix: false }).addTo(m);
    L.tileLayer(tileUrl, { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(m);
    m.on('click', e => select.current?.({ lat: e.latlng.lat, lng: e.latlng.lng }));
    const resize = new ResizeObserver(() => m.invalidateSize());
    resize.observe(canvas.current);
    return () => { resize.disconnect(); m.remove(); };
  }, []);
  useEffect(() => {
    const markers = L.layerGroup().addTo(ref.current);
    for (const [point, title, color] of [[location, 'Rider','#1d63e4'],[pickup, 'Pickup','#d8490e'],[drop, 'Drop','#006657']]) {
      if (point) L.circleMarker(point, { color: 'white', weight: 3, radius: 10, fillColor: color, fillOpacity: 1, interactive: false })
        .bindTooltip(title, { permanent: true, direction: 'top', offset: [0,-8] }).addTo(markers);
    }
    return () => markers.remove();
  }, [location.lat, location.lng, pickup?.lat, pickup?.lng, drop?.lat, drop?.lng]);
  return <div className="field-view"><div className="trip-map" ref={canvas} />
    <button aria-label="Center on rider" onClick={() => ref.current.setView(location, 16)}><MdMyLocation /></button>
  </div>;
}

const unpack = pair => pair && { lat: pair[1], lng: pair[0] };
function Desk() {
  const [state, setState] = useState({});
  const [pins, setPins] = useState({});
  const [next, setNext] = useState('pickup');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [lost, setLost] = useState(false);
  const { order, online, location } = state;
  const active = order && !order.completed;
  useEffect(() => {
    let closed = false;
    let timer;
    const poll = async () => {
      try {
        const result = await call('/field/state');
        if (!closed) { setState(result); setLost(false); }
      } catch { if (!closed) setLost(true); }
      if (!closed) timer = setTimeout(poll, 2200);
    };
    poll();
    return () => { closed = true; clearTimeout(timer); };
  }, []);
  const action = async path => {
    setBusy(true);
    setError('');
    try {
      await call('/field/' + path, pins);
      setState(await call('/field/state'));
      setPins({});
      setNext('pickup');
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };
  const code = order?.deliveryCode || order?.pickupCode;
  function choose(fix) {
    setPins(old => ({ ...old, [next]: fix }));
    if (next === 'pickup') setNext('drop');
    setError('');
  }
  return <main className="practice desk">
    <Brand />
    <div className="desk-body">
      <article>
        <div className={online ? 'signal online' : 'signal'}>{lost ? 'Reconnecting…' : online ? 'Rider online' : 'Waiting for rider GPS'}</div>
        <h1>{active ? order.stage === 'Pending Assignment' ? 'Offer sent' : order.stage : 'Set the two stops'}</h1>
        {order?.completed && <p role="status">Delivered #{order.number}. Test earnings ₹{state.earnings}.</p>}
        {!online && <p>On the phone, sign in as test rider, allow precise location and tap <b>Go online</b>. Keep that page open.</p>}
        {active ? <>
          <p>Order #{order.number}</p>
          {order.canResend ? <button className="send" disabled={busy || !online} onClick={() => action('send')}>Resend offer</button> :
            !order.assigned && <p>Accept on the rider phone within 30 seconds. You can resend here after the offer expires.</p>}
          {code && <section aria-live="polite" className="handoff">
            <b>{order.deliveryCode ? 'Customer delivery OTP' : 'Restaurant pickup OTP'}</b>
            <output>{code}</output>
            <small>Enter on the rider phone after tapping Arrived.</small>
          </section>}
          {(order.canRefresh || order.stage === 'Reached Restaurant') &&
            <button className="send" disabled={busy} onClick={() => action('refresh')}>Refresh code</button>}
          {order.stage === 'Order Picked Up' && <p>Start the customer route to get the delivery code.</p>}
          {order.stage === 'OTP Verified' && <p>Confirm the simulated payment and tap Complete Delivery on the phone.</p>}
        </> : online && <>
          <p>Tap the map once for the kitchen, then once for the customer. Pick locations on nearby roads, at least 25 m apart.</p>
          <div className="stop-buttons">
            {['pickup','drop'].map(key => <button key={key} aria-pressed={key === next} onClick={() => setNext(key)}>
              {key === 'pickup' ? <MdStorefront /> : <MdLocationOn />}{key === 'pickup' ? 'Pickup' : 'Drop'} {pins[key] && '✓'}
            </button>)}
          </div>
          <button className="send" disabled={!pins.drop || !pins.pickup || busy} onClick={() => action('send')}>Send test order</button>
        </>}
        {error && <p role="alert">{error}</p>}
        <small>Test orders only. No cash to collect.</small>
      </article>
      {location ? <TripMap location={location} pickup={active ? unpack(order.pickup) : pins.pickup}
        drop={active ? unpack(order.drop) : pins.drop} choose={!active ? choose : null} /> :
        <div className="field-wait"><MdDeliveryDining /><span>Rider location will appear here</span></div>}
    </div>
  </main>;
}
createRoot(document.getElementById('root')).render(location.pathname === '/desk' ? <Desk /> : <Rider />);
