import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { io } from 'socket.io-client';
import { MdAdd, MdRemove, MdSearch, MdLocationOn, MdMyLocation, MdStar, MdDeliveryDining, MdCheckCircle } from 'react-icons/md';
import { TripMap, Fleet, Journey, Replay, stageLabel, distanceLabel } from '../src/tracking/Trip';
import { useWakeLock } from '../src/tracking/useWakeLock';
import './styles.css';

const pages = { '/':'Order', '/track':'Track', '/restaurant':'Kitchen', '/driver':'Rider', '/ops':'Fleet' };
const page = window.location.pathname;
const role = ({'/track':'customer','/restaurant':'restaurant','/driver':'driver','/ops':'ops'})[page] || 'customer';
const params = new URLSearchParams(location.search);
const socket = io({ transports:['websocket'] });
const money = value => '₹' + value;
const lines = o => o.items.map(i=>i.quantity + ' × ' + i.title).join(', ');
async function api(path, body) {
  const url = new URL('/api/' + path, location.href);
  url.searchParams.set('role',role);
  const res = await fetch(url, body ? {method:'POST',headers:{'Content-Type':'application/json','X-ChefNavi':'1'},body:JSON.stringify(body)} : {});
  const data = await res.json().catch(()=>({}));
  if (!res.ok) throw new Error(data.message || 'Connection unavailable. Reload this page.');
  return data;
}

function useLive(path, filter) {
  const [state,setState] = useState({});
  useEffect(()=>{
    if (!path) return;
    let active = true, busy = false, again = false, timer;
    async function update(event) {
      if (!active || (event?.id && filter && event.id !== filter)) return;
      if (busy) { again = true; return; }
      busy = true;
      try {
        const data = await api(path);
        if (active) setState({ data, path });
      } catch (err) { if (active) setState(old=>({...old,error:err.message})); }
      finally {
        busy = false;
        if (again && active) { again=false; clearTimeout(timer); timer=setTimeout(update, 80); }
      }
    }
    update();
    if (path === 'restaurants') return ()=>{active=false;};
    const poll=setInterval(()=>{ if (!document.hidden) update(); },7000);
    socket.on('update', update);
    socket.on('connect',update);
    return ()=>{active=false;clearTimeout(timer);clearInterval(poll);socket.off('update',update);socket.off('connect',update);};
  },[path,filter]);
  return { data:state.path===path ? state.data : undefined, error:state.error };
}

