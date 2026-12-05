<script lang="ts">
  import { Button } from '$lib/components/ui/button/index.js';
  import { Switch } from '$lib/components/ui/switch/index.js';
  import Dialog from './Dialog.svelte';
  import { tagKeys } from '$lib/overlayText';
  import { fromStored, overlayStore, type Overlay } from '$lib/state/overlays.svelte';
  import { settings } from '$lib/state/settings.svelte';
  import { fetchAdditions, importAdditions, presetCount, sync, type AdditionKind, type Additions, type SyncPeer } from '$lib/state/sync.svelte';

  // the device whose additions are shown, and what it has
  let expandedId = $state<string | null>(null);
  let additions = $state<Additions | null>(null);
  let loadError = $state<string | null>(null);

  // what the confirmation is for
  let confirmKind = $state<AdditionKind | null>(null);
  let confirmOpen = $state(false);

  const expandedPeer = $derived(sync.peers.find((peer) => peer.id === expandedId));

  async function load(peer: SyncPeer) {
    additions = null;
    loadError = null;
    try {
      const found = await fetchAdditions(peer.id);
      if (expandedId === peer.id) additions = found;
    } catch (error) {
      if (expandedId === peer.id) loadError = String(error);
    }
  }

  function toggle(peer: SyncPeer) {
    expandedId = expandedId === peer.id ? null : peer.id;
    if (expandedId) load(peer);
  }

  function askImport(kind: AdditionKind) {
    confirmKind = kind;
    confirmOpen = true;
  }

  function confirmImport() {
    if (!additions || !confirmKind) return;
    importAdditions(additions, [confirmKind], true);
    confirmOpen = false;
    if (expandedPeer) load(expandedPeer);
  }

  const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;

  // how an imported version differs from the saved one
  function changeSummary(version: Overlay) {
    const saved = overlayStore.overlays.find((overlay) => overlay.id === version.id);
    if (!saved) return '';
    const before = new Set(tagKeys(fromStored(saved.text)));
    const after = new Set(tagKeys(fromStored(version.text)));
    const added = [...after].filter((tag) => !before.has(tag)).length;
    const removed = [...before].filter((tag) => !after.has(tag)).length;
    const parts = [added && `+${added}`, removed && `−${removed}`].filter(Boolean);
    if (parts.length) parts.push('tags');
    if (saved.name !== version.name) parts.push(`renamed to ${version.name}`);
    return parts.join(' ') || 'other changes';
  }

  function presetLines(found: Additions) {
    const lists = [
      ['NovelAI quality', found.customPresets.novelai.quality],
      ['NovelAI UC', found.customPresets.novelai.uc],
      ['Anima quality', found.customPresets.comfyui.quality],
      ['Anima UC', found.customPresets.comfyui.uc],
    ] as const;
    return lists.flatMap(([list, presets]) => presets.map((preset) => `${list}: ${preset}`));
  }

  // each kind with what's new, in the order they're listed
  const rows = $derived.by(() => {
    if (!additions) return [];
    const overlayParts = [
      additions.overlays.length && `${additions.overlays.length} new`,
      additions.changedOverlays.length && `${additions.changedOverlays.length} changed`,
    ].filter(Boolean);
    return [
      { kind: 'overlays', label: '🧩 Overlays', summary: overlayParts.join(', '), count: additions.overlays.length + additions.changedOverlays.length },
      { kind: 'comfyAddresses', label: '🖥️ ComfyUI servers', summary: `${additions.comfyAddresses.length} new`, count: additions.comfyAddresses.length },
      { kind: 'promptBlacklist', label: '🚫 Blacklist tags', summary: `${additions.promptBlacklist.length} new`, count: additions.promptBlacklist.length },
      { kind: 'customPresets', label: '🏷️ Custom presets', summary: `${presetCount(additions.customPresets)} new`, count: presetCount(additions.customPresets) },
      { kind: 'apiKey', label: '🔑 API key', summary: 'missing here', count: additions.apiKey ? 1 : 0 },
    ].filter((row) => row.count) as { kind: AdditionKind; label: string; summary: string; count: number }[];
  });
</script>

