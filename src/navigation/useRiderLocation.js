import { useEffect, useRef, useState } from 'react';
import { useWakeLock } from '../tracking/useWakeLock';
import { api } from '../api';
import { isPoint, meters } from './routeProgress';

const blocked = 'GPS blocked. Allow location access and retry.';
const unavailable = 'GPS unavailable. Your device could not determine its location.';
const stale = 'Location is out of date. Check your device clock and retry.';
const timedOut = 'GPS timed out. Move outdoors and retry.';

// Match the rider API. A desktop can report a location with several kilometres
// of uncertainty, even when the browser has permission to read it.
export function checkPosition({ coords, timestamp }) {
  if (!coords || !isPoint({ lat: coords.latitude, lng: coords.longitude })) return unavailable;
  if (!Number.isFinite(timestamp) || Math.abs(Date.now() - timestamp) >= 55000) return stale;
  if (!Number.isFinite(coords.accuracy) || coords.accuracy < 0) return unavailable;
  if (coords.accuracy > 75) return 'Location accuracy ±' + Math.ceil(coords.accuracy) + ' m. Need 75 m or better.';
  return '';
}

export function useRiderLocation(online, onMove, orderId, paused = false) {
  useWakeLock(Boolean(online && orderId));
  const [point, setPoint] = useState(null);
  const [gpsError, setGpsError] = useState('');
  const [syncError, setSyncError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const latest = useRef(null);
  const onChange = useRef(onMove);
  onChange.current = onMove;

  function retry() {
    setGpsError('');
    setSyncError('');
    setAttempt(value => value + 1);
  }

  useEffect(() => {
    if (paused) {
      latest.current = null;
      setPoint(null);
      setGpsError('');
      return;
    }
    let disposed = false;
    let watcher, timer, expires;
    let pending = false;
    let denied = false;
    let revision = 0;
    const gps = navigator.geolocation;
    const options = { enableHighAccuracy: true, maximumAge: 0, timeout: 12000 };

    function fail(message) {
      if (disposed) return;
      // A stationary watcher may time out while the last precise fix is
      // still valid. Keep its original expiry, never renew its timestamp.
      if (online && message === timedOut && latest.current && Date.now() - latest.current.timestamp < 55000) {
        clearTimeout(expires);
        expires = setTimeout(() => fail(stale), Math.max(0, latest.current.timestamp + 55000 - Date.now()));
        return;
      }
      clearTimeout(expires);
      latest.current = null;
      setPoint(null);
      setGpsError(message);
    }
    if (!window.isSecureContext || !gps) {
      fail(window.isSecureContext ? 'This browser does not support location.' : 'GPS needs HTTPS or localhost.');
      return;
    }

    function receive({ coords, timestamp }) {
      if (disposed || denied || timestamp < (latest.current?.timestamp ?? 0)) return;
      revision++;
      setGpsError('');
      latest.current = { lat: coords.latitude, lng: coords.longitude, heading: coords.heading,
        accuracy: coords.accuracy, speed: coords.speed, timestamp };
      setPoint(latest.current);
      clearTimeout(expires);
      expires = setTimeout(() => fail(stale), Math.max(0, timestamp + 55000 - Date.now()));
    }

    function handleError(err) {
      if (err?.code === 1) {
        denied = true;
        revision++;
        fail(blocked);
        return blocked;
      }
      return err?.code === 3 ? timedOut : unavailable;
    }

    // Try the device's standard location provider when high accuracy fails.
    // A late callback must never override a newer live GPS reading.
    function locate(precise = true, previousIssue = '') {
      if (disposed || denied || pending) return;
      pending = true;
      const start = revision;
      function finish(position, err) {
        pending = false;
        if (disposed || denied || start !== revision) return;
        const issue = position ? checkPosition(position) : handleError(err);
        if (denied) return;
        if (!issue) return receive(position);
        if (precise) return locate(false, issue);
        fail(issue === unavailable && previousIssue ? previousIssue : issue);
      }
      gps.getCurrentPosition(pos => finish(pos), err => finish(null, err),
        precise ? options : { ...options, enableHighAccuracy: false, timeout: 8000 });
    }

    if (online) {
      function recover(issue) {
        if (disposed || denied) return;
        fail(issue);
        locate(false, issue);
      }
      watcher = gps.watchPosition(pos => {
        if (disposed || denied) return;
        const issue = checkPosition(pos);
        if (issue) recover(issue);
        else receive(pos);
      }, err => { if (!disposed) recover(handleError(err)); }, options);
      timer = setInterval(() => {
        if (!latest.current || Date.now() - latest.current.timestamp > 14000) locate();
      }, 15000);
    } else {
      locate();
    }
    function resume() {
      if (document.visibilityState === 'visible' && (!latest.current || Date.now() - latest.current.timestamp > 14000)) locate();
    }
    document.addEventListener('visibilitychange', resume);
    return () => {
      disposed = true;
      clearInterval(timer);
      clearTimeout(expires);
      document.removeEventListener('visibilitychange', resume);
      if (watcher != null) gps.clearWatch(watcher);
    };
  }, [online, attempt, paused]);

  useEffect(() => {
    setSyncError('');
    if (paused || !online || !point || gpsError) return;
    let disposed = false;
    let pending = false;
    let sent, lastAttempt = 0;
    let searched;
    async function publish() {
      const fix = latest.current;
      if (pending || !fix || fix === sent || Date.now() - fix.timestamp > 60000) return;
      const moving = fix.speed > 5 / 3.6 || (sent && meters(sent, fix) >= 10);
      if (Date.now() - lastAttempt < (moving || !sent ? 3000 : 15000)) return;
      lastAttempt = Date.now();
      pending = true;
      try {
        await api.riderFix(fix);
        sent = fix;
        if (disposed) return;
        setSyncError('');
        if (!searched || meters(searched, fix) > 100) {
          searched = fix;
          onChange.current();
        }
      } catch (err) {
        if (!disposed) setSyncError(err.message + ' Retrying…');
      } finally { pending = false; }
    }
    publish();
    const timer = setInterval(publish, 1000);
    return () => { disposed = true; clearInterval(timer); };
  }, [online, Boolean(point), gpsError, orderId, paused]);
  return { point, gpsError, syncError, retry };
}
