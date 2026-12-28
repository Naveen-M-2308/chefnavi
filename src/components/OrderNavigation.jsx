import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  MdAddLocationAlt, MdArrowBack, MdCall, MdClose, MdDirections, MdDirectionsCar,
  MdDirectionsTransit, MdDirectionsWalk, MdExplore, MdLayers, MdList, MdLocationOn,
  MdMyLocation, MdNavigation, MdShare, MdTwoWheeler,
} from 'react-icons/md';
import { NavigationMap, RouteWarnings } from './RouteMap';
import { RideGuidance, TripBar, Turn } from './RideGuidance';
import { useDirections } from '../navigation/useDirections';
import { openMaps } from '../navigation/openRouting';
import { distanceLabel, durationLabel, isPoint, meters } from '../navigation/routeProgress';

const modes = {
  DRIVING: ['Driving', MdDirectionsCar],
  TWO_WHEELER: ['Two-wheeler', MdTwoWheeler],
  ...(!openMaps && { TRANSIT: ['Transit', MdDirectionsTransit] }),
  WALKING: ['Walking', MdDirectionsWalk],
};

function Handoff({ order, available, busy, onAccept, onAdvance, onReject, onReport, start, canStart, practice }) {
  const [otp, setOtp] = useState('');
  const [cash, setCash] = useState(false);
  const status = order.deliveryStatus;
  const pickup = status === 'Reached Restaurant';
  const delivery = status === 'Arrived at Customer';
  const cod = order.paymentMethod === 'COD' && order.paymentStatus !== 'Paid';
  const before = ['Order Accepted', 'Pending Assignment', 'Going to Restaurant', 'Reached Restaurant'].includes(status);
  if (order.status === 'Delivered') return <strong>Delivery completed · ₹{order.payout ?? '—'} earned</strong>;
  if (available) return <>
    <button className="cn-action" disabled={busy} onClick={onAccept}>Accept Order · ₹{order.payout}</button>
    <button className="cn-reject" disabled={busy} onClick={onReject}>Reject offer</button>
  </>;
  return (
    <>
      {pickup || delivery ? (
        <form onSubmit={event => {
          event.preventDefault();
          if (otp.length !== 4 || busy) return;
          if (pickup) onAdvance('Order Picked Up', { pickupOtp: otp });
          else onAdvance('OTP Verified', { deliveryOtp: otp });
        }}>
          <label htmlFor="cn-otp">Ask the {delivery ? 'customer for the delivery' : 'restaurant for the pickup'} OTP · #{order.orderNumber}</label>
          <div className="cn-row">
            <input id="cn-otp" inputMode="numeric" autoComplete="off" maxLength={4} required
              placeholder={pickup ? 'Pickup OTP' : 'Delivery OTP'} value={otp}
              onChange={event => setOtp(event.target.value.replace(/\D/g, '').slice(0, 4))} />
            <button className="cn-action" disabled={busy || otp.length !== 4}>
              {pickup ? 'Confirm Pickup' : 'Verify Delivery OTP'}
            </button>
          </div>
        </form>
      ) : status === 'OTP Verified' ? <>
        {cod && <label><input type="checkbox" checked={cash} onChange={e => setCash(e.target.checked)} /> {practice ? 'Confirm simulated cash payment' : 'Collected ₹' + order.total + ' cash'}</label>}
        <button className="cn-action" disabled={busy || (cod && !cash)}
          onClick={() => onAdvance('Delivered', { cashCollected: cash })}>Complete Delivery</button>
      </> : status === 'Going to Restaurant' || status === 'On the Way' ? (
        <button className="cn-action" disabled={busy} onClick={() => onAdvance(before ? 'Reached Restaurant' : 'Arrived at Customer')}>
          {before ? 'Arrived at Restaurant' : 'Arrived at Customer'}
        </button>
      ) : (
        <button className="cn-action" disabled={!canStart} onClick={start}>
          {before ? 'Start Pickup Navigation' : 'Start Delivery Navigation'}
        </button>
      )}
      <div className="cn-row">
        <button className="cn-reject" disabled={busy} onClick={onReport}>Report issue</button>
        {before && <button className="cn-reject" disabled={busy} onClick={onReject}>Release delivery</button>}
      </div>
    </>
  );
}

