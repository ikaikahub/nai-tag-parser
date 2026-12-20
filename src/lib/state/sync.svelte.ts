import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { untrack } from 'svelte';
import { androidBridge } from '$lib/android';
import { renameSpans } from '$lib/overlayText';
import { tagKey } from '$lib/tags';
import { flushModelSettings, loraAliases, prompt } from './generate.svelte';
import { flushPersisted } from './persisted.svelte';
import {
  changedOverlays,
  importOverlays,
  overlayAdditions,
  overlayStore,
  takeOverlayVersion,
  withNewSyntax,
  type Overlay,
} from './overlays.svelte';
import { comfyAddresses, settings } from './settings.svelte';

// other devices on the network can import this one's overlays and settings, and this one theirs. nothing is ever
// removed. automatic importing only adds, the Import button in settings can also take on another device's edits.
// see sync.rs
type Presets = typeof settings.customPresets;

type Shared = {
  overlays: Overlay[];
  comfyAddresses: string[];
  promptBlacklist: string[];
  customPresets: Presets;
  apiKey: string | null;
  // by LoRA file name, see loraAliases
  loraAliases: Record<string, string>;
};

export type SyncPeer = { id: string; name: string };

// what a device has that this one doesn't. changedOverlays and changedLoraAliases: its versions of ones here that differ
export type Additions = Shared & { changedOverlays: Overlay[]; changedLoraAliases: Record<string, string> };
export type AdditionKind = keyof Shared;

const SHARE_DELAY_MS = 1000;
const REIMPORT_AFTER_MS = 10 * 1000;
const PRESET_LISTS = [
  ['novelai', 'quality'],
  ['novelai', 'uc'],
  ['comfyui', 'quality'],
  ['comfyui', 'uc'],
] as const;

// error: why sync couldn't start
export const sync = $state({ peers: [] as SyncPeer[], error: null as string | null });

function sharedState(): Shared {
  return $state.snapshot({
    overlays: overlayStore.overlays,
    comfyAddresses: comfyAddresses(),
    promptBlacklist: settings.promptBlacklist,
    customPresets: settings.customPresets,
    apiKey: settings.apiKey,
    loraAliases,
  });
}

export const presetCount = (presets: Presets) => PRESET_LISTS.reduce((count, [backend, kind]) => count + presets[backend][kind].length, 0);

// skippedOverlayIds leaves out overlays on top of the ones saved here
export async function fetchAdditions(device: string, skippedOverlayIds?: ReadonlySet<string>): Promise<Additions> {
  // a device that hasn't shared anything yet answers null
  const shared = (await invoke<Partial<Shared> | null>('sync_fetch', { device })) ?? {};
  const addresses = new Set(comfyAddresses());
  const blacklisted = new Set(settings.promptBlacklist.map(tagKey));
  const customPresets: Presets = { novelai: { quality: [], uc: [] }, comfyui: { quality: [], uc: [] } };
  for (const [backend, kind] of PRESET_LISTS) {
    const saved = settings.customPresets[backend][kind];
    customPresets[backend][kind] = (shared.customPresets?.[backend]?.[kind] ?? []).filter((preset) => !saved.includes(preset));
  }
  // a device that's still on the old prompt syntax
  const incomingOverlays = withNewSyntax(shared.overlays ?? []);
  // an alias cleared there isn't offered. one cleared here is kept as empty, so it only comes back with Import
  const offeredAliases = Object.entries(shared.loraAliases ?? {}).filter(([, alias]) => alias);
  return {
    overlays: overlayAdditions(incomingOverlays, skippedOverlayIds),
    changedOverlays: changedOverlays(incomingOverlays),
    comfyAddresses: (shared.comfyAddresses ?? []).filter((address) => !addresses.has(address.trim())),
    promptBlacklist: (shared.promptBlacklist ?? []).filter((tag) => !blacklisted.has(tagKey(tag))),
    customPresets,
    // only fills in a missing key
    apiKey: settings.apiKey ? null : (shared.apiKey ?? null),
    loraAliases: Object.fromEntries(offeredAliases.filter(([file]) => !(file in loraAliases))),
    changedLoraAliases: Object.fromEntries(offeredAliases.filter(([file, alias]) => file in loraAliases && loraAliases[file] !== alias)),
  };
}