function Location({ shop, value, onChange, pickup, setPickup }) {
  const [q,setQ] = useState('');
  const [matches,setMatches] = useState([]);
  const [tip,setTip] = useState('Tap the entrance on the map, or use GPS.');
  const version = useRef(0);
  const [finding,setFinding] = useState(false);
  async function choose(pt, label) {
    const current = ++version.current;
    const point = { lat:pt.lat,lng:pt.lng };
    setMatches([]);
    setQ('');
    setFinding(false);
    onChange({ ...point,address: label || '' });
    if (label) return setTip('Check the entrance and add your door number.');
    setTip('Looking up the address…');
    try {
      const result = await api('geocode?' + new URLSearchParams(point));
      if (current !== version.current) return;
      if (!result.length) throw new Error();
      onChange({ ...point, address:result[0].address.slice(0,240) });
      setTip('Check the entrance and add your door number.');
    } catch { if (current === version.current) setTip('Pin saved. Type the address below.'); }
  }
  async function search(e) {
    e.preventDefault();
    const current = ++version.current;
    setFinding(true);
    setMatches([]);
    try {
      const rows = await api('geocode?q=' + encodeURIComponent(q.includes(',') ? q : q + ', ' + shop.city));
      if (current === version.current) {
        setMatches(rows);
        setTip(rows.length ? 'Select a match.' : 'No matches. Tap the map to set your pin.');
      }
    } catch(err) { if(current===version.current)setTip(err.message); }
    finally { if(current===version.current)setFinding(false); }
  }
  function gps() {
    if (!window.isSecureContext || !navigator.geolocation) return setTip('GPS needs HTTPS or localhost.');
    const id=++version.current;
    setFinding(true);
    navigator.geolocation.getCurrentPosition(p=>{
      if(id===version.current) choose({ lat:p.coords.latitude,lng:p.coords.longitude });
    },()=>{ if(id===version.current){setFinding(false);setTip('Allow location permission or tap the map.');} },
    {enableHighAccuracy:true,timeout:12000,maximumAge:0});
  }
  return <section className="location">
    <h3>Delivery entrance</h3>
    <form onSubmit={search}><input required minLength={3} maxLength={110} placeholder={'Search in ' + shop.city} value={q}
      onChange={e=>{ version.current++; setQ(e.target.value);setMatches([]);setFinding(false); }} />
      <button disabled={finding} aria-label="Search"><MdSearch/></button>
      <button type="button" disabled={finding} aria-label="Use GPS" onClick={gps}><MdMyLocation/></button></form>
    {matches.map((m,i)=><button className="result" key={i} onClick={()=>choose(m,m.address)}>{m.address}</button>)}
    <TripMap scope={pickup ? 'custom' : shop.id} pickup={pickup || shop} drop={value} select={p=>choose(p)} />
    <small>{tip}</small>
    {pickup ? <button className="pin-choice" type="button" onClick={()=>setPickup(null)}>Reset pickup to {shop.name}</button> :
      value && <button className="pin-choice" type="button" onClick={()=>{
        version.current++;
        setPickup({lat:value.lat,lng:value.lng});
        onChange(null);
        setTip('Pickup saved for this order. Tap the customer entrance next.');
      }}>Use this pin as practice pickup</button>}
    {value && <><small><MdLocationOn/> {value.lat.toFixed(6)}, {value.lng.toFixed(6)}</small>
      <textarea maxLength={240} placeholder="Door number, road, area and landmark" aria-label="Final address" value={value.address}
        onChange={e=>{ version.current++; onChange({...value,address:e.target.value});setTip('The rider will use your selected pin.'); }}/></>}
  </section>;
}
function Store({ shops }) {
  const [shop,setShop] = useState(shops[0]);
  const [cart,setCart] = useState({});
  const [drop,setDrop] = useState(null);
  const [pickup,setPickup] = useState(null);
  const [error,setError] = useState('');
  const [sending,setSending] = useState(false);
  const pending = useRef(null);
  const items = shop.menu.filter(d=>cart[d.id]).map(d=>({...d,quantity:cart[d.id]}));
  const total=items.reduce((v,d)=>v+d.price*d.quantity,0);
  function add(id,n){setCart(old=>({...old,[id]:Math.max(0,Math.min(20,(old[id]||0)+n))}));}
  async function submit(){
    if (sending) return;
    setSending(true);
    setError('');
    try {
      const body = { shop:shop.id,pickup,items:items.map(({id,quantity})=>({id,quantity})), ...drop };
      const key=JSON.stringify(body);
      if (pending.current?.key!==key) pending.current={ key,id:crypto.randomUUID() };
      const {id}=await api('orders',{ ...body,requestId:pending.current.id });
      location.assign('/track?order='+id);
    } catch (err){setError(err.message);setSending(false);}
  }
  return <main className="store">
    <section>
      <div className="towns">{shops.map(r=><button key={r.id} aria-pressed={r.id===shop.id} onClick={()=>{
        if(r.id===shop.id || (items.length && !window.confirm('Switch kitchens and clear this cart?'))) return;
        setShop(r);setCart({});setDrop(null);setPickup(null);setError('');
      }}><MdLocationOn/>{r.city}</button>)}</div>
      <h1>{shop.name}</h1><p className="detail"><MdStar/> {shop.rating} · {shop.prep} min preparation · {shop.city}</p>
      <div className="menu">{shop.menu.map(d=><article key={d.id}>
        <img alt="" src={'https://images.unsplash.com/photo-'+d.photo+'?auto=format&fit=crop&w=440&q=82'}/>
        <div><h3>{d.title}</h3><p>{d.description}</p>
          <div className="cost"><strong>{money(d.price)}</strong>
          {cart[d.id] ? <div className="counter"><button aria-label={'Remove '+d.title} onClick={()=>add(d.id,-1)}><MdRemove/></button>
            {cart[d.id]}<button aria-label={'Add '+d.title} onClick={()=>add(d.id,1)}><MdAdd/></button></div> :
            <button className="add" onClick={()=>add(d.id,1)}>Add <MdAdd/></button>}</div>
        </div></article>)}</div>
    </section>
    <aside className="paper checkout">
      <h2>Your order</h2>
      {!items.length && <p>Add a dish to start your test order.</p>}
      {items.map(d=><div className="line" key={d.id}><span>{d.quantity} × {d.title}</span><b>{money(d.quantity*d.price)}</b></div>)}
      <Location key={shop.id} shop={shop} pickup={pickup} setPickup={setPickup} value={drop} onChange={setDrop}/>
      {error && <p className="problem">{error}</p>}
      <button className="primary" disabled={sending || !total || !drop || drop.address.trim().length<4} onClick={submit}>
        {sending ? 'Placing…' : 'Place test order · '+money(total)}</button>
      <small>No payment is collected.</small>
    </aside>
  </main>;
}

