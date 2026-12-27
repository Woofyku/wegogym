import '@fontsource/barlow/latin-400.css';
import '@fontsource/barlow/latin-500.css';
import '@fontsource/barlow/latin-600.css';
import '@fontsource/barlow-semi-condensed/latin-600.css';
import './ui/styles.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './ui/App';
import { SEED_NOTEBOOKS } from './seed';
import { welcomeBack } from './ui/lib/google';
import { applyLastLook } from './ui/lib/settings';
import { StoreProvider } from './ui/store';
import { checkForUpdates, reloadWhenIdle } from './update';

applyLastLook();
welcomeBack();
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <StoreProvider seed={SEED_NOTEBOOKS}>
      <App />
    </StoreProvider>
  </StrictMode>,
);

// hors ligne : le service worker garde l'appli en cache (production seulement)
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  void import('virtual:pwa-register').then(({ registerSW }) => registerSW({ immediate: true, onNeedReload: reloadWhenIdle, onRegisteredSW: (_url, r) => r && checkForUpdates(r) }));
}
