<script lang="ts">
  import { untrack } from 'svelte';
  import { page } from '$app/state';
  import { Button } from '$lib/components/ui/button/index.js';
  import * as ContextMenu from '$lib/components/ui/context-menu/index.js';
  import { ScrollArea } from '$lib/components/ui/scroll-area/index.js';
  import { openCreateOverlay, openEditOverlay } from './CreateOverlay.svelte';
  import { fileBaseName, loraName } from '$lib/comfy';
  import { parsePrompt } from '$lib/prompt';
  import { bareTag } from '$lib/overlayText';
  import { parseTags } from '$lib/tags';
  import { generationSettings, loraAliases, sameLoras, switchLoras } from '$lib/state/generate.svelte';
  import {
    activeOverlaysIn,
    applyOverlayLora,
    clearUnknownOverlay,
    ensureTagCategories,
    isUnknownOverlay,
    knownCategories,
    overlayStore,
    overlaySuggestions,
    overlayTags,
    pickTemplate,
    prepareOverlayItems,
    removeOverlay,
    saveSuggestion,
    syncUnknownOverlay,
    toggleCharacter,
    toggleTags,
    unknownOverlay,
    updateOverlay,
    type Overlay,
    type OverlayKind,
    type PreparedOverlayItem,
  } from '$lib/state/overlays.svelte';
  import { settings } from '$lib/state/settings.svelte';

  let { text, onedit }: { text: string; onedit: (text: string) => void } = $props();

  // Danbooru's categories for the prompt's tags and saved character overlays' tags,
  // used to match /c blocks by character tag and to suggest saving unnamed characters
  const promptTags = $derived(parsePrompt(text).blocks.flatMap((block) => parseTags(block.positive)).map(bareTag));
  const savedCharacterTags = $derived(
    overlayStore.overlays
      .filter((overlay) => overlay.kind === 'character')
      .flatMap((overlay) => [...overlayTags(overlay), overlay.name]),
  );

  $effect(() => {
    const tags = savedCharacterTags;
    if (!tags.length) return;
    void ensureTagCategories(tags);
  });

  $effect(() => {
    const tags = promptTags;
    if (!tags.length) return;
    const timer = setTimeout(() => void ensureTagCategories(tags), 300);
    return () => clearTimeout(timer);
  });

  $effect(() => {
    syncUnknownOverlay(text, knownCategories);
  });

  const suggestions = $derived(overlaySuggestions(text, knownCategories));

  // the bar under the list sets how far it grows. it stops at the overlays there are, so it never leaves a gap
  const MIN_LIST_HEIGHT = 48;
  let overlaysHeight = $state(0);
  let dragHeight = $state<number | null>(null);
  let listDrag: { y: number; height: number } | null = null;

  function startListDrag(e: PointerEvent & { currentTarget: HTMLElement }) {
    e.preventDefault();
    listDrag = { y: e.clientY, height: Math.min(settings.overlayListHeight, overlaysHeight) };
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function moveListDrag(e: PointerEvent) {
    if (listDrag) dragHeight = Math.min(Math.max(listDrag.height + e.clientY - listDrag.y, MIN_LIST_HEIGHT), overlaysHeight);
  }

  function endListDrag() {
    listDrag = null;
    if (dragHeight !== null) settings.overlayListHeight = dragHeight;
    dragHeight = null;
  }

  const GENDER_EMOJI = { female: '♀️', male: '♂️', other: '⚧️' } as const;
  const CHIP = 'flex min-w-0 items-center gap-1.5 rounded-md border px-2.5 py-1 text-sm';
  const CHIP_LABEL = [CHIP, 'cursor-pointer border-foreground/20 select-none [-webkit-touch-callout:none]'];

  // the overlay the context menu is for
  let target = $state<Overlay | null>(null);
  let deleteArmed = $state(false);

  // a right click or a long press opens the menu, which Bits UI handles
  function onMenuOpen(open: boolean, overlay: Overlay) {
    if (!open) return;
    target = overlay;
    deleteArmed = false;
  }

  // the first press only arms it and keeps the menu open
  function pressDelete(e: Event) {
    if (!deleteArmed) {
      e.preventDefault();
      deleteArmed = true;
      return;
    }
    if (target) removeOverlay(target);
  }

  const overlayItems = $derived(prepareOverlayItems(text, parsePrompt(text).spans, knownCategories));

  // the most recently used first, with the placeholder `unknown` always first in Characters.
  // it's only worked out again when the Generate page is opened, so ticking one doesn't move it
  let order = $state<readonly string[]>([]);
  $effect(() => {
    if (page.route.id !== '/') return;
    order = untrack(() => overlayStore.overlays.toSorted((first, second) => second.lastUsed - first.lastUsed).map((overlay) => overlay.id));
  });

  const GROUPS: readonly { readonly kind: OverlayKind; readonly label: string }[] = [
    { kind: 'character', label: 'Characters' },
    { kind: 'template', label: 'Templates' },
    { kind: 'tags', label: 'Tags' },
  ];
  const groups = $derived.by(() => {
    const rank = (item: PreparedOverlayItem) => (isUnknownOverlay(item.overlay) ? -2 : order.indexOf(item.overlay.id));
    const sorted = overlayItems.toSorted((first, second) => rank(first) - rank(second));
    return GROUPS.map((group) => ({ ...group, items: sorted.filter((item) => item.overlay.kind === group.kind) })).filter((group) => group.items.length);
  });
  const anyTemplateOn = $derived(overlayItems.some((item) => item.overlay.kind === 'template' && item.on));

  function toggle(overlay: Overlay, on: boolean) {
    const previousTemplate =
      overlay.kind === 'template' ? overlayItems.find((item) => item.overlay.kind === 'template' && item.on && item.overlay !== overlay)?.overlay : undefined;
    let nextText: string;
    if (overlay.kind === 'character') nextText = toggleCharacter(text, overlay, on, knownCategories);
    else if (overlay.kind === 'template') nextText = pickTemplate(text, on ? overlay : null);
    else nextText = toggleTags(text, overlay, on);
    onedit(nextText);

    const activeAfter = activeOverlaysIn(nextText, knownCategories);
    let nextLoras = [...generationSettings.loras];
    if (previousTemplate) nextLoras = applyOverlayLora(nextLoras, previousTemplate, false, activeAfter);
    nextLoras = applyOverlayLora(nextLoras, overlay, on, activeAfter);
    if (!sameLoras(nextLoras, generationSettings.loras)) switchLoras(nextLoras);
  }

  function clearTemplate() {
    const previous = overlayItems.find((item) => item.overlay.kind === 'template' && item.on)?.overlay;
    const nextText = pickTemplate(text, null);
    onedit(nextText);
    if (!previous) return;
    const nextLoras = applyOverlayLora(generationSettings.loras, previous, false, activeOverlaysIn(nextText, knownCategories));
    if (!sameLoras(nextLoras, generationSettings.loras)) switchLoras(nextLoras);
  }

  const loraTitle = (overlay: Overlay) => {
    if (!overlay.lora?.file) return '';
    const label = loraAliases[fileBaseName(overlay.lora.file)] || loraName(fileBaseName(overlay.lora.file));
    return `LoRA: ${label} · ${overlay.lora.strength}`;
  };
</script>

<!-- clicking anywhere on it ticks it, hovering the name shows what it puts in. a template is picked like a radio -->
{#snippet chip({ overlay, displayText, tagCount, changes, on }: PreparedOverlayItem)}
  <ContextMenu.Root onOpenChange={(open) => onMenuOpen(open, overlay)}>
    <ContextMenu.Trigger>
      {#snippet child({ props })}
        <label {...props} class={CHIP_LABEL}>
          <span class="flex min-w-0 flex-1 items-center gap-1.5" title={[displayText, loraTitle(overlay)].filter(Boolean).join('\n')}>
            <span class="min-w-0 truncate">{overlay.name}</span>
            {#if overlay.gender}<span>{GENDER_EMOJI[overlay.gender]}</span>{/if}
            {#if overlay.lora?.file}<span class="shrink-0 text-xs" title={loraTitle(overlay)}>🎛️</span>{/if}
            <span class="shrink-0 text-xs opacity-60">
              {tagCount}{#if changes?.added}{' '}+{changes.added}{/if}{#if changes?.removed}{' '}−{changes.removed}{/if}
            </span>
          </span>
          {#if changes && (changes.added || changes.removed)}
            <button
              type="button"
              class="shrink-0 cursor-pointer rounded border border-primary/50 px-1.5 text-xs text-primary hover:bg-primary/10"
              onclick={(e) => {
                // the chip is a label, which would tick the box
                e.preventDefault();
                onedit(updateOverlay(text, overlay, knownCategories));
              }}
            >
              Update
            </button>
          {/if}
          <input
            type={overlay.kind === 'template' ? 'radio' : 'checkbox'}
            name={overlay.kind === 'template' ? 'template' : undefined}
            class="ml-1 size-4 accent-primary"
            aria-label="Use {overlay.name}"
            checked={on}
            onchange={(e) => toggle(overlay, e.currentTarget.checked)}
          />
        </label>
      {/snippet}
    </ContextMenu.Trigger>
    <ContextMenu.Content class="min-w-44">
      {#if isUnknownOverlay(overlay)}
        <ContextMenu.Item onSelect={() => openCreateOverlay(unknownOverlay.text)}>💾 Save as overlay</ContextMenu.Item>
        <ContextMenu.Item variant="destructive" onSelect={() => clearUnknownOverlay()}>🗑️ Clear</ContextMenu.Item>
      {:else}
        <ContextMenu.Item onSelect={() => target && openEditOverlay(target)}>✏️ Edit</ContextMenu.Item>
        <ContextMenu.Item variant="destructive" onSelect={pressDelete}>🗑️ {deleteArmed ? 'Delete?' : 'Delete'}</ContextMenu.Item>
      {/if}
    </ContextMenu.Content>
  </ContextMenu.Root>
{/snippet}

<div class="flex flex-col gap-1">
  <div class="flex flex-wrap gap-1">
    <Button variant="outline" size="xs" title="Save tags as a character, template or tags overlay" onclick={() => openCreateOverlay()}>
      ➕ Add overlay
    </Button>
    {#each suggestions as suggestion (suggestion.key)}
      <Button variant="outline" size="xs" title="Save as an overlay and use it in the prompt" onclick={() => onedit(saveSuggestion(text, suggestion))}>
        💾 {suggestion.name}
      </Button>
    {/each}
  </div>
  {#if overlayStore.overlays.length || unknownOverlay.text}
    <!-- the viewport fills its root, so the height limit goes on the viewport -->
    <ScrollArea
      type="auto"
      class="pr-3 [&>[data-slot=scroll-area-viewport]]:max-h-(--list-height)"
      style="--list-height: {dragHeight ?? settings.overlayListHeight}px"
    >
      <div class="flex flex-col gap-1" bind:clientHeight={overlaysHeight}>
        {#each groups as group (group.kind)}
          <!-- a single group needs no heading -->
          {#if groups.length > 1}<span class="text-xs opacity-60">{group.label}</span>{/if}
          <div class="grid grid-cols-2 gap-1">
            {#if group.kind === 'template'}
              <label class={CHIP_LABEL}>
                <span class="min-w-0 flex-1 truncate opacity-60">None</span>
                <input
                  type="radio"
                  name="template"
                  class="ml-1 size-4 accent-primary"
                  aria-label="Use no template"
                  checked={!anyTemplateOn}
                  onchange={clearTemplate}
                />
              </label>
            {/if}
            {#each group.items as item (item.overlay.id)}
              {@render chip(item)}
            {/each}
          </div>
        {/each}
      </div>
    </ScrollArea>
    <!-- the padding gives a finger more to grab than the thin bar -->
    <div
      class="group cursor-row-resize touch-none py-1"
      role="separator"
      aria-orientation="horizontal"
      title="Drag to resize the overlay list"
      onpointerdown={startListDrag}
      onpointermove={moveListDrag}
      onpointerup={endListDrag}
      onpointercancel={endListDrag}
    >
      <div class="h-1 rounded-full bg-muted group-hover:bg-primary"></div>
    </div>
  {/if}
</div>
