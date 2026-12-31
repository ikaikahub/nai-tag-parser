<script lang="ts">
  import { Switch } from '$lib/components/ui/switch/index.js';
  import { Input } from '$lib/components/ui/input/index.js';
  import { Kbd } from '$lib/components/ui/kbd/index.js';
  import { Badge } from '$lib/components/ui/badge/index.js';
  import { Button } from '$lib/components/ui/button/index.js';
  import '../app.css';
  import { asset } from '$app/paths';
  import Dialog from '$lib/components/Dialog.svelte';
  import { Toaster } from '$lib/components/ui/sonner/index.js';
  import PromptText from '$lib/components/PromptText.svelte';
  import UpdateNotice, { checkForUpdate, updates } from '$lib/components/UpdateNotice.svelte';
  import InfoTip from '$lib/components/InfoTip.svelte';
  import CreateOverlay from '$lib/components/CreateOverlay.svelte';
  import BooruBrowser from '$lib/components/BooruBrowser.svelte';
  import ComfyServerList from '$lib/components/ComfyServerList.svelte';
  import SyncDevices from '$lib/components/SyncDevices.svelte';
  import { exportBackup, importBackup } from '$lib/backup.svelte';
  import { account, refreshAccount } from '$lib/state/account.svelte';
  import { comfyAddresses, settings } from '$lib/state/settings.svelte';
  import { generationSettings } from '$lib/state/generate.svelte';
  import { comfyModel } from '$lib/comfy';
  import { comfyUnavailable } from '$lib/state/comfy.svelte';
  import { moveFavouritePrompts } from '$lib/state/favourites.svelte';
  import { startSync } from '$lib/state/sync.svelte';
  import { linkOldCandidates } from '$lib/state/promptGenerator.svelte';
  import { gallery } from '$lib/state/history.svelte';
  import { onMount } from 'svelte';
  import { SvelteSet } from 'svelte/reactivity';
  import { page } from '$app/state';
  import GeneratePage from './+page.svelte';
  import SuggestPage from './suggest/+page.svelte';
  import TagsPage from './tags/+page.svelte';
  import HistoryPage from './history/+page.svelte';
  import { parseTags, tagKey } from '$lib/tags';

  let { children } = $props();

  const TABS = [
    { href: '/', label: 'Generate', emoji: '🖌️', component: GeneratePage },
    { href: '/history', label: 'Gallery', emoji: '🍆', component: HistoryPage },
    { href: '/suggest', label: 'Suggest', emoji: '🔎', component: SuggestPage },
    { href: '/tags', label: 'Tags', emoji: '🏷️', component: TagsPage },
  ];

  // the Gallery holds what makes previews, which the Tags tab sends its tag lists to, so it's there from the start
  const openedTabs = new SvelteSet<string>(['/history']);
  const onTab = $derived(TABS.some((tab) => tab.href === page.route.id));

  $effect(() => {
    if (onTab) openedTabs.add(page.route.id!);
  });

  // a tab picked while partly scrolled out of the bar comes into view
  let tabBar = $state<HTMLElement>();
  $effect(() => {
    void page.route.id;
    tabBar?.querySelector('[aria-current]')?.scrollIntoView({ inline: 'nearest', block: 'nearest' });
  });

  let settingsOpen = $state(false);
  let helpOpen = $state(false);
  let booruOpen = $state(false);

  const PROMPT_EXAMPLE = `tags placed anywhere are included in the base prompt
/c starts a character, which ends at the end of the line

/u denotes base undesired content

more base tags

/u more undesired content

/c character #2
/u undesired content for that character
/x extras: tags that go with whoever is in this character, which a template saves but the character doesn't
/u undesired extras

// text after this until the end of the line will be disabled
/c //disabled character /u their undesired content

/c character #3 /u undesired content /c character #4`;

  const KEYBINDS: readonly (readonly [keys: string[], action: string])[] = [
    [['Enter'], 'Generate (new line on mobile)'],
    [['Shift', 'Enter'], 'New line in the prompt'],
    [['↑', '↓', '←', '→'], 'Previous / next generation'],
    [['Ctrl', 'Scroll'], 'Zoom an image'],
    [['Esc'], 'Close a panel'],
  ];

  // without a key nothing can generate, so a visit starts by asking for one
  // Anima models run on ComfyUI and need no NovelAI key
  let keyPromptOpen = $state(!settings.apiKey && !comfyModel(generationSettings.model));
  let keyInput = $state('');

  function saveKey(e: SubmitEvent) {
    e.preventDefault();
    const key = keyInput.trim();
    if (!key) return;
    settings.apiKey = key;
    keyPromptOpen = false;
    refreshAccount();
  }
  let backupMessage = $state('');

  onMount(refreshAccount);
  onMount(() => void moveFavouritePrompts());
  onMount(() => void startSync());
  onMount(() => {
    linkOldCandidates().then((linked) => {
      if (linked) gallery.reload();
    });
  });

  // the app has started, so the plain HTML loading screen from app.html can fade away
  onMount(() => {
    const splash = document.getElementById('splash');
    if (!splash) return;
    splash.classList.add('leaving');
    setTimeout(() => splash.remove(), 300);
  });

  async function importFile() {
    backupMessage = '📂 Choose a backup file…';
    try {
      const imported = await importBackup();
      backupMessage = imported ? `✅ Imported ${imported.overlays} overlays and ${imported.prompts} favourites` : '';
      if (imported) refreshAccount();
    } catch (error) {
      backupMessage = `⚠️ ${error instanceof Error ? error.message : String(error)}`;
    }
  }

  async function exportFile() {
    backupMessage = '';
    try {
      if (await exportBackup()) backupMessage = '✅ Backup saved';
    } catch (error) {
      backupMessage = `⚠️ ${error instanceof Error ? error.message : String(error)}`;
    }
  }
