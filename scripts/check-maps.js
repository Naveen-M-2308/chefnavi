// Check the key loaded by Vite at the actual browser referrer. Never print URLs or keys.
const { chromium } = require('playwright-core');

async function run() {
  const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome', headless: true });
  try {
    const page = await browser.newPage();
    const errors = new Set();
    page.on('console', msg => {
      for (const code of msg.text().match(/\b[A-Za-z]+MapError\b/g) || []) errors.add(code);
    });
    const url = 'http://localhost:5173/maps-diagnostic';
    await page.route(url, route => route.fulfill({ contentType: 'text/html', body: '<div id="map" style="height:400px"></div>' }));
    await page.goto(url);
    const status = await page.evaluate(async () => {
      try {
        const loader = await import('/src/utils/googleMapsLoader.js');
        const maps = await loader.loadGoogleMaps();
        const { Map } = await maps.importLibrary('maps');
        const location = { lat: 11.0168, lng: 76.9558 };
        const map = new Map(document.querySelector('#map'), { center: location, zoom: 16 });
        const loaded = await new Promise(resolve => {
          map.addListener('tilesloaded', () => resolve(true));
          setTimeout(() => resolve(false), 9500);
        });
        if (loader.authFailed) return 'Google Maps authorization failed';
        if (!loaded) return 'Google map tiles unavailable';
        const { Geocoder } = await maps.importLibrary('geocoding');
        const { results } = await new Geocoder().geocode({ location });
        return results.length && !loader.authFailed ? 'OK' : 'No usable geocoding result';
      } catch (err) {
        return ['REQUEST_DENIED','OVER_QUERY_LIMIT','ZERO_RESULTS'].find(code => String(err).includes(code)) || 'Maps check failed';
      }
    });
    console.log('Google Maps and Geocoding', status, ...errors);
    if (status !== 'OK' || errors.size) process.exitCode = 1;
  } finally { await browser.close(); }
}
run().catch(() => { console.error('Start npm run dev on localhost port 5173 and verify Chrome is installed.'); process.exitCode = 1; });