// withChanges also replaces overlays saved here with the other device's versions
export async function importAdditions(additions: Additions, kinds: readonly AdditionKind[], withChanges = false) {
  for (const kind of kinds) {
    if (kind === 'overlays') {
      importOverlays(additions.overlays);
      if (!withChanges) continue;
      for (const version of additions.changedOverlays) {
        const names = takeOverlayVersion(version);
        // the prompt's /o, /t and /co lines follow a rename, so its boxes stay ticked
        if (names && names.oldName !== names.newName) {
          prompt.text = renameSpans(prompt.text, (name) => (name === names.oldName ? names.newName : undefined));
        }
      }
    } else if (kind === 'comfyAddresses') settings.comfyAddresses = [...(settings.comfyAddresses ?? []), ...additions.comfyAddresses];
    else if (kind === 'promptBlacklist') settings.promptBlacklist.push(...additions.promptBlacklist);
    else if (kind === 'customPresets') {
      for (const [backend, kind] of PRESET_LISTS) settings.customPresets[backend][kind].push(...additions.customPresets[backend][kind]);
    } else if (kind === 'apiKey' && additions.apiKey && !settings.apiKey) settings.apiKey = additions.apiKey;
    else if (kind === 'loraAliases') {
      Object.assign(loraAliases, additions.loraAliases);
      if (withChanges) Object.assign(loraAliases, additions.changedLoraAliases);
    }
  }
  await Promise.all([
    kinds.includes('overlays') && (additions.overlays.length || withChanges) && flushPersisted(overlayStore),
    kinds.includes('overlays') && withChanges && flushPersisted(prompt),
    kinds.includes('loraAliases') && (Object.keys(additions.loraAliases).length || withChanges) && flushModelSettings(),
    kinds.some(kind => kind !== 'overlays' && kind !== 'loraAliases') &&
      (withChanges || additions.comfyAddresses.length || additions.promptBlacklist.length || presetCount(additions.customPresets) || additions.apiKey) &&
      flushPersisted(settings),
  ]);
}

const ALL_KINDS: readonly AdditionKind[] = ['overlays', 'comfyAddresses', 'promptBlacklist', 'customPresets', 'apiKey', 'loraAliases'];

// overlays deleted here aren't brought back
async function autoImport(device: string) {
  try {
    await importAdditions(await fetchAdditions(device, new Set(overlayStore.removedIds)), ALL_KINDS);
  } catch (error) {
    console.warn(`Couldn't import from ${device}`, error);
  }
}

// with automatic importing on, a device's additions come in when it shows up and when this app comes back into view
export async function startSync() {
  // the network was closed to sync when it started, so it starts again
  addEventListener('localnetworkgranted', async () => {
    if (!settings.syncEnabled) return;
    await invoke('sync_set_enabled', { enabled: false });
    await invoke('sync_set_enabled', { enabled: true });
  });
  await listen<SyncPeer[]>('sync-peers', ({ payload }) => (sync.peers = payload));
  await listen<string>('sync-peer-found', ({ payload }) => {
    if (settings.syncAutoImport) autoImport(payload);
  });
  sync.peers = await invoke<SyncPeer[]>('sync_peers');

  $effect.root(() => {
    $effect(() => {
      const enabled = settings.syncEnabled;
      sync.error = null;
      androidBridge()?.setSyncing(enabled);
      invoke('sync_set_enabled', { enabled }).catch((error) => {
        sync.error = String(error);
      });
    });

    // turning automatic importing on imports what the devices already found have right away
    $effect(() => {
      if (!settings.syncEnabled || !settings.syncAutoImport) return;
      untrack(() => {
        for (const peer of sync.peers) autoImport(peer.id);
      });
    });

    let timer: ReturnType<typeof setTimeout> | undefined;
    $effect(() => {
      clearTimeout(timer);
      if (!settings.syncEnabled) return;
      const shared = sharedState();
      timer = setTimeout(() => invoke('sync_share', { shared }), SHARE_DELAY_MS);
    });
  });

  let lastImportedAt = Date.now();
  const importIfStale = () => {
    if (!settings.syncEnabled || !settings.syncAutoImport) return;
    if (document.visibilityState !== 'visible' || Date.now() - lastImportedAt < REIMPORT_AFTER_MS) return;
    lastImportedAt = Date.now();
    for (const peer of sync.peers) autoImport(peer.id);
  };
  addEventListener('focus', importIfStale);
  document.addEventListener('visibilitychange', importIfStale);
}
