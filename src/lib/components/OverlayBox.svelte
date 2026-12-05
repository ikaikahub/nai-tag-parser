<script lang="ts">
  import { tick, untrack } from 'svelte';
  import { page } from '$app/state';
  import { Tooltip } from 'bits-ui';
  import { Input } from '$lib/components/ui/input/index.js';
  import { Button } from '$lib/components/ui/button/index.js';
  import * as ContextMenu from '$lib/components/ui/context-menu/index.js';
  import { ScrollArea } from '$lib/components/ui/scroll-area/index.js';
  import Dialog from './Dialog.svelte';
  import PromptEditor from './PromptEditor.svelte';
  import { baseGender, characterBlockText, characterTags, genderOf, parsePrompt, PLACEHOLDER, placeholderPrompt, withoutBaseTag } from '$lib/prompt';
  import { bareTag, renameSpans, spanBody, withOverlay } from '$lib/overlayText';
  import { OVERLAY } from '$lib/promptMarkers';
  import { tagCategories, type TagCategory } from '$lib/tagSuggestions';
  import { parseTags, tagKey } from '$lib/tags';
  import {
    addBlockOverlay,
    addCharacterBlockOverlay,
    addCharacterOverlay,
    addsCharacterMarker,
    addOverlay,
    fromStored,
    overlayBody,
    overlayStore,
    overlayTags,
    prepareOverlayItems,
    removeOverlay,
    setOverlayText,
    toggleOverlay,
    toStored,
    type Overlay,
    type PreparedOverlayItem,
  } from '$lib/state/overlays.svelte';

  let { text, onedit }: { text: string; onedit: (text: string) => void } = $props();

  const GENDER_EMOJI = { female: '♀️', male: '♂️', other: '⚧️' } as const;
  const CHIP = 'flex min-w-0 items-center gap-1.5 rounded-md border px-2.5 py-1 text-sm';

  // Danbooru's categories for the prompt's tags, which say who is a named character
  let categories = $state<ReadonlyMap<string, TagCategory>>(new Map());
  const parsed = $derived(parsePrompt(text));
  const blocks = $derived(parsed.blocks);
  const promptTags = $derived(blocks.flatMap((block) => parseTags(block.positive)).map(bareTag));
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
  const isCharacter = (tag: string) => categories.get(tagKey(tag)) === 'character';

  const isSaved = (stored: string) => overlayStore.overlays.some((overlay) => overlay.text === stored);
  const spans = $derived(parsed.spans);
  // a template's characters can't be saved from inside the template's own copy of them
  const savedCharacterKeys = $derived.by(() => {
    const keys = new Set<string>();
    for (const overlay of overlayStore.overlays) {
      const tags = overlayTags(overlay);
      if (overlay.gender || tags.length === 1) {
        for (const tag of tags) keys.add(tag);
      }
    }
    return keys;
  });
  const savedCharacter = (name: string) => savedCharacterKeys.has(tagKey(name));

  // the characters that can be saved: one for each named character, and each /char block without one
  type Addable = { readonly key: string; readonly name: string; readonly add: () => void };

  const namesIn = (prompt: string) => [
    ...new Set(parsePrompt(prompt).blocks.flatMap((block) => parseTags(block.positive)).map(bareTag).filter(isCharacter)),
  ];

  const addable = $derived.by(() => {
    const list: Addable[] = [...new Set(promptTags.filter(isCharacter))]
      .filter((name) => !savedCharacter(name))
      .map((name) => ({ key: `tag ${name}`, name, add: () => onedit(addCharacterBlockOverlay(text, name)) }));
    blocks
      .filter((block) => block.character)
      .forEach((block, index) => {
        if (!block.positive.trim() || block.positive.includes(PLACEHOLDER) || isSaved(characterBlockText(block))) return;
        if (parseTags(block.positive).map(bareTag).some(isCharacter)) return;
        const name = `character ${index + 1}`;
        list.push({ key: `block ${block.startLine}`, name, add: () => onedit(addBlockOverlay(text, block, name)) });
      });
    return list;
  });

  // a /o with a name that isn't saved yet can be saved with what's under it
  const unsaved = $derived(spans.filter((span) => !overlayStore.overlays.some((overlay) => overlay.name === span.name) && spanBody(text, span)));

  function saveSpan(span: (typeof spans)[number]) {
    const body = spanBody(text, span);
    const bodyBlocks = parsePrompt(body).blocks;
    const gender = bodyBlocks.length === 1 ? (genderOf(parseTags(bodyBlocks[0].positive)) ?? (bodyBlocks[0].character ? baseGender(blocks) : null)) : null;
    addOverlay(span.name, toStored(body), gender);
    if (!span.closed) onedit(`${text.slice(0, span.bodyEnd)} ${OVERLAY}${text.slice(span.bodyEnd)}`);
  }

  const wholePrompt = $derived(toStored(text.trim()));

  // the template button goes away once the prompt is a template, or the same one is saved
  const template = $derived(promptTags.some(isCharacter) ? placeholderPrompt(text, isCharacter) : '');
  const inTemplate = $derived(
    overlayStore.overlays.some((overlay) => overlay.text.includes(PLACEHOLDER) && spans.some((span) => span.name === overlay.name)),
  );
  const canTemplate = $derived(template.includes(PLACEHOLDER) && !inTemplate && !isSaved(toStored(template)));

  // saves and ticks each character, saves the prompt with <char> in their places, and marks the prompt as the
  // template's
  function addTemplate() {
    let next = text.trim();
    for (const name of namesIn(next)) {
      // one that's saved already still loses its name from the base prompt, which would be a second <char>
      next = savedCharacter(name) ? withoutBaseTag(next, name) : addCharacterOverlay(next, name);
    }
    const overlay = addOverlay('Unnamed template', toStored(placeholderPrompt(next, isCharacter)), null);
    onedit(withOverlay('', overlay.name, next));
  }

  // long character names are cut down before the row has to scroll: without the series in brackets, then the first word
  const SHORTEST_NAME = 2;
  let row = $state<HTMLDivElement>();
  let rowWidth = $state(0);
  let nameLevel = $state(0);

  function shortName(name: string, level: number) {
    if (!level) return name;
    const bare = name.replace(/\s*\\?\(.*$/, '') || name;
    return level === 1 ? bare : bare.split(' ')[0];
  }

  $effect(() => {
    void [rowWidth, canTemplate, unsaved.length, ...addable.map((each) => each.name)];
    let current = true;
    (async () => {
      for (let level = 0; current && level <= SHORTEST_NAME; level++) {
        nameLevel = level;
        await tick();
        if (!row || row.scrollWidth <= row.clientWidth) break;
      }
    })();
    return () => (current = false);
  });

  // a template's tags are the ones around its characters. a character saved without its /char stays that way
  function updateOverlay(overlay: Overlay, body: string) {
    const updated = overlay.text.includes(PLACEHOLDER)
      ? placeholderPrompt(body, isCharacter)
      : addsCharacterMarker(overlay)
        ? characterTags(body)
        : body;
    setOverlayText(overlay, toStored(updated));
  }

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

  // the prompt's /o line follows the new name, so the box stays ticked
  function saveName(e: SubmitEvent) {
    e.preventDefault();
    if (!target || !trimmedName || nameTaken) return;
    const oldName = target.name;
    target.name = trimmedName;
    onedit(renameSpans(text, (name) => (name === oldName ? trimmedName : undefined)));
    renameOpen = false;
  }

  // the prompt keeps the block it already has
  function saveTags() {
    if (!target) return;
    setOverlayText(target, toStored(tagsInput.trim()));
    // only a single character has a gender to fill a <char> with
    const edited = parsePrompt(tagsInput.trim()).blocks;
    target.gender = edited.length > 1 ? null : (genderOf(edited.flatMap((block) => parseTags(block.positive))) ?? target.gender);
    editOpen = false;
  }

  // the editor stops Enter itself while it's picking a completion
  function saveOnEnter(e: KeyboardEvent) {
    if (e.key !== 'Enter' || e.shiftKey || e.defaultPrevented) return;
    e.preventDefault();
    saveTags();
  }
  const overlayItems = $derived(prepareOverlayItems(text, parsed, (body) => placeholderPrompt(body, isCharacter)));

  // the most recently used first. it's only worked out again when the Generate page is opened, so ticking one
  // doesn't move it. ones made since go first
  let order = $state<readonly string[]>([]);
  $effect(() => {
    if (page.route.id !== '/') return;
    order = untrack(() => overlayStore.overlays.toSorted((first, second) => second.lastUsed - first.lastUsed).map((overlay) => overlay.id));
  });

  const kindOf = (overlay: Overlay) => (overlay.gender ? 'Characters' : overlay.text.includes(PLACEHOLDER) ? 'Templates' : 'Other');
  const groups = $derived.by(() => {
    const sorted = overlayItems.toSorted((first, second) => order.indexOf(first.overlay.id) - order.indexOf(second.overlay.id));
    return (['Characters', 'Templates', 'Other'] as const)
      .map((kind) => ({ kind, items: sorted.filter((item) => kindOf(item.overlay) === kind) }))
      .filter((group) => group.items.length);
  });
</script>

<!-- clicking anywhere on it ticks it, hovering the name shows what ticking it would add -->
{#snippet chip({ overlay, tagCount, changes, on }: PreparedOverlayItem)}
  <ContextMenu.Root onOpenChange={(open) => onMenuOpen(open, overlay)}>
    <ContextMenu.Trigger>
      {#snippet child({ props })}
        <label {...props} class={[CHIP, 'cursor-pointer border-foreground/20 select-none [-webkit-touch-callout:none]']}>
          <Tooltip.Root>
            <Tooltip.Trigger>
              {#snippet child({ props: tooltipProps })}
                <span {...tooltipProps} class="flex min-w-0 flex-1 items-center gap-1.5">
                  <span class="min-w-0 truncate">{overlay.name}</span>
                  {#if overlay.gender}<span>{GENDER_EMOJI[overlay.gender]}</span>{/if}
                  <span class="shrink-0 text-xs opacity-60">
                    {tagCount}{#if changes?.added}{' '}+{changes.added}{/if}{#if changes?.removed}{' '}−{changes.removed}{/if}
                  </span>
                </span>
              {/snippet}
            </Tooltip.Trigger>
            <Tooltip.Portal>
              <Tooltip.Content
                side="top"
                sideOffset={4}
                class="z-50 w-80 rounded-md bg-popover p-2 font-mono text-xs break-words whitespace-pre-wrap text-popover-foreground shadow-md ring-1 ring-foreground/10"
              >
                {overlayBody(overlay)}
              </Tooltip.Content>
            </Tooltip.Portal>
          </Tooltip.Root>
          {#if changes && (changes.added || changes.removed)}
            <button
              type="button"
              class="shrink-0 cursor-pointer rounded border border-primary/50 px-1.5 text-xs text-primary hover:bg-primary/10"
              onclick={(e) => {
                // the chip is a label, which would tick the box
                e.preventDefault();
                updateOverlay(overlay, changes.body);
              }}
            >
              Update
            </button>
          {/if}
          <input
            type="checkbox"
            class="ml-1 size-4 accent-primary"
            aria-label="Use {overlay.name}"
            checked={on}
            onchange={(e) => onedit(toggleOverlay(text, overlay, e.currentTarget.checked))}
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
  <div bind:this={row} bind:clientWidth={rowWidth} class="scroll-fade-x flex shrink-0 gap-1">
    {#each addable as character (character.key)}
      <Button variant="outline" size="xs" title="Save {character.name} as an overlay" onclick={character.add}>
        ➕ {shortName(character.name, nameLevel)}
      </Button>
    {/each}
    {#each unsaved as span (span.start)}
      <Button variant="outline" size="xs" title="Save /o {span.name} as an overlay" onclick={() => saveSpan(span)}>
        ➕ {span.name}
      </Button>
    {/each}
    <Button
      variant="outline"
      size="xs"
      disabled={!wholePrompt || isSaved(wholePrompt)}
      title="Add the prompt as an overlay"
      onclick={() => addOverlay('Unnamed', wholePrompt, null)}
    >
      ➕ Prompt
    </Button>
    {#if canTemplate}
      <Button variant="outline" size="xs" title="Add the prompt as a reusable template overlay" onclick={addTemplate}>➕ Template</Button>
    {/if}
  </div>
  {#if overlayStore.overlays.length}
    <Tooltip.Provider delayDuration={400}>
      <!-- the viewport fills its root, so the height limit goes on the viewport -->
      <ScrollArea type="auto" class="pr-3 [&>[data-slot=scroll-area-viewport]]:max-h-48">
        <div class="flex flex-col gap-1">
          {#each groups as group (group.kind)}
            <!-- a single group needs no heading -->
            {#if groups.length > 1}<span class="text-xs opacity-60">{group.kind}</span>{/if}
            <div class="grid grid-cols-2 gap-1">
              {#each group.items as item (item.overlay.id)}
                {@render chip(item)}
              {/each}
            </div>
          {/each}
        </div>
      </ScrollArea>
    </Tooltip.Provider>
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
