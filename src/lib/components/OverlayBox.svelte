<script lang="ts">
  import { untrack } from 'svelte';
  import { page } from '$app/state';
  import { Input } from '$lib/components/ui/input/index.js';
  import { Button } from '$lib/components/ui/button/index.js';
  import * as ContextMenu from '$lib/components/ui/context-menu/index.js';
  import { ScrollArea } from '$lib/components/ui/scroll-area/index.js';
  import Dialog from './Dialog.svelte';
  import PromptEditor from './PromptEditor.svelte';
  import { openCreateOverlay } from './CreateOverlay.svelte';
  import { characterTags, parsePrompt } from '$lib/prompt';
  import { bareTag, renameSpans } from '$lib/overlayText';
  import { parseTags } from '$lib/tags';
  import { tagCategories, type TagCategory } from '$lib/tagSuggestions';
  import {
    fromStored,
    overlayStore,
    overlaySuggestions,
    pickTemplate,
    prepareOverlayItems,
    removeOverlay,
    saveSuggestion,
    setOverlayText,
    toggleCharacter,
    toggleTags,
    toStored,
    updateOverlay,
    type Overlay,
    type OverlayKind,
    type PreparedOverlayItem,
  } from '$lib/state/overlays.svelte';
  import { settings } from '$lib/state/settings.svelte';

  let { text, onedit }: { text: string; onedit: (text: string) => void } = $props();

  // Danbooru's categories for the prompt's tags, which say who is a named character
  let categories = $state<ReadonlyMap<string, TagCategory>>(new Map());
  const promptTags = $derived(parsePrompt(text).blocks.flatMap((block) => parseTags(block.positive)).map(bareTag));
  $effect(() => {
    const tags = promptTags;
    let current = true;
    // a moment after typing stops
    const timer = setTimeout(() => tagCategories(tags).then((found) => current && (categories = found)), 300);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  });
  const suggestions = $derived(overlaySuggestions(text, categories));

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

  // the overlay the menu or an edit window is for
  let target = $state<Overlay | null>(null);
  let deleteArmed = $state(false);

  // a right click or a long press opens the menu, which Bits UI handles
  function onMenuOpen(open: boolean, overlay: Overlay) {
    if (!open) return;
    target = overlay;
    deleteArmed = false;
  }

  let renameOpen = $state(false);
  let nameInput = $state('');
  const trimmedName = $derived(nameInput.trim());
  const nameTaken = $derived(overlayStore.overlays.some((overlay) => overlay !== target && overlay.name === trimmedName));

  let editOpen = $state(false);
  let tagsInput = $state('');
  let tagsSelection = $state({ start: 0, end: 0 });

  function startRename() {
    nameInput = target?.name ?? '';
    renameOpen = true;
  }

  function startEdit() {
    tagsInput = fromStored(target?.text ?? '');
    tagsSelection = { start: tagsInput.length, end: tagsInput.length };
    editOpen = true;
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

  // the prompt's /o, /t or /co line follows the new name, so the box stays ticked
  function saveName(e: SubmitEvent) {
    e.preventDefault();
    if (!target || !trimmedName || nameTaken) return;
    const oldName = target.name;
    target.name = trimmedName;
    onedit(renameSpans(text, (name) => (name === oldName ? trimmedName : undefined)));
    renameOpen = false;
  }

  // a character keeps only its own tags, without a gender word or extras
  function saveTags() {
    if (!target) return;
    const tags = tagsInput.trim();
    setOverlayText(target, toStored(target.kind === 'character' ? characterTags(tags) : tags));
    editOpen = false;
  }

  // the editor stops Enter itself while it's picking a completion
  function saveOnEnter(e: KeyboardEvent) {
    if (e.key !== 'Enter' || e.shiftKey || e.defaultPrevented) return;
    e.preventDefault();
    saveTags();
  }

  const overlayItems = $derived(prepareOverlayItems(text, parsePrompt(text).spans));

  // the most recently used first. it's only worked out again when the Generate page is opened, so ticking one
  // doesn't move it. ones made since go first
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
    const sorted = overlayItems.toSorted((first, second) => order.indexOf(first.overlay.id) - order.indexOf(second.overlay.id));
    return GROUPS.map((group) => ({ ...group, items: sorted.filter((item) => item.overlay.kind === group.kind) })).filter((group) => group.items.length);
  });
  const anyTemplateOn = $derived(overlayItems.some((item) => item.overlay.kind === 'template' && item.on));

  function toggle(overlay: Overlay, on: boolean) {
    if (overlay.kind === 'character') onedit(toggleCharacter(text, overlay, on));
    else if (overlay.kind === 'template') onedit(pickTemplate(text, on ? overlay : null));
    else onedit(toggleTags(text, overlay, on));
  }
</script>

<!-- clicking anywhere on it ticks it, hovering the name shows what it puts in. a template is picked like a radio -->
{#snippet chip({ overlay, displayText, tagCount, changes, on }: PreparedOverlayItem)}
  <ContextMenu.Root onOpenChange={(open) => onMenuOpen(open, overlay)}>
    <ContextMenu.Trigger>
      {#snippet child({ props })}
        <label {...props} class={CHIP_LABEL}>
          <span class="flex min-w-0 flex-1 items-center gap-1.5" title={displayText}>
            <span class="min-w-0 truncate">{overlay.name}</span>
            {#if overlay.gender}<span>{GENDER_EMOJI[overlay.gender]}</span>{/if}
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
                onedit(updateOverlay(text, overlay));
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
      <ContextMenu.Item onSelect={startRename}>✏️ Rename</ContextMenu.Item>
      <ContextMenu.Item onSelect={startEdit}>🏷️ Edit tags</ContextMenu.Item>
      <ContextMenu.Item variant="destructive" onSelect={pressDelete}>🗑️ {deleteArmed ? 'Delete?' : 'Delete'}</ContextMenu.Item>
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
  {#if overlayStore.overlays.length}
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
                  onchange={() => onedit(pickTemplate(text, null))}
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

<Dialog bind:open={renameOpen} title="✏️ Rename overlay">
  <form class="flex flex-col gap-3" onsubmit={saveName}>
    <Input class="w-full" name="overlayName" autocomplete="off" bind:value={nameInput} />
    {#if nameTaken}<span class="text-xs opacity-70">Another overlay already has this name</span>{/if}
    <Button type="submit" disabled={!trimmedName || nameTaken}>Save</Button>
  </form>
</Dialog>

<Dialog bind:open={editOpen} title="🏷️ Edit {target?.name ?? 'overlay'}">
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="flex flex-col gap-3" onkeydown={saveOnEnter}>
    <PromptEditor bind:value={tagsInput} bind:selection={tagsSelection} placeholder="Tags" />
    <span class="text-xs opacity-60">Enter saves, Shift+Enter starts a new line</span>
    <Button onpointerdown={(e) => e.preventDefault()} onclick={saveTags}>Save</Button>
  </div>
</Dialog>
