<script lang="ts">
  import { Input } from '$lib/components/ui/input/index.js';
  import { Button } from '$lib/components/ui/button/index.js';
  import * as ContextMenu from '$lib/components/ui/context-menu/index.js';
  import { ScrollArea } from '$lib/components/ui/scroll-area/index.js';
  import Dialog from './Dialog.svelte';
  import PromptEditor from './PromptEditor.svelte';
  import { genderOf, overlayNames, parsePrompt, withOverlayRenamed } from '$lib/prompt';
  import { parseTags } from '$lib/tags';
  import { acceptSuggestion, overlayStore, toggleOverlay, type Overlay } from '$lib/state/overlays.svelte';

  let { text, onedit }: { text: string; onedit: (text: string) => void } = $props();

  const GENDER_EMOJI = { female: '♀️', male: '♂️' } as const;
  const CHIP = 'flex max-w-full items-center gap-1.5 rounded-md border px-2.5 py-1 text-sm';

  const inPrompt = $derived(overlayNames(text));
  const isEmpty = $derived(!overlayStore.overlays.length && !overlayStore.suggestions.length);

  const blocksOf = (overlay: Overlay) => parsePrompt(overlay.text).blocks;
  const tagCount = (overlay: Overlay) =>
    blocksOf(overlay).reduce((count, block) => count + parseTags(block.positive).length + parseTags(block.undesired).length, 0);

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
    tagsInput = target?.text ?? '';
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
    overlayStore.overlays = overlayStore.overlays.filter((overlay) => overlay !== target);
  }

  // the prompt's /o line follows the new name, so the box stays ticked
  function saveName(e: SubmitEvent) {
    e.preventDefault();
    if (!target || !trimmedName || nameTaken) return;
    const oldName = target.name;
    target.name = trimmedName;
    onedit(withOverlayRenamed(text, oldName, trimmedName));
    renameOpen = false;
  }

  // an overlay's block ends at a blank line, so blank lines are joined. the prompt keeps the block it already has
  function saveTags() {
    if (!target) return;
    target.text = tagsInput.trim().replace(/\n\s*\n/g, '\n');
    target.gender = genderOf(blocksOf(target).flatMap((block) => parseTags(block.positive))) ?? target.gender;
    editOpen = false;
  }

  // the editor stops Enter itself while it's picking a completion
  function saveOnEnter(e: KeyboardEvent) {
    if (e.key !== 'Enter' || e.shiftKey || e.defaultPrevented) return;
    e.preventDefault();
    saveTags();
  }
</script>

{#snippet label(overlay: Overlay)}
  <span class="min-w-0 truncate">{overlay.name}</span>
  {#if overlay.gender}<span>{GENDER_EMOJI[overlay.gender]}</span>{/if}
  <span class="shrink-0 text-xs opacity-60">+{tagCount(overlay)} tags</span>
{/snippet}

<div class="flex flex-col gap-1">
  <span class="text-sm">🧩 Overlays</span>
  {#if isEmpty}
    <p class="text-xs opacity-60">Characters written as /c blocks show up here after generating, ready to save</p>
  {:else}
    <!-- the viewport fills its root, so the height limit goes on the viewport -->
    <ScrollArea type="auto" class="pr-3 [&>[data-slot=scroll-area-viewport]]:max-h-32">
        <div class="flex flex-wrap gap-1">
          {#each overlayStore.overlays as overlay (overlay.name)}
            <ContextMenu.Root onOpenChange={(open) => onMenuOpen(open, overlay)}>
              <ContextMenu.Trigger>
                {#snippet child({ props })}
                  <label {...props} class={[CHIP, 'cursor-pointer border-foreground/20 select-none [-webkit-touch-callout:none]']} title={overlay.text}>
                    {@render label(overlay)}
                    <input
                      type="checkbox"
                      class="ml-1 size-4 accent-primary"
                      checked={inPrompt.has(overlay.name)}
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
          {/each}
          <!-- suggestions come last, dashed so they read as not saved yet -->
          {#each overlayStore.suggestions as suggestion (suggestion.source)}
            <button
              class={[CHIP, 'border-dashed border-foreground/30 opacity-70 hover:opacity-100']}
              title={suggestion.text}
              onclick={() => onedit(acceptSuggestion(text, suggestion))}
            >
              {@render label(suggestion)}
              <span class="ml-1">➕</span>
            </button>
          {/each}
        </div>
    </ScrollArea>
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
