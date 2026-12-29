import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import './index.css';
import App from './App.jsx';
import { safeSessionStorage } from './utils/safeStorage';

if (typeof window !== 'undefined') {
  window.addEventListener('vite:preloadError', () => {
    const last = Number(safeSessionStorage.getItem('cn_chunk_reload') || 0);
    if (Date.now() - last > 10000) {
      safeSessionStorage.setItem('cn_chunk_reload', String(Date.now()));
      window.location.reload();
    }
  });
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>
);
