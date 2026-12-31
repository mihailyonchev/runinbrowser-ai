import { registerSW } from "virtual:pwa-register";
import { createStore } from "../../chat/stores/createStore";

/**
 * Saves the app itself (pages, scripts, fonts, PDF reader) so the site opens without a
 * connection. Model weights are separate: WebLLM keeps those in its own caches.
 */

const UPDATE_CHECK_INTERVAL_MS = 60 * 60 * 1000;

/** Prefix of the caches that hold the app. They are not user data, so "clear" leaves them. */
const APP_CACHE_PREFIX = "workbox-";
export const isAppCache = (name: string) => name.startsWith(APP_CACHE_PREFIX);

export const offlineAppStore = createStore({
  /** The app is fully saved on this device. */
  isSaved: false,
  /** A newer version is downloaded and waiting for a reload. */
  hasUpdate: false,
});

let activateUpdate: (() => Promise<void>) | undefined;

/** Reload into the version that is waiting. */
export function applyUpdate() {
  void activateUpdate?.();
}

export function dismissUpdate() {
  offlineAppStore.set((state) => ({ ...state, hasUpdate: false }));
}

export function setUpOfflineApp() {
  if (!("serviceWorker" in navigator)) return;

  activateUpdate = registerSW({
    onNeedRefresh: () => offlineAppStore.set((state) => ({ ...state, hasUpdate: true })),
    onRegisteredSW: (_url, registration) => {
      if (!registration) return;
      // Browsers look for updates on page load, but a chat tab can stay open for days
      let lastCheck = Date.now();
      document.addEventListener("visibilitychange", () => {
        const isDue = Date.now() - lastCheck > UPDATE_CHECK_INTERVAL_MS;
        if (document.visibilityState !== "visible" || !navigator.onLine || !isDue) return;
        lastCheck = Date.now();
        registration.update().catch(() => undefined);
      });
    },
  });

  // Resolves once a worker is active, which only happens after every file was saved
  void navigator.serviceWorker.ready.then(() =>
    offlineAppStore.set((state) => ({ ...state, isSaved: true })),
  );
}

/** Ask the browser not to clear downloaded models when disk space runs low. It may refuse. */
export function requestPersistentStorage() {
  navigator.storage?.persist?.().catch(() => undefined);
}