function Kitchen({ orders, shops }) {
  const [error,setError]=useState('');
  async function advance(o,status){
    setError('');
    try{await api('orders/'+o.id+'/status',{status});}catch(err){setError(err.message);}
  }
  const list=orders.filter(o=>o.status!=='delivered');
  return <main><h1>Kitchen queue</h1><p>{list.length} active order{list.length===1?'':'s'}</p>
    {error && <p className="problem">{error}</p>}
    <div className="queue">{list.map(o=>{
      const shop=shops.find(s=>s.id===o.shop);
      return <article className="paper" key={o.id}><small>#{o.id} · {shop.city}</small><h2>{shop.name}</h2>
        <p>{lines(o)}</p><div className="line"><b>{money(o.total)}</b><strong>{stageLabel(o.status)}</strong></div>
        {o.status==='placed' && <button className="primary" onClick={()=>advance(o,'accepted')}>Accept order</button>}
        {o.status==='accepted' && <button className="primary" onClick={()=>advance(o,'preparing')}>Start preparing</button>}
        {o.pickupPin && <div className="code">Pickup PIN <b>{o.pickupPin}</b></div>}
        {o.phase==='pickup' && o.fix && <><TripMap pickup={o.pickup || shop} fix={o.fix}/><p>{o.rider} · {distanceLabel(o.meters)} to pickup</p></>}
        {o.status==='preparing' && <a href={'/driver?order='+o.id}>Open rider view</a>}
      </article>;
    })}</div>{!list.length && <a href="/">Place a test order</a>}</main>;
}

function Driver({ order:o, disabled, refresh, paired }) {
  const [name,setName]=useState('Arun');
  const [scale,setScale]=useState(4);
  const [code,setCode]=useState('');
  const [gps,setGps]=useState(false);
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const moving=['heading_to_restaurant','arrived_at_restaurant','on_the_way','arriving'].includes(o.status);
  const deliveryLeg=['on_the_way','arriving'].includes(o.status);
  const awake=useWakeLock(gps && moving);
  const check=o.status==='arrived_at_restaurant' || o.status==='arriving';
  const pickup=o.status==='arrived_at_restaurant';
  const root='orders/'+o.id+'/';
  async function send(path,body) {
    setError('');
    setBusy(true);
    try {
      const data=await api(root+path,body);
      setCode('');
      if (data.status==='delivered' && paired) refresh();
    }catch(err){setError(err.message);}
    finally{setBusy(false);}
  }
  useEffect(()=>{
    if(!gps || !moving) return;
    let active=true, pending=false, lastTime=0, last=null;
    if(!navigator.geolocation || !window.isSecureContext){setError('GPS requires HTTPS or localhost.');setGps(false);return;}
    const receive=async ({ coords:c,timestamp })=>{
      if(!active||pending)return;
      const {latitude:lat,longitude:lng,speed,accuracy,heading}=c;
      if (accuracy>75) return setError('Move outdoors for a GPS fix within 75 m.');
      const moved=last && Math.hypot(lat-last.lat,lng-last.lng)*111000>10;
      if(Date.now()-lastTime<(speed>5/3.6||moved ? 3000:15000))return;
      pending=true;
      try {
        await api(root+'location',{lat,lng,speed,accuracy,heading,timestamp});
        lastTime=Date.now();last={lat,lng};
        if(active)setError('');
      }catch(err){if(active)setError(err.message);}finally{pending=false;}
    };
    const options={enableHighAccuracy:true,maximumAge:0,timeout:14000};
    const fail=()=>{if(active){setError('GPS unavailable. Check permission and retry.');setGps(false);}};
    const watch=navigator.geolocation.watchPosition(receive,fail,options);
    // Stationary devices may not emit any watch events while the rider waits.
    const timer=setInterval(()=>{
      if(!pending && Date.now()-lastTime>=15000)navigator.geolocation.getCurrentPosition(receive,fail,options);
    },15000);
    return ()=>{active=false;clearInterval(timer);navigator.geolocation.clearWatch(watch);};
  },[gps,moving,root,deliveryLeg]);
  return <div className="actions">
    {['placed','accepted'].includes(o.status) && <p>Waiting for the kitchen to start preparing.</p>}
    {o.status==='preparing' && <><label>Rider name<input maxLength={40} value={name} onChange={e=>setName(e.target.value)}/></label>
      <button className="primary" disabled={busy || !name.trim()} onClick={()=>send('status',{status:'heading_to_restaurant',rider:name})}>Accept order</button></>}
    {moving && <>
      {!paired && o.fix?.source!=='gps' && !gps && (!check || o.simulating || o.meters > 1) && <div className="controls">
        <select aria-label="Simulation speed" value={scale} disabled={o.simulating} onChange={e=>setScale(+e.target.value)}>
          {[1,4,16].map(rate=><option key={rate} value={rate}>{rate}×</option>)}</select>
        <button className="primary" disabled={busy || disabled} onClick={()=>send('simulate',{scale,stop:o.simulating})}>
          {o.simulating?'Pause simulation':'Simulate this leg'}</button>
      </div>}
      {o.fix?.source!=='simulator' && !o.simulating && <button className="outline" disabled={busy} onClick={()=>{setError('');setGps(!gps);}}>
        <MdMyLocation/>{gps?'Stop GPS':'Start real GPS'}</button>}
      {gps && <small>{awake?'Screen awake':'Keep this page open'} · Sharing GPS for this leg</small>}
    </>}
    {check && !o.simulating && <form onSubmit={e=>{e.preventDefault();send('status',{status:pickup?'picked_up':'delivered',code});}}>
      <label>{pickup?'Restaurant pickup PIN':'Customer delivery OTP'}<input autoComplete="one-time-code" inputMode="numeric"
        placeholder="4 digits" pattern="[0-9]{4}" maxLength={4} required value={code} onChange={e=>setCode(e.target.value)}/></label>
      <button className="primary" disabled={busy}>{pickup?'Verify pickup':'Complete delivery'}</button>
    </form>}
    {(error||o.simulationError) && <p className="problem" role="alert">{error||o.simulationError}</p>}
  </div>;
}

