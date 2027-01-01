import '@fontsource-variable/instrument-sans/wdth.css';
import './ui/fonts.css';
import './ui/styles.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './ui/App';
import { SEED_NOTEBOOKS } from './seed';
import { welcomeBack } from './ui/lib/google';
import { listenToApp } from './ui/lib/native';
import { applyLastLook } from './ui/lib/settings';
import { StoreProvider } from './ui/store';
import { checkForUpdates, reloadWhenIdle } from './update';

applyLastLook();
welcomeBack();
listenToApp();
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