<div class="flex flex-col gap-1.5">
  <div class="flex items-center justify-between gap-2">
    <span class="text-sm">🔄 Sync with other devices</span>
    <Switch bind:checked={settings.syncEnabled} aria-label="Sync with other devices" />
  </div>
  <span class="text-xs opacity-60">
    Lets Bocchi Tagger on other devices on this network import overlays, ComfyUI servers, the blacklist, custom presets and the
    API key from this one, and this one from them. Nothing is ever removed
  </span>

  {#if sync.error}
    <span class="text-xs text-destructive">Couldn't start sync: {sync.error}</span>
  {:else if settings.syncEnabled}
    <div class="flex items-center justify-between gap-2">
      <span class="text-sm">Automatically import additions</span>
      <Switch bind:checked={settings.syncAutoImport} aria-label="Automatically import additions" />
    </div>
    <span class="text-xs opacity-60">
      Adds what other devices have that this one doesn't when they show up and when you come back to the app. Overlays
      deleted here aren't brought back, and changes to ones you have only come in with Import
    </span>

    {#each sync.peers as peer (peer.id)}
      <div class="flex flex-col rounded-lg bg-card text-sm">
        <button
          type="button"
          class="flex cursor-pointer items-center justify-between gap-2 px-2 py-1.5 text-left"
          aria-expanded={expandedId === peer.id}
          onclick={() => toggle(peer)}
        >
          <span class="min-w-0 truncate">{peer.name}</span>
          <span class="shrink-0 text-xs opacity-60">{expandedId === peer.id ? '▾' : '▸'}</span>
        </button>
        {#if expandedId === peer.id}
          <div class="flex flex-col gap-1 border-t border-border px-2 py-1.5">
            {#if loadError}
              <span class="text-xs text-destructive">{loadError}</span>
            {:else if !additions}
              <span class="text-xs opacity-60">Checking…</span>
            {:else}
              {#each rows as row (row.kind)}
                <div class="flex items-center justify-between gap-2">
                  <span class="min-w-0 truncate">{row.label} <span class="text-xs opacity-60">{row.summary}</span></span>
                  <Button variant="outline" size="xs" onclick={() => askImport(row.kind)}>Import</Button>
                </div>
              {:else}
                <span class="text-xs opacity-60">Nothing new, this device has everything {peer.name} has</span>
              {/each}
            {/if}
          </div>
        {/if}
      </div>
    {:else}
      <span class="text-xs opacity-60">No other devices found</span>
    {/each}
  {/if}
</div>

<Dialog bind:open={confirmOpen} title="Import from {expandedPeer?.name ?? 'device'}" focusesField={false}>
  {#if additions && confirmKind}
    <div class="flex max-h-80 flex-col gap-2 overflow-y-auto text-sm">
      {#if confirmKind === 'overlays'}
        {#if additions.overlays.length}
          <span class="font-medium">Add {plural(additions.overlays.length, 'overlay')}</span>
          <ul class="list-disc pl-5 opacity-80">
            {#each additions.overlays as overlay (overlay.id)}<li>{overlay.name}</li>{/each}
          </ul>
        {/if}
        {#if additions.changedOverlays.length}
          <span class="font-medium">Replace {plural(additions.changedOverlays.length, 'overlay')} with {expandedPeer?.name}'s version</span>
          <ul class="list-disc pl-5 opacity-80">
            {#each additions.changedOverlays as version (version.id)}
              <li>
                {overlayStore.overlays.find((overlay) => overlay.id === version.id)?.name ?? version.name}
                <span class="text-xs opacity-70">{changeSummary(version)}</span>
              </li>
            {/each}
          </ul>
        {/if}
      {:else if confirmKind === 'comfyAddresses'}
        <span class="font-medium">Add {plural(additions.comfyAddresses.length, 'ComfyUI server')}</span>
        <ul class="list-disc pl-5 font-mono text-xs opacity-80">
          {#each additions.comfyAddresses as address (address)}<li>{address}</li>{/each}
        </ul>
      {:else if confirmKind === 'promptBlacklist'}
        <span class="font-medium">Add {plural(additions.promptBlacklist.length, 'tag')} to the blacklist</span>
        <span class="opacity-80">{additions.promptBlacklist.join(', ')}</span>
      {:else if confirmKind === 'customPresets'}
        <span class="font-medium">Add {plural(presetCount(additions.customPresets), 'custom preset')}</span>
        <ul class="list-disc pl-5 opacity-80">
          {#each presetLines(additions) as line (line)}<li>{line}</li>{/each}
        </ul>
      {:else if confirmKind === 'apiKey'}
        <span>Use {expandedPeer?.name}'s NovelAI API key on this device, which has none</span>
      {/if}
    </div>
    <div class="flex justify-end gap-2">
      <Button variant="ghost" onclick={() => (confirmOpen = false)}>Cancel</Button>
      <Button onclick={confirmImport}>Import</Button>
    </div>
  {/if}
</Dialog>
