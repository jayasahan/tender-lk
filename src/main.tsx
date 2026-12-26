import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/index.css';
import { applyAppearanceToDocument, loadAppearanceSettings } from './lib/themeEngine';
import { App } from './App';

applyAppearanceToDocument(loadAppearanceSettings());

// Register Service Worker for offline reading & PWA installability
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    const swUrl = `${import.meta.env.BASE_URL}sw.js`;
    navigator.serviceWorker
      .register(swUrl)
      .then((reg) => {
        const notifyIfRealUpdate = (worker: ServiceWorker | null) => {
          if (!worker || !navigator.serviceWorker.controller) return;
          if (worker === navigator.serviceWorker.controller) return;
          window.dispatchEvent(new CustomEvent('tender-lk-sw-update', { detail: worker }));
        };
        if (reg.waiting && navigator.serviceWorker.controller) {
          notifyIfRealUpdate(reg.waiting);
        }
        reg.addEventListener('updatefound', () => {
          const installing = reg.installing;
          if (!installing) return;
          installing.addEventListener('statechange', () => {
            if (installing.state === 'installed' && navigator.serviceWorker.controller) {
              notifyIfRealUpdate(installing);
            }
          });
        });
      })
      .catch(() => {
        // Non-fatal in non-HTTPS local contexts
      });
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