function RouteSteps({ directions, close, focus, navigating }) {
  const { route, progress } = directions;
  return (
    <>
      <div className="cn-row">
        <h2>Directions</h2>
        <button className="cn-round" onClick={close} aria-label="Close steps"><MdClose /></button>
      </div>
      <ol className="cn-steps">
        {route?.steps.map((step, index) => (
          <li key={index}>
            <button aria-current={navigating && index === progress?.index ? 'step' : undefined}
              onClick={() => focus(step)}>
              <Turn step={step} />
              <span>{step.text}</span>
              {index > 0 && <small>{distanceLabel(step.at - route.steps[index - 1].at)}</small>}
            </button>
          </li>
        ))}
      </ol>
    </>
  );
}

export default function OrderNavigation(props) {
  const { order, available, location, drop, onClose, onAdvance, error, busy } = props;
  const dialog = useRef(null);
  const [view, setView] = useState(available || order.status === 'Delivered' || !['Pending Assignment', 'Order Accepted', 'Order Picked Up'].includes(order.deliveryStatus) ? 'place' : 'preview');
  const [camera, setCamera] = useState('overview');
  const [focus, setFocus] = useState(null);
  const [mode, setMode] = useState('TWO_WHEELER');
  const [stop, setStop] = useState('');
  const [panel, setPanel] = useState('');
  const [satellite, setSatellite] = useState(false);
  const [northUp, setNorthUp] = useState(false);
  const [shareStatus, setShareStatus] = useState('');
  const onPan = useCallback(() => setCamera('free'), []);
  const completed = order.status === 'Delivered';
  const contact = drop ? order.customerInfo : order.restaurant;
  const label = completed ? 'Completed' : drop ? 'Customer delivery' : 'Restaurant pickup';
  const title = contact?.name || label;
  const geo = drop ? order.deliveryLocation : order.pickupLocation || contact?.geo;
  const instructions = [...new Set([geo?.deliveryInstructions, contact?.notes].filter(Boolean))].join(' · ');
  const address = geo?.formattedAddress || [contact?.address, contact?.city].filter(Boolean).join(', ');
  const saved = geo?.coordinates ? { lng: geo.coordinates[0], lat: geo.coordinates[1] } :
    drop ? order.customerLocation : contact?.pickupLocation;
  const target = drop && order.needsConfirmation ? null :
    isPoint(saved) ? saved : drop && isPoint(order.customerLocation) ? order.customerLocation : null;
  const [pendingStart, setPendingStart] = useState(false);
  const requested = Boolean(order.locationRequestedAt);
  const missingDrop = drop && !target && !completed && !available;
  const [showDetails, setShowDetails] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const drag = useRef(null);
  const [zoom, setZoom] = useState(null);
  const [zoomLevel, setZoomLevel] = useState(18);
  const missing = drop ? requested ?
    'Pin requested. Ask the customer to open Track Order and confirm the exact entrance. An admin can also confirm it.' :
    'This address has no entrance pin. Tap Start to request it from the customer. Guidance will begin here once confirmed.' :
    'The restaurant must save its pickup entrance in Restaurant Profile. Contact the restaurant or report an issue.';
  const { gpsError, syncError, manual } = location;
  // An old manual origin belongs to the pickup leg. Once the kitchen OTP
  // verifies handoff, preview the next leg from the kitchen until re-pinned.
  const pickedUp = order.timeline?.find(entry => entry.stage === 'PICKED_UP');
  const fromKitchen = manual && drop && order.pickupLocation?.coordinates &&
    Date.parse(pickedUp?.at) >= location.point.timestamp;
  const point = fromKitchen ? { lng: order.pickupLocation.coordinates[0], lat: order.pickupLocation.coordinates[1],
    source: 'manual' } : location.point;
  const navigating = view === 'navigate';
  const directions = useDirections(point, target, { mode, stop, live: navigating, enabled: !!target });
  const { route, routes, progress, loading, chosen, setChosen } = directions;
  const issue = !target ? missing : gpsError || directions.error || syncError;
  const status = issue || (!point ? 'Finding your location…' : loading && !route ? 'Getting directions…' : '');
  const canStart = Boolean((route || progress?.arrived) && point && target && !gpsError && !directions.sdk.error && !busy && !available && !completed);
  const entranceDistance = drop && target && point ? meters(point, target) : null;
  const phase = ['Order Accepted', 'Going to Restaurant', 'Reached Restaurant', 'Order Picked Up', 'On the Way', 'Arrived at Customer', 'OTP Verified', 'Delivered'];
  useEffect(() => {
    if (!available && ['Order Accepted', 'Order Picked Up'].includes(order.deliveryStatus)) changeView('preview');
  }, [available, order.deliveryStatus]);

  // Show the dialog before Leaflet reads the map dimensions on first mount.
  useLayoutEffect(() => {
    const el = dialog.current;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    el.showModal();
    return () => {
      el.close();
      document.body.style.overflow = previous;
    };
  }, []);

  function changeView(next) {
    setExpanded(false);
    setFocus(null);
    setCamera(next === 'navigate' ? 'follow' : 'overview');
    setView(next);
    setPanel('');
    setShareStatus('');
  }
  function back() {
    setPendingStart(false);
    if (panel) setPanel('');
    else if (navigating) changeView('preview');
    else if (view === 'preview') changeView('place');
    else onClose();
  }
  async function start() {
    if (busy || completed || available) return;
    if (!canStart) {
      setPendingStart(true);
      if (missingDrop && !await props.onRequestPin()) setPendingStart(false);
      else if (gpsError && location.pin) location.pin();
      else if (gpsError) location.retry();
      else if (directions.error && target) directions.retry();
      return;
    }
    setPendingStart(false);
    if (['Order Accepted','Pending Assignment'].includes(order.deliveryStatus)) {
      if (!await onAdvance('Going to Restaurant')) return;
    } else if (order.deliveryStatus === 'Order Picked Up') {
      if (!await onAdvance('On the Way')) return;
    }
    if (canStart) changeView('navigate');
  }

  useEffect(() => {
    if (pendingStart && canStart && !navigating) start();
  }, [pendingStart, canStart, navigating]);
  async function share() {
    const text = typeof target === 'string' ? target : target.lat + ', ' + target.lng;
    try {
      if (navigator.share) await navigator.share({ text });
      else {
        await navigator.clipboard.writeText(text);
        setShareStatus('Destination copied');
      }
    } catch (err) {
      if (err.name !== 'AbortError') setShareStatus('Could not share the destination.');
    }
  }
  const showSteps = () => setPanel('steps');
  const shareButton = target && (
    <button className="cn-round" aria-label="Share destination" onClick={share}><MdShare /></button>
  );
  const startButton = (
    !available && !completed && (pendingStart ?
      <button className="cn-pill" onClick={() => setPendingStart(false)}><MdClose /> Cancel auto-start</button> :
      <button className="cn-pill cn-primary" disabled={busy || (!target && !drop)} onClick={start}><MdNavigation /> Start</button>)
  );

  return (
    <dialog className="cn-navigation" ref={dialog} aria-label={label + ' for order ' + order.orderNumber}
      onCancel={event => { event.preventDefault(); back(); }}>
      <div className="cn-map-area">
        <NavigationMap {...{ directions, view, camera, onPan, northUp, satellite, focus }}
          pickPin={panel === 'stop' && openMaps ? p => { setStop(p); setPanel(''); setCamera('overview'); } : undefined}
          zoom={zoom} zoomLevel={zoomLevel}
          origin={point} destinationLabel={title} />
        <div className="cn-zoom">{[1,-1].map(delta => <button key={delta} aria-label={delta > 0 ? 'Zoom in' : 'Zoom out'}
          onClick={() => {
            if (camera === 'follow') setZoomLevel(value => Math.max(12, Math.min(19, value + delta)));
            else { setCamera('free'); setZoom({ delta }); }
          }}>{delta > 0 ? '+' : '−'}</button>)}</div>
        {view === 'place' && (
          <div className="cn-place-pill">
            <span>{address || title}</span>
            <button aria-label="Close order" onClick={onClose}><MdClose /></button>
          </div>
        )}
        {view === 'preview' && (
          <div className="cn-endpoints">
            <div><i />{fromKitchen ? 'Restaurant pickup' : manual ? 'Your manual pin' : 'Your location'}<button onClick={back} aria-label="Back to order"><MdArrowBack /></button></div>
            {stop && <div><MdLocationOn /><span>{openMaps ? 'Additional stop' : stop}</span>
              <button aria-label="Remove stop" onClick={() => setStop('')}><MdClose /></button></div>}
            <div><MdLocationOn /><span>{address || title}</span></div>
          </div>
        )}
        {navigating ? (
          <>
            {<button className="cn-round cn-compass" aria-label="Keep north up"
              aria-pressed={northUp} onClick={() => setNorthUp(!northUp)}>
              <MdExplore style={{ transform: 'rotate(' + (northUp ? -45 : -45 - (point?.heading || 0)) + 'deg)' }} />
            </button>}
            <RideGuidance {...{ directions, point, camera, setCamera, showSteps, gpsError }} />
          </>
        ) : (
          <>
            {!openMaps && <button className="cn-round cn-layers" aria-label="Satellite map" aria-pressed={satellite}
              onClick={() => setSatellite(!satellite)}><MdLayers /></button>}
            {point && <button className="cn-round cn-locate" aria-label={camera === 'follow' ? 'Show whole route' : 'Center on me'}
              aria-pressed={camera === 'follow'} onClick={() => setCamera(camera === 'follow' ? 'overview' : 'follow')}>
              <MdMyLocation />
            </button>}
          </>
        )}
      </div>
      <div className={'cn-sheet cn-' + view + (expanded ? ' cn-expanded' : '')} key={panel || view}>
        <button className="cn-handle" aria-label="Resize order panel" aria-expanded={expanded}
          onPointerDown={e => { drag.current = e.clientY; e.currentTarget.setPointerCapture(e.pointerId); }}
          onPointerUp={e => { const delta = e.clientY - drag.current; setExpanded(Math.abs(delta) < 10 ? !expanded : delta < 0); }}
          onKeyDown={e => { if (e.key === 'Enter') setExpanded(!expanded); }}><i /></button>
        <div className="cn-sheet-content">
          {status && <div className="cn-status" role="status">
            {status}
            {pendingStart && missingDrop && requested && <strong> Auto-start is on.</strong>}
            {issue && (target || gpsError) && <button onClick={gpsError ? location.retry : directions.error ? directions.retry : location.retry}>Retry</button>}
          </div>}
          {location.pin && !completed && (manual || !point || gpsError) &&
            <div className="cn-status cn-pin-origin">
              {manual && <span>{fromKitchen ? 'Starting at the kitchen.' : 'Manual pin.'} Live GPS is off.</span>}
              <button type="button" disabled={busy} onClick={() => location.pin(point)}>
                {manual ? 'Update my pin' : 'Pin my location manually'}
              </button>
              {manual && <button type="button" onClick={location.retry}>Use GPS</button>}
            </div>}
          {openMaps && panel === 'stop' && <p className="cn-status">
            Tap the map to add your stop.
          </p>}
          {error && <div className="cn-error" role="alert">{error}</div>}
          {shareStatus && <small role="status">{shareStatus}</small>}
          {panel === 'steps' ? (
            <RouteSteps directions={directions} navigating={navigating} close={back}
              focus={step => { setFocus({ ...step }); setCamera('free'); setPanel(''); }} />
          ) : navigating ? (<>
            <TripBar progress={progress} exit={back} showSteps={showSteps}
              handoff={() => changeView('place')}
              handoffText={completed || available ? 'Order' : drop ? 'Delivery' : 'Pickup'} />
            {drop && <div className="cn-final-address">
              <button type="button" aria-expanded={showDetails || Boolean(progress?.arrived || progress?.roadEnd)}
                onClick={() => setShowDetails(value => !value)}>
                <MdLocationOn /><span><b>{title}</b> · {address}</span>
              </button>
              {(showDetails || progress?.arrived || progress?.roadEnd) && <div>
                {geo?.landmark && <p>Landmark · {geo.landmark}</p>}
                {instructions && <p>Instructions · {instructions}</p>}
                {entranceDistance != null && <p>{distanceLabel(entranceDistance)} directly to the confirmed entrance</p>}
                {!props.practice && contact?.phone && <a href={'tel:' + contact.phone}>Call customer</a>}
              </div>}
            </div>}
          </>
          ) : view === 'place' ? (
            <>
              <div className="cn-row">
                <h2>{title}</h2>
                {shareButton}
                <button className="cn-round" aria-label="Back to dashboard" onClick={onClose}><MdClose /></button>
              </div>
              <p>{label} · #{order.orderNumber}</p>
              <p>{address || (target ? 'Saved location pin' : 'Address unavailable')}</p>
              {!available && <progress aria-label="Delivery progress" max={8} value={Math.max(1, phase.indexOf(order.deliveryStatus) + 1)} />}
              <div className="cn-actions">
                {target && <button className="cn-pill" onClick={() => changeView('preview')}><MdDirections /> Directions</button>}
                {startButton}
                {!props.practice && contact?.phone && !completed && <a className="cn-pill" href={'tel:' + contact.phone}><MdCall /> {drop ? 'Call customer' : 'Call'}</a>}
              </div>
              {openMaps && <small>Road directions use your selected starting point and the confirmed entrance.</small>}
              <section className="cn-handoff">
                <strong>{available ? 'Earn ₹' + order.payout : '₹' + order.total} · {order.paymentMethod} · {available ? 'Available' : completed ? 'Delivered' : order.deliveryStatus}</strong>
                <p>{order.items?.map(i => i.quantity + '× ' + i.name).join(', ')}</p>
                {!drop && !available && <p>Deliver to {order.customerInfo?.name} · {order.customerInfo?.address}, {order.customerInfo?.city}</p>}
                {drop && instructions && <p>Instructions · {instructions}</p>}
                {available ? <p>Delivery area · {order.customerInfo.city}</p> :
                  !props.practice && !drop && order.customerInfo?.phone && !completed && <a className="cn-pill" href={'tel:' + order.customerInfo.phone}>Call customer</a>}
                {missingDrop ? <button className="cn-reject" onClick={props.onReport}>Report issue</button> :
                  <Handoff {...props} start={start} canStart={canStart || Boolean(!busy && target && gpsError && location.pin)} />}
              </section>
              <RouteWarnings route={route} mode={mode} />
            </>
          ) : (
            <>
              <div className="cn-row">
                <h2>{modes[mode][0]}</h2>
                {route && <button className="cn-round" aria-label="Show directions list" onClick={showSteps}><MdList /></button>}
                {shareButton}
                <button className="cn-round" aria-label="Close directions" onClick={back}><MdClose /></button>
              </div>
              <div className="cn-modes">
                {Object.entries(modes).map(([id, [name, Icon]]) => (
                  <button key={id} aria-label={name} aria-pressed={id === mode} onClick={() => {
                    if (id === 'TRANSIT') setStop('');
                    setPanel('');
                    setCamera('overview');
                    setMode(id);
                  }}>
                    <Icon />{id === mode && route ? durationLabel(route.duration) : name}
                  </button>
                ))}
              </div>
              {route && (
                <>
                  <div className="cn-summary">
                    <strong>{durationLabel(route.duration)}</strong> ({distanceLabel(route.distance)})
                    <p>{chosen ? 'Alternative route' : !openMaps && (mode === 'DRIVING' || mode === 'TWO_WHEELER')
                      ? 'Estimated travel time with traffic' : 'Estimated travel time'}</p>
                  </div>
                  {routes.length > 1 && <div className="cn-options">
                    {routes.map((path, index) => (
                      <button key={index} aria-pressed={chosen === index}
                        onClick={() => { setChosen(index); setCamera('overview'); }}>
                        {index ? 'Route ' + (index + 1) : 'Suggested'} · {durationLabel(path.duration)}
                      </button>
                    ))}
                  </div>}
                </>
              )}
              {!openMaps && panel === 'stop' && <form className="cn-row" onSubmit={event => {
                event.preventDefault();
                setStop(event.currentTarget.elements.address.value.trim());
                setCamera('overview');
                setPanel('');
              }}>
                <input name="address" placeholder="Stop address, city" defaultValue={stop} aria-label="Stop address" required />
                <button className="cn-pill cn-primary">Apply</button>
              </form>}
              <div className="cn-actions">
                {startButton}
                {mode !== 'TRANSIT' && <button className="cn-pill" onClick={() => setPanel(panel ? '' : 'stop')}>
                  <MdAddLocationAlt /> {panel ? 'Cancel' : stop ? 'Edit stop' : 'Add stop'}
                </button>}
                <button className="cn-pill" onClick={() => changeView('place')}>{available ? 'View order' : label}</button>
              </div>
              {order.deliveryStatus === 'Order Picked Up' && !manual && <small>Start shares your live location with the customer.</small>}
              {!missingDrop && (!canStart || order.deliveryStatus === 'Going to Restaurant' || order.deliveryStatus === 'On the Way') &&
                <Handoff {...props} start={start} canStart={canStart} />}
              <RouteWarnings route={route} mode={mode} />
            </>
          )}
        </div>
      </div>
    </dialog>
  );
}
