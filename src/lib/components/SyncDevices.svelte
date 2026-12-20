<script lang="ts">
  import { Button } from '$lib/components/ui/button/index.js';
  import { Switch } from '$lib/components/ui/switch/index.js';
  import Dialog from './Dialog.svelte';
  import InfoTip from './InfoTip.svelte';
  import { tagKeys } from '$lib/overlayText';
  import { loraName } from '$lib/comfy';
  import { loraAliases } from '$lib/state/generate.svelte';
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

  // the section of the expanded device whose things are listed
  let expandedKind = $state<AdditionKind | null>(null);

  // refreshing keeps showing the old list until the new one is in, so it doesn't flicker after an import
  async function load(peer: SyncPeer, refreshing = false) {
    if (!refreshing) additions = null;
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
    expandedKind = null;
    if (expandedId) load(peer);
  }

  function askImport(kind: AdditionKind) {
    confirmKind = kind;
    confirmOpen = true;
  }

  async function applyImport(data: Additions, kind: AdditionKind) {
    const peer = expandedPeer;
    try {
      await importAdditions(data, [kind], true);
      if (peer && expandedId === peer.id) await load(peer, true);
    } catch (error) {
      if (peer && expandedId === peer.id) loadError = 'Could not save import: ' + String(error);
    }
  }

  function confirmImport() {
    if (!additions || !confirmKind) return;
    void applyImport(additions, confirmKind);
    confirmOpen = false;
  }

  // one thing of a section. only: the additions with just this thing in its list
  type Item = { key: string; label: string; detail?: string; overlay?: Overlay; only: Partial<Additions> };

  // one thing on its own needs no confirming
  function importItem(kind: AdditionKind, item: Item) {
    if (!additions) return;
    void applyImport({ ...additions, overlays: [], changedOverlays: [], loraAliases: {}, changedLoraAliases: {}, ...item.only }, kind);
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

  function presetItems(found: Additions): Item[] {
    const lists = [
      ['novelai', 'quality', 'NovelAI quality'],
      ['novelai', 'uc', 'NovelAI UC'],
      ['comfyui', 'quality', 'Anima quality'],
      ['comfyui', 'uc', 'Anima UC'],
    ] as const;
    return lists.flatMap(([backend, list, listName]) =>
      found.customPresets[backend][list].map((preset) => {
        const customPresets: Additions['customPresets'] = { novelai: { quality: [], uc: [] }, comfyui: { quality: [], uc: [] } };
        customPresets[backend][list] = [preset];
        return { key: `${backend}/${list}/${preset}`, label: preset, detail: listName, only: { customPresets } };
      }),
    );
  }

  // each kind with what's new, in the order they're listed. the API key is one thing and isn't listed
  const rows = $derived.by(() => {
    if (!additions) return [];
    const found = additions;
    const overlayParts = [
      found.overlays.length && `${found.overlays.length} new`,
      found.changedOverlays.length && `${found.changedOverlays.length} changed`,
    ].filter(Boolean);
    const overlayItems: Item[] = [
      ...found.overlays.map((overlay) => ({ key: overlay.id, label: overlay.name, overlay, only: { overlays: [overlay] } })),
      ...found.changedOverlays.map((version) => ({
        key: version.id,
        label: overlayStore.overlays.find((overlay) => overlay.id === version.id)?.name ?? version.name,
        detail: changeSummary(version),
        overlay: version,
        only: { changedOverlays: [version] },
      })),
    ];
    const newAliases = Object.entries(found.loraAliases);
    const changedAliases = Object.entries(found.changedLoraAliases);
    const aliasParts = [newAliases.length && `${newAliases.length} new`, changedAliases.length && `${changedAliases.length} changed`].filter(Boolean);
    const aliasItems: Item[] = [
      ...newAliases.map(([file, alias]) => ({ key: file, label: alias, detail: loraName(file), only: { loraAliases: { [file]: alias } } })),
      ...changedAliases.map(([file, alias]) => ({
        key: file,
        label: alias,
        detail: `${loraName(file)}, here ${loraAliases[file] || 'none'}`,
        only: { changedLoraAliases: { [file]: alias } },
      })),
    ];
    return [
      { kind: 'overlays', label: '🧩 Overlays', summary: overlayParts.join(', '), items: overlayItems },
      { kind: 'loraAliases', label: '🎛️ LoRA aliases', summary: aliasParts.join(', '), items: aliasItems },
      {
        kind: 'comfyAddresses',
        label: '🖥️ ComfyUI servers',
        summary: `${found.comfyAddresses.length} new`,
        items: found.comfyAddresses.map((address) => ({ key: address, label: address, only: { comfyAddresses: [address] } })),
      },
      {
        kind: 'promptBlacklist',
        label: '🚫 Blacklist tags',
        summary: `${found.promptBlacklist.length} new`,
        items: found.promptBlacklist.map((tag) => ({ key: tag, label: tag, only: { promptBlacklist: [tag] } })),
      },
      { kind: 'customPresets', label: '🏷️ Custom presets', summary: `${presetCount(found.customPresets)} new`, items: presetItems(found) },
      { kind: 'apiKey', label: '🔑 API key', summary: 'missing here', items: [] },
    ].filter((row) => (row.kind === 'apiKey' ? !!found.apiKey : row.items.length)) as { kind: AdditionKind; label: string; summary: string; items: Item[] }[];
  });
</script>

<div class="flex flex-col gap-1.5">
  <div class="flex items-center justify-between gap-2">
    <span class="flex items-center gap-1.5 text-sm">
      🔄 Sync with other devices
      <InfoTip label="About sync">
        Lets Bocchi Tagger on other devices on this network import overlays, LoRA aliases, ComfyUI servers, the blacklist, custom presets
        and the API key from this one, and this one from them. Nothing is ever removed
      </InfoTip>
    </span>
    <Switch bind:checked={settings.syncEnabled} aria-label="Sync with other devices" />
  </div>

  {#if sync.error}
    <span class="text-xs text-destructive">Couldn't start sync: {sync.error}</span>
  {:else if settings.syncEnabled}
    <div class="flex items-center justify-between gap-2">
      <span class="flex items-center gap-1.5 text-sm">
        Automatically import additions
        <InfoTip label="About automatic importing">
          Adds what other devices have that this one doesn't when they show up and when you come back to the app. Overlays
          deleted here aren't brought back, and changes to ones you have only come in with Import
        </InfoTip>
      </span>
      <Switch bind:checked={settings.syncAutoImport} aria-label="Automatically import additions" />
    </div>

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
                  {#if row.items.length}
                    <button
                      type="button"
                      class="flex min-w-0 flex-1 cursor-pointer items-center gap-1.5 text-left"
                      aria-expanded={expandedKind === row.kind}
                      onclick={() => (expandedKind = expandedKind === row.kind ? null : row.kind)}
                    >
                      <span class="min-w-0 truncate">{row.label} <span class="text-xs opacity-60">{row.summary}</span></span>
                      <span class="shrink-0 text-xs opacity-60">{expandedKind === row.kind ? '▾' : '▸'}</span>
                    </button>
                  {:else}
                    <span class="min-w-0 truncate">{row.label} <span class="text-xs opacity-60">{row.summary}</span></span>
                  {/if}
                  <Button variant="outline" size="xs" onclick={() => askImport(row.kind)}>
                    {row.items.length > 1 ? 'Import all' : 'Import'}
                  </Button>
                </div>
                {#if expandedKind === row.kind}
                  <div class="ml-1 flex flex-col gap-1 border-l border-border pl-2">
                    {#each row.items as item (item.key)}
                      <div class="flex items-center justify-between gap-2">
                        <span class="flex min-w-0 items-center gap-1.5">
                          <span class="min-w-0 truncate">{item.label}</span>
                          {#if item.detail}<span class="shrink-0 text-xs opacity-60">{item.detail}</span>{/if}
                          {#if item.overlay}
                            <InfoTip label="Tags of {item.label}">
                              <span class="font-mono break-words whitespace-pre-wrap">{fromStored(item.overlay.text)}</span>
                            </InfoTip>
                          {/if}
                        </span>
                        <Button variant="outline" size="xs" onclick={() => importItem(row.kind, item)}>Import</Button>
                      </div>
                    {/each}
                  </div>
                {/if}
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
          {#each presetItems(additions) as item (item.key)}<li>{item.detail}: {item.label}</li>{/each}
        </ul>
      {:else if confirmKind === 'loraAliases'}
        {@const newAliases = Object.entries(additions.loraAliases)}
        {@const changedAliases = Object.entries(additions.changedLoraAliases)}
        {#if newAliases.length}
          <span class="font-medium">Add {newAliases.length} LoRA {newAliases.length === 1 ? 'alias' : 'aliases'}</span>
          <ul class="list-disc pl-5 opacity-80">
            {#each newAliases as [file, alias] (file)}<li>{alias} <span class="text-xs opacity-70">{loraName(file)}</span></li>{/each}
          </ul>
        {/if}
        {#if changedAliases.length}
          <span class="font-medium">Replace {changedAliases.length} LoRA {changedAliases.length === 1 ? 'alias' : 'aliases'} with {expandedPeer?.name}'s</span>
          <ul class="list-disc pl-5 opacity-80">
            {#each changedAliases as [file, alias] (file)}
              <li>{loraAliases[file] || loraName(file)} → {alias}</li>
            {/each}
          </ul>
        {/if}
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