</script>

<div class="flex h-dvh flex-col">
  <header
    class="flex h-[calc(2.5rem+env(safe-area-inset-top))] shrink-0 items-center gap-4 border-b border-border bg-card px-3 pt-[env(safe-area-inset-top)] md:h-[calc(3rem+env(safe-area-inset-top))]"
  >
    <div class="flex h-full min-w-0 flex-1 items-center gap-2 text-sm font-semibold">
      <img src={asset('/favicon.png')} alt="" class="size-6 shrink-0" /><span class="shrink-0 max-md:hidden">Bocchi Tagger</span>
      <!-- the tabs scroll sideways when the screen is too narrow for all of them -->
      <nav bind:this={tabBar} class="flex h-full min-w-0 gap-1 overflow-x-auto font-normal [scrollbar-width:none]">
        {#each TABS as tab (tab.href)}
          {@const active = page.route.id === tab.href}
          <a
            href={tab.href}
            draggable="false"
            title={tab.label}
            aria-current={active ? 'page' : undefined}
            class={[
              'flex h-full shrink-0 items-center gap-1 border-b-2 px-1.5 text-xs whitespace-nowrap transition-colors md:gap-2 md:px-3 md:text-sm',
              active ? 'border-primary text-primary' : 'border-transparent opacity-70 hover:opacity-100',
            ]}
          >
            <span>{tab.emoji}</span>{tab.label}
          </a>
        {/each}
      </nav>
      <Button variant="ghost" size="icon-sm" class="shrink-0" title="Browse Danbooru / Gelbooru / nhentai" onclick={() => (booruOpen = true)}>🌐</Button>
      <Button variant="ghost" size="icon-sm" class="shrink-0" title="Help" onclick={() => (helpOpen = true)}>❓</Button>
    </div>
    {#if account.usage}
      <div class="ml-auto flex gap-4 text-sm max-md:hidden">
        <span title="Opus generations left">{account.usage.opus_percentage}%</span>
        <span class="font-semibold">{(account.usage.fixed_anlas + account.usage.purchased_anlas).toLocaleString()} Anlas</span>
      </div>
    {/if}
    <Button
      variant="ghost"
      size="icon-sm"
      class={[!account.usage && 'ml-auto']}
      title="Settings"
      onclick={() => {
        backupMessage = '';
        settingsOpen = true;
      }}
    >
      ⚙️
    </Button>
  </header>

  <main class="relative min-h-0 min-w-0 flex-1">
    <!-- a tab's page stays mounted once it's been opened, hidden while another tab shows, so it keeps what was going on -->
    {#each TABS as tab (tab.href)}
      {#if openedTabs.has(tab.href) || page.route.id === tab.href}
        <div class={['absolute inset-0', page.route.id !== tab.href && 'invisible']} inert={page.route.id !== tab.href}>
          <tab.component />
        </div>
      {/if}
    {/each}
    {#if !onTab}
      {@render children()}
    {/if}
  </main>
</div>

<Toaster position="bottom-center" />

<Dialog bind:open={keyPromptOpen} title="🔑 Add your NovelAI API key">
  <form class="flex flex-col gap-3" onsubmit={saveKey}>
    <p class="text-sm opacity-80">
      A NovelAI API key is required to use Bocchi Tagger. The key is stored locally on this device.
    </p>
    <Input class="w-full font-mono" name="apiKey" autocomplete="off" placeholder="pst-..." bind:value={keyInput} />
    <p class="text-xs opacity-60">NovelAI → Account Settings → Get Persistent API Token</p>
    <Button type="submit" disabled={!keyInput.trim()}>Save</Button>
  </form>
</Dialog>

<Dialog bind:open={helpOpen} title="How to use Bocchi Tagger">
  <div class="flex flex-col gap-3">
    <h4 class="font-semibold">Prompt syntax</h4>
    <div class="rounded-lg bg-card p-3 text-sm leading-6 break-words whitespace-pre-wrap">
      <PromptText text={PROMPT_EXAMPLE} />
    </div>

    <h4 class="mt-2 font-semibold">Keybinds</h4>
    <ul class="flex flex-col gap-2 text-sm">
      {#each KEYBINDS as [keys, action] (action)}
        <li class="flex items-center justify-between gap-3">
          <span class="flex gap-1">
            {#each keys as key (key)}<Kbd>{key}</Kbd>{/each}
          </span>
          <span class="text-right opacity-80">{action}</span>
        </li>
      {/each}
    </ul>
  </div>
</Dialog>

<Dialog bind:open={comfyUnavailable.open} title="🖥️ ComfyUI unavailable">
  <p class="text-sm opacity-80">
    {#if comfyAddresses().length}
      Couldn't reach any configured ComfyUI server ({comfyAddresses().join(', ')}). Check that it's running and that the addresses in ⚙️ Settings are right.
    {:else}
      No ComfyUI servers are configured. Add one in ⚙️ Settings.
    {/if}
  </p>
</Dialog>

<Dialog bind:open={settingsOpen} title="Settings" focusesField={false}>
  <div class="flex flex-col gap-4">
    <label class="flex flex-col gap-1">
      <span class="flex items-center gap-1.5 text-sm">
        🔑 API key
        <InfoTip label="Where to get the API key">NovelAI → Account Settings → Get Persistent API Token</InfoTip>
      </span>
      <Input
        class="w-full font-mono"
        name="apiKey"
        autocomplete="off"
        placeholder="pst-..."
        bind:value={() => settings.apiKey ?? '', (key) => (settings.apiKey = key.trim() || null)}
        onchange={refreshAccount}
      />
      {#if account.error}<span class="text-xs text-destructive">{account.error}</span>{/if}
    </label>

    <div class="flex items-center justify-between gap-2">
      <span class="text-sm">📡 Stream image generation</span>
      <Switch bind:checked={settings.streamGeneration} aria-label="Stream image generation" />
    </div>
    <div class="flex items-center justify-between gap-2">
      <span class="text-sm">🌫️ Blur streamed previews</span>
      <Switch bind:checked={settings.blurStreamed} aria-label="Blur streamed previews" />
    </div>
    <div class="flex items-center justify-between gap-2">
      <span class="text-sm">⏳ Show new generations once finished</span>
      <Switch bind:checked={settings.scrollWhenFinished} aria-label="Show new generations once finished" />
    </div>

    <ComfyServerList open={settingsOpen} />

    <SyncDevices />

    {#snippet presetList(title: string, presets: string[])}
      <div class="flex flex-col gap-1">
        <span class="text-xs opacity-60">{title}</span>
        <form
          class="flex w-full gap-1"
          onsubmit={(event) => {
            event.preventDefault();
            const field = event.currentTarget.elements.namedItem('preset') as HTMLInputElement;
            const tags = field.value.trim();
            if (tags && !presets.includes(tags)) presets.push(tags);
            field.value = '';
          }}
        >
          <Input class="h-8 w-full" name="preset" autocomplete="off" placeholder="tags, separated by commas" />
          <Button type="submit" variant="outline" size="sm" title="Add preset">➕</Button>
        </form>
        {#each presets as tags, index (tags)}
          <div class="flex items-center gap-2 rounded-lg bg-card px-2 py-1 text-sm">
            <span class="min-w-0 flex-1 break-words">{tags}</span>
            <Button variant="ghost" size="icon-xs" title="Delete preset" onclick={() => presets.splice(index, 1)}>🗑️</Button>
          </div>
        {/each}
      </div>
    {/snippet}

    <div class="flex flex-col gap-1">
      <span class="flex items-center gap-1.5 text-sm">
        🚫 Prompt blacklist
        <InfoTip label="About the prompt blacklist">Left out of the prompts 🍆 makes. Clicking a tag there adds or removes it too</InfoTip>
      </span>
      <form
        class="flex w-full gap-1"
        onsubmit={(event) => {
          event.preventDefault();
          const field = event.currentTarget.elements.namedItem('blacklist') as HTMLInputElement;
          const listed = new Set(settings.promptBlacklist.map(tagKey));
          for (const tag of parseTags(field.value)) if (!listed.has(tagKey(tag))) settings.promptBlacklist.push(tag);
          field.value = '';
        }}
      >
        <Input class="h-8 w-full" name="blacklist" autocomplete="off" placeholder="bodypillow_(medium)" />
        <Button type="submit" variant="outline" size="sm" title="Add to the blacklist">➕</Button>
      </form>
      {#if settings.promptBlacklist.length}
        <div class="flex flex-wrap gap-1">
          {#each settings.promptBlacklist as tag, index (tag)}
            <Badge variant="secondary" class="gap-1 pr-0">
              {tag}
              <Button variant="ghost" size="icon-xs" title="Remove from the blacklist" onclick={() => settings.promptBlacklist.splice(index, 1)}>
                🗑️
              </Button>
            </Badge>
          {/each}
        </div>
      {/if}
    </div>

    <div class="flex flex-col gap-2">
      <span class="flex items-center gap-1.5 text-sm">
        🏷️ Custom presets
        <InfoTip label="About custom presets">Picked from the Quality and UC menus after the built-in presets</InfoTip>
      </span>
      {@render presetList('NovelAI quality', settings.customPresets.novelai.quality)}
      {@render presetList('NovelAI UC', settings.customPresets.novelai.uc)}
      {@render presetList('Anima quality', settings.customPresets.comfyui.quality)}
      {@render presetList('Anima UC', settings.customPresets.comfyui.uc)}
    </div>

    <div class="flex flex-col gap-1">
      <div class="flex items-center justify-between gap-2">
        <span class="text-sm">⬆️ Check for updates automatically</span>
        <Switch bind:checked={settings.checkForUpdates} aria-label="Check for updates automatically" />
      </div>
      <div class="flex items-center gap-2">
        <Button variant="outline" size="sm" disabled={updates.checking} onclick={checkForUpdate}>Check now</Button>
        <span class="text-xs opacity-60">{updates.checking ? 'Checking…' : updates.result}</span>
      </div>
    </div>

    <div class="flex flex-col gap-1">
      <span class="flex items-center gap-1.5 text-sm">
        💾 Backup
        <InfoTip label="What the backup holds">Overlays, favourites, prompt, settings and API key</InfoTip>
      </span>
      <div class="flex gap-2">
        <Button variant="outline" size="sm" class="flex-1" onclick={exportFile}>Export</Button>
        <Button variant="outline" size="sm" class="flex-1" onclick={importFile}>Import</Button>
      </div>
      {#if backupMessage}<span class="text-xs">{backupMessage}</span>{/if}
    </div>
  </div>
</Dialog>

<UpdateNotice />
<CreateOverlay />
<BooruBrowser bind:open={booruOpen} />
