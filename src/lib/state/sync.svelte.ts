import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { overlayStore, putSyncedOverlay, type Overlay } from './overlays.svelte';
import { settings } from './settings.svelte';

// overlays, ComfyUI addresses and the API key are the same on every device on the network, see sync.rs
const OVERLAY_PREFIX = 'overlay:';
// edits made in a row go out together
const RECORD_DELAY_MS = 1000;
const RESYNC_AFTER_MS = 10 * 1000;

export type SyncPeer = { id: string; name: string; lastSynced: number | null };

// error: why sync couldn't start
export const syncPeers = $state({ list: [] as SyncPeer[], error: null as string | null });

function syncedState() {
  const state: Record<string, unknown> = {
    apiKey: settings.apiKey,
    comfyAddresses: settings.comfyAddresses ?? [],
    promptBlacklist: settings.promptBlacklist,
    customPresets: settings.customPresets,
  };
  for (const overlay of overlayStore.overlays) state[`${OVERLAY_PREFIX}${overlay.id}`] = overlay;
  return $state.snapshot(state);
}

function applyReceived(received: Record<string, unknown>) {
  for (const [key, value] of Object.entries(received)) {
    if (key === 'apiKey') settings.apiKey = value as string | null;
    else if (key === 'comfyAddresses') settings.comfyAddresses = (value as string[] | null) ?? [];
    else if (key === 'promptBlacklist') settings.promptBlacklist = (value as string[] | null) ?? [];
    else if (key === 'customPresets' && value) settings.customPresets = value as typeof settings.customPresets;
    else if (key.startsWith(OVERLAY_PREFIX)) putSyncedOverlay(key.slice(OVERLAY_PREFIX.length), value as Overlay | null);
  }
}

// MainActivity.kt's, which lets Bonjour through Wi-Fi and asks for the local network permission
type AndroidBridge = { setSyncing(syncing: boolean): void };
const androidBridge = () => (window as { BocchiAndroid?: AndroidBridge }).BocchiAndroid;

// syncs at launch, after every change and when the app comes back into view
export async function startSync() {
  // the network was closed to sync when it started, so it starts again
  addEventListener('localnetworkgranted', async () => {
    if (!settings.syncEnabled) return;
    await invoke('sync_set_enabled', { enabled: false });
    await invoke('sync_set_enabled', { enabled: true });
  });
  await listen<Record<string, unknown>>('sync-received', ({ payload }) => applyReceived(payload));
  await listen<SyncPeer[]>('sync-peers', ({ payload }) => (syncPeers.list = payload));
  syncPeers.list = await invoke<SyncPeer[]>('sync_peers');

  $effect.root(() => {
    $effect(() => {
      const enabled = settings.syncEnabled;
      syncPeers.error = null;
      androidBridge()?.setSyncing(enabled);
      invoke('sync_set_enabled', { enabled }).catch((error) => {
        syncPeers.error = String(error);
      });
    });

    // what another device sent comes back through here too, sync.rs ignores what it already has. edits made while
    // sync is off are recorded once it's turned on, as newer than anything from before
    let timer: ReturnType<typeof setTimeout> | undefined;
    $effect(() => {
      clearTimeout(timer);
      if (!settings.syncEnabled) return;
      const state = syncedState();
      timer = setTimeout(() => invoke('sync_record', { state }), RECORD_DELAY_MS);
    });
  });

  let lastSyncedAt = Date.now();
  const syncIfStale = () => {
    if (!settings.syncEnabled || document.visibilityState !== 'visible' || Date.now() - lastSyncedAt < RESYNC_AFTER_MS) return;
    lastSyncedAt = Date.now();
    invoke('sync_now');
  };
  addEventListener('focus', syncIfStale);
  document.addEventListener('visibilitychange', syncIfStale);
}
