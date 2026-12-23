let loading;
let authFailed = false;
const authError = 'Google Maps could not authorize this website.';
const authEvent = 'chefnavi:maps-auth-error';

function loadGoogleMaps() {
  if (authFailed) return Promise.reject(new Error(authError));
  if (window.google?.maps?.importLibrary) return Promise.resolve(window.google.maps);
  if (loading) return loading;
  const key = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;
  if (!key) return Promise.reject(new Error('Google Maps is not configured for this site.'));

  loading = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    const timer = setTimeout(failed, 20000);
    function failed() {
      clearTimeout(timer);
      script.remove();
      loading = null;
      reject(new Error('Could not load Google Maps. Check your connection and retry.'));
    }
    window.gm_authFailure = () => {
      authFailed = true;
      window.dispatchEvent(new Event(authEvent));
      failed();
    };
    window.initChefNaviMap = () => {
      clearTimeout(timer);
      resolve(window.google.maps);
    };
    const params = new URLSearchParams({ key, v: 'weekly', region: 'IN', loading: 'async', callback: 'initChefNaviMap' });
    script.async = true;
    script.onerror = failed;
    script.src = 'https://maps.googleapis.com/maps/api/js?' + params;
    document.head.appendChild(script);
  });
  return loading;
}

export { loadGoogleMaps, authEvent, authFailed, authError };
