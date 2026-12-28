import { useEffect, useState } from 'react';

// Wake locks are released by the browser when the page is hidden.
export function useWakeLock(enabled) {
  const [awake, setAwake] = useState(false);
  useEffect(() => {
    if (!enabled || !navigator.wakeLock) return;
    let closed = false, pending = false, lock;
    async function acquire() {
      if (pending || document.hidden || closed || (lock && !lock.released)) return;
      pending = true;
      try {
        const token = await navigator.wakeLock.request('screen');
        if (closed) return await token.release();
        lock = token;
        setAwake(true);
        token.addEventListener('release', () => { if (!closed && lock === token) setAwake(false); });
      } catch { if (!closed) setAwake(false); }
      finally { pending = false; }
    }
    acquire();
    document.addEventListener('visibilitychange', acquire);
    return () => {
      closed = true;
      document.removeEventListener('visibilitychange', acquire);
      lock?.release().catch(() => {});
      setAwake(false);
    };
  }, [enabled]);
  return enabled && awake;
}