function OrderView({ id, shops, paired, onComplete }) {
  const { data:o,error }=useLive('orders/'+id,id);
  const [route,setRoute]=useState(null);
  const current = o?.status;
  const moving = ['heading_to_restaurant','on_the_way','arriving'].includes(current) && (o?.meters ?? 0) > 1;
  useEffect(()=>{
    setRoute(null);
    if(!moving || !o?.fix) return;
    let active=true, pending=false;
    async function draw(){
      if(pending) return;
      pending=true;
      try{const line=await api('route?order='+id); if(active)setRoute({...line,originMeters:line.directMeters});}
      catch{if(active)setRoute(null);}finally{pending=false;}
    }
    draw();
    const timer=setInterval(draw,12000);
    return ()=>{active=false;clearInterval(timer);};
  },[moving,current,id,!!o?.fix]);
  if(!o)return <p>{error || 'Loading trip…'}</p>;
  const shop=shops.find(s=>s.id===o.shop);
  const done=current==='delivered';
  const first=['placed','accepted','preparing','heading_to_restaurant','arrived_at_restaurant'].includes(current);
  const remaining=route && !route.estimated ? Math.max(o.meters, route.meters - Math.max(0, route.originMeters - o.meters)) : o.meters;
  const mins = Math.max(1,Math.ceil((route?.seconds || remaining/6)* (route?.meters ? remaining/route.meters : 1)/60));
  return <div className="order-view">
    <section className="paper ride">
      <small>#{id} · {shop.name}</small>
      <h2>{done ? <><MdCheckCircle/> Delivered</> : stageLabel(current)}</h2>
      {moving && o.fix && Date.now()-o.fix.at<=90000 && <p className="eta">About {mins} min to {first?'pickup':'delivery'} · {distanceLabel(remaining)}</p>}
      {done ? <Replay pickup={o.pickup || shop} drop={o} points={o.trail}/> :
        <TripMap scope={current} pickup={o.pickup || shop} drop={!first || role==='customer' ? o : null} fix={o.fix} path={route?.path}
          trail={o.trail} estimated={route?.estimated} duration={o.simulating?180:900} />}
      {o.fix && !done && Date.now()-o.fix.at>90000 && <p className="problem">Last known position. Waiting for fresh GPS.</p>}
      {route?.estimated && moving && <small>Road route unavailable. Dashed line shows the direct estimate.</small>}
      {o.fix && !done && <small>{o.fix.source==='gps'?'GPS':'Simulation'} · {o.meters<=1?'At pin':Math.round(o.fix.speedKmh)+' km/h'} · ±{Math.round(o.fix.accuracy)} m · {new Date(o.fix.at).toLocaleTimeString()}</small>}
      <p className="destination"><MdLocationOn/>{first && role==='driver' ? o.pickup
        ? 'Practice pickup · '+o.pickup.lat.toFixed(6)+', '+o.pickup.lng.toFixed(6) : shop.name+', '+shop.city : o.address}</p>
      {role==='driver' && <Driver order={o} paired={paired} refresh={onComplete}/>}
      {o.otp && <div className="code">Delivery OTP <b>{o.otp}</b></div>}
      {role==='customer' && !done && !o.rider && <a href={'/restaurant?order='+o.id}>Open kitchen queue</a>}
      {error && <p className="problem">{error}</p>}
    </section>
    <aside className="paper"><h3>Order journey</h3><Journey events={o.events}/>
      <div className="line"><b>{o.rider || 'Awaiting a rider'}</b><strong>{money(o.total)}</strong></div><p>{lines(o)}</p>
      {done && !paired && <a href="/">Order again</a>}
    </aside>
  </div>;
}

