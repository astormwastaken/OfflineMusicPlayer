import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';

// Register Service Worker for offline PWA support (works on GitHub Pages subpath)
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    const swUrl = `${import.meta.env.BASE_URL}sw.js`;
    navigator.serviceWorker
      .register(swUrl, {
        scope: import.meta.env.BASE_URL,
        updateViaCache: 'none',
      })
      .then((registration) => {
        // Silently check for updated offline bundles when connectivity returns
        window.addEventListener('online', () => {
          void registration.update();
        });
      })
      .catch((err) => {
        console.warn('Service worker registration failed:', err);
      });
  });

  // Request persistent storage so the browser is less likely to evict cached app & audio
  if (navigator.storage && typeof navigator.storage.persist === 'function') {
    void navigator.storage.persist().catch(() => {
      // Ignore if browser denies or does not support persistence prompts
    });
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
