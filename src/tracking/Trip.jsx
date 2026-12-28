import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MdPlayArrow, MdPause, MdReplay, MdMyLocation } from 'react-icons/md';
import './trip.css';

export const valid = p => Number.isFinite(p?.lat) && Number.isFinite(p?.lng);
const pair = p => [p.lat, p.lng];
const clock = at => new Date(at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
export function distanceLabel(meters) {
  return meters >= 1000 ? (meters/1000).toFixed(1) + ' km' : Math.round(meters) + ' m';
}
const stages = {
  placed:'Order placed', accepted:'Kitchen accepted', preparing:'Preparing food', heading_to_restaurant:'Rider heading to pickup',
  arrived_at_restaurant:'Rider at the restaurant', picked_up:'Order picked up', on_the_way:'On the way to you',
  arriving:'Arriving nearby', delivered:'Delivered', order_placed:'Order placed', restaurant_accepted:'Kitchen accepted',
  rider_going_to_restaurant:'Rider heading to pickup', ready_for_pickup:'Ready for pickup', rider_assigned:'Rider assigned',
  out_for_delivery:'On the way to you', arrived_at_customer:'Rider at your entrance', otp_verified:'Delivery verified',
};
export const stageLabel = value => stages[value?.toLowerCase()] || value?.replaceAll('_', ' ').toLowerCase();
export function Journey({ events = [] }) {
  return <ol className="trip-log" aria-label="Order timeline">{events.map(({stage,at},i) =>
    <li key={i}><span>{stageLabel(stage)}</span><time dateTime={new Date(at).toISOString()}>{clock(at)}</time></li>)}</ol>;
}

const arrow = L.divIcon({ className: 'trip-rider', iconSize: [34,34], html: '<i></i>' });
function moveRider(record, p, duration) {
  cancelAnimationFrame(record.frame);
  const from = record.marker.getLatLng(), angle = record.angle, target = p.heading || 0;
  const turn = (target - angle + 540) % 360 - 180;
  const start = performance.now();
  function frame(time) {
    const progress = duration ? Math.min(1, (time - start) / duration) : 1;
    record.angle = (angle + progress * turn + 360) % 360;
    record.marker.setLatLng([from.lat + progress * (p.lat - from.lat), from.lng + progress * (p.lng - from.lng)]);
    const icon = record.marker.getElement()?.firstChild;
    if (icon) icon.style.transform = 'rotate(' + record.angle + 'deg)';
    if (progress < 1) record.frame = requestAnimationFrame(frame);
  }
  frame(start);
}

export function TripMap({ pickup, drop, fix, riders, path = [], trail = [], estimated, center, select, scope = 'trip', duration = 850 }) {
  const root = useRef(null);
  const state = useRef({});
  const onPoint = useRef(select);
  onPoint.current = select;
  useEffect(() => {
    const map = L.map(root.current, { scrollWheelZoom: false, zoomControl: false, attributionControl: true });
    L.control.zoom({ position:'topright' }).addTo(map);
    map.setView(center || pickup || drop || [11.0168,76.9558], 14);
    L.tileLayer(import.meta.env.VITE_TILE_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom:20, maxNativeZoom:19, attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(map);
    map.on('click',e=>onPoint.current?.({ lat:e.latlng.lat,lng:e.latlng.lng }));
    const pins = L.layerGroup().addTo(map);
    const route = L.polyline([], { color:'#0669c8', weight:5, opacity:0.88 }).addTo(map);
    const history = L.polyline([], { color:'#9f3414', dashArray:'5 7', weight:4 }).addTo(map);
    const markers = new Map();
    state.current = { map,pins,route,history,markers };
    const observer = new ResizeObserver(()=>map.invalidateSize());
    observer.observe(root.current);
    return () => {
      observer.disconnect();
      markers.forEach(record=>cancelAnimationFrame(record.frame));
      map.remove();
    };
  }, []);
  useEffect(() => {
    const { map, pins, route, history, markers } = state.current;
    pins.clearLayers();
    const bounds = [];
    function endpoint(pt, label, kind, symbol) {
      if (!valid(pt)) return;
      const icon = L.divIcon({ className:'trip-stop ' + kind, html:'<b>' + symbol + '</b>', iconSize:[30,30], iconAnchor:[15,15] });
      const marker = L.marker(pt,{ icon,title:label,draggable:!!select && kind === 'drop' }).addTo(pins);
      marker.on('dragend',()=>onPoint.current?.(marker.getLatLng()));
      bounds.push(pt);
    }
    endpoint(pickup,'Restaurant pickup','pickup','P');
    endpoint(drop,'Delivery entrance','drop','D');
    route.setLatLngs(path.filter(valid).map(pair)).setStyle({ dashArray: estimated ? '4 8' : null });
    history.setLatLngs(trail.filter(valid).map(pair));
    const visible = (riders || (fix ? [fix] : [])).filter(valid);
    const ids = new Set();
    for (const p of visible) {
      const id = p.id || 'current';
      ids.add(id);
      let entry = markers.get(id);
      if (!entry) {
        const marker = L.marker(p,{ icon:arrow,title:p.name || 'Delivery partner',zIndexOffset:300 }).addTo(map);
        if (p.name) {
          const label = document.createElement('span');
          label.textContent = p.name;
          marker.bindTooltip(label);
        }
        entry = { marker, angle:p.heading || 0 };
        markers.set(id,entry);
      }
      const tag = [p.lat,p.lng,p.heading].join(',');
      if (entry.tag !== tag) {
        moveRider(entry,p,entry.tag && !window.matchMedia('(prefers-reduced-motion: reduce)').matches ? duration : 0);
        entry.tag = tag;
      }
      bounds.push(p);
    }
    for (const [id,r] of markers) if (!ids.has(id)) {
      cancelAnimationFrame(r.frame);
      r.marker.remove();
      markers.delete(id);
    }
    if (trail.length) bounds.push(...trail.filter(valid));
    if (path.length) bounds.push(...path.filter(valid));
    const token = [scope,!!drop,!!pickup,!!path.length,...ids].join('/');
    const fit = () => {
      if (bounds.length > 1) map.fitBounds(L.latLngBounds(bounds.map(pair)), { padding:[38,38],maxZoom:17,animate:false });
      else if (bounds[0] || center) map.setView(bounds[0] || center, bounds[0] ? 16 : 14, { animate:false });
    };
    state.current.fit = fit;
    if (state.current.token !== token) fit();
    else if (select && drop && !map.getBounds().pad(-0.1).contains(drop)) map.setView(drop,17);
    state.current.token = token;
  }, [scope,pickup,drop,fix,riders,trail,path,estimated,center,select,duration]);
  return <div className="trip-canvas">
    <div ref={root} className="trip-map-host" aria-label={select ? 'Tap the delivery entrance' : 'Delivery map'} />
    <button type="button" className="trip-fit" onClick={()=>state.current.fit?.()} aria-label="Fit map"><MdMyLocation /></button>
  </div>;
}

export function Replay({ points, pickup, drop }) {
  const [index,setIndex] = useState(0);
  const [playing,setPlaying] = useState(false);
  const last = points.length - 1;
  const interval = Math.max(50, Math.min(700, 20000 / points.length));
  useEffect(() => {
    if (!playing) return;
    if (index >= last) { setPlaying(false); return; }
    const timer = setTimeout(()=>setIndex(i=>Math.min(i+1,last)),interval);
    return ()=>clearTimeout(timer);
  },[playing,index,last,interval]);
  if (!points.length) return <p>No recorded GPS points for this trip.</p>;
  const current = points[Math.min(last,index)];
  return <section className="trip-replay">
    <TripMap pickup={pickup} drop={drop} fix={current} trail={points.slice(0,index+1)} duration={interval} />
    <div className="trip-controls">
      <button type="button" onClick={()=>{ if (index===last) setIndex(0); setPlaying(!playing); }}>
        {playing ? <MdPause/> : index===last ? <MdReplay/> : <MdPlayArrow/>}{playing ? 'Pause' : 'Replay'}</button>
      <input type="range" aria-label="Trip position" min="0" max={last} value={index} onChange={e=>{setPlaying(false);setIndex(+e.target.value);}} />
      <time>{clock(current.at)}</time>
    </div>
    <small>{current.phase === 'pickup' ? 'Pickup' : 'Delivery'} · {index+1} of {points.length} fixes · {Math.round(current.speedKmh || 0)} km/h</small>
  </section>;
}

export function OrderHistory({ order }) {
  const events = order.timeline?.filter(e => e.stage && Number.isFinite(Date.parse(e.at))) || [];
  return <>
    {order.status === 'Delivered' && order.trail?.length > 0 &&
      <section><h4>Delivery replay</h4>
        <Replay points={order.trail} drop={order.customerLocation} />
      </section>}
    {events.length > 0 && <details style={{ marginTop: 12 }}>
      <summary style={{ cursor: 'pointer' }}>Order timeline</summary>
      <Journey events={events} />
    </details>}
  </>;
}

export function Fleet({ riders, cache, pings, active, sockets, counts }) {
  return <section className="trip-fleet">
    <header><h3>Fleet control</h3><span>{riders.length} live rider{riders.length===1?'':'s'} · {active} active order{active===1?'':'s'}</span></header>
    <div className="trip-grid">
      <TripMap riders={riders} scope="fleet" />
      <div className="trip-feed"><strong>Recent GPS updates</strong>
        {!pings.length && <p>Waiting for riders to share their location.</p>}
        {pings.map((p,i)=><div key={i}><b>{p.label}</b><time>{clock(p.at)}</time>
          <span>{p.phase} · {Math.round(p.speedKmh)} km/h · ±{Math.ceil(p.accuracy)} m</span></div>)}
      </div>
    </div>
    <footer>
      {counts && <span>Orders {counts.orders} · Events {counts.order_events} · GPS fixes {counts.location_breadcrumbs}</span>}
      {cache && <span>Route cache · Hits {cache.hits} · Misses {cache.misses} · Estimates {cache.fallbacks}</span>}
      {sockets != null && <span>{sockets} connections</span>}
    </footer>
  </section>;
}