function App() {
  const {data:shops,error}=useLive('restaurants');
  const {data:orders,error:listError}=useLive(page!=='/' && role!=='ops' ? 'orders':null);
  const {data:ops,error:opsError}=useLive(role==='ops'?'ops/summary':null);
  const [selected,setSelected]=useState(params.get('order'));
  const [complete,setComplete]=useState(false);
  const paired=!['localhost','127.0.0.1'].includes(location.hostname);
  const id=orders?.find(o=>o.id===selected)?.id || orders?.[0]?.id;
  // A new order must not switch the active ride and interrupt GPS sharing.
  useEffect(()=>{if(id && id!==selected)setSelected(id);},[id,selected]);
  const issue=error||listError||opsError;
  return <div className={role==='ops'?'live-console dark':'live-console'}>
    <header className="top"><div className="mast"><b><MdDeliveryDining/> CHEFNAVI</b><span>Practice</span></div>
      {!paired && <nav>{Object.entries(pages).map(([url,title])=><a aria-current={url===page?'page':undefined} key={url}
        href={url+(['/', '/ops'].includes(url)||!id?'':'?order='+id)}>{title}</a>)}</nav>}
    </header>
    {issue && <p className="problem">{issue}</p>}
    {shops && page==='/' && <Store shops={shops}/>}
    {shops && orders && role==='restaurant' && <Kitchen orders={orders} shops={shops}/>}
    {shops && orders && ['customer','driver'].includes(role) && <main>
      <div className="view-heading"><h1>{role==='customer'?'Track your order':'Delivery partner'}</h1>
        {!!orders.length && <select value={id} aria-label="Select order" onChange={e=>{setSelected(e.target.value);setComplete(false);history.replaceState(null,'','?order='+e.target.value);}}>
          {orders.map(o=><option key={o.id} value={o.id}>{o.id} · {stageLabel(o.status)}</option>)}</select>}</div>
      {complete && <p>Delivery complete.</p>}
      {id ? <OrderView id={id} key={id} shops={shops} paired={paired} onComplete={()=>setComplete(true)}/> :
        <p>{paired?'Waiting for a prepared order.':<a href="/">Place your first order</a>}</p>}
    </main>}
    {ops && <main><Fleet {...ops} active={ops.active.length} riders={ops.active.filter(o=>o.fix && Date.now()-o.fix.at<90000).map(o=>({...o.fix,id:o.id,name:o.rider}))}/>
      <h2>Active orders</h2>{!ops.active.length && <p>No orders in progress.</p>}
      {ops.active.map(o=><a className="fleet-line" key={o.id} href={'/track?order='+o.id}><b>#{o.id}</b>
        <span>{o.rider||'Awaiting rider'}</span><span>{stageLabel(o.status)}</span><strong>{money(o.total)}</strong></a>)}</main>}
  </div>;
}
createRoot(document.getElementById('root')).render(<App/>);
