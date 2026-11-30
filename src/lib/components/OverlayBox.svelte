<script lang="ts">
  import Modal from './Modal.svelte';
  import PromptEditor from './PromptEditor.svelte';
  import ScrollArea from './ScrollArea.svelte';
  import { genderOf, overlayNames, parsePrompt, withOverlayRenamed } from '$lib/prompt';
  import { parseTags } from '$lib/tags';
  import { acceptSuggestion, overlayStore, toggleOverlay, type Overlay } from '$lib/state/overlays.svelte';

  let { text, onedit }: { text: string; onedit: (text: string) => void } = $props();

  const GENDER_EMOJI = { female: '♀️', male: '♂️' } as const;
  const CHIP = 'flex max-w-full items-center gap-1.5 rounded-field border px-2.5 py-1 text-sm';
  const LONG_PRESS_MS = 500;
  // a finger that moves further than this is scrolling, not pressing
  const PRESS_SLOP_PX = 10;
  // keeps the menu inside the window when it opens near the right or bottom edge
  const MENU_SIZE = { width: 176, height: 150 };

  const inPrompt = $derived(overlayNames(text));
  const isEmpty = $derived(!overlayStore.overlays.length && !overlayStore.suggestions.length);

  const blocksOf = (overlay: Overlay) => parsePrompt(overlay.text).blocks;
  const tagCount = (overlay: Overlay) =>
    blocksOf(overlay).reduce((count, block) => count + parseTags(block.positive).length + parseTags(block.undesired).length, 0);

  // the overlay the menu or an edit window is for
  let target = $state<Overlay | null>(null);
  let menu = $state<HTMLElement>();
  let menuPosition = $state({ left: 0, top: 0 });
  let deleteArmed = $state(false);

  function openMenu(overlay: Overlay, x: number, y: number) {
    target = overlay;
    deleteArmed = false;
    menuPosition = {
      left: Math.max(Math.min(x, innerWidth - MENU_SIZE.width), 0),
      top: Math.max(Math.min(y, innerHeight - MENU_SIZE.height), 0),
    };
    if (!menu?.matches(':popover-open')) menu?.showPopover();
  }

  // phones open the menu with a long press, the mouse with a right click
  let pressTimer: ReturnType<typeof setTimeout> | undefined;
  let pressStart: { x: number; y: number } | null = null;
  let longPressed = false;

  function startPress(e: PointerEvent, overlay: Overlay) {
    if (e.pointerType !== 'touch') return;
    longPressed = false;
    const start = { x: e.clientX, y: e.clientY };
    pressStart = start;
    pressTimer = setTimeout(() => {
      longPressed = true;
      openMenu(overlay, start.x, start.y);
    }, LONG_PRESS_MS);
  }

  function endPress() {
    clearTimeout(pressTimer);
    pressStart = null;
  }

  function movePress(e: PointerEvent) {
    if (pressStart && Math.hypot(e.clientX - pressStart.x, e.clientY - pressStart.y) > PRESS_SLOP_PX) endPress();
  }

  // the tap a long press ends with would otherwise tick the box
  function skipClickAfterLongPress(e: MouseEvent) {
    if (!longPressed) return;
    e.preventDefault();
    longPressed = false;
  }

  function showContextMenu(e: MouseEvent, overlay: Overlay) {
    e.preventDefault();
    // a long press already opened it where the finger is
    if (longPressed) return;
    // the phone's own long press can come before the timer, which then has nothing left to do
    if (pressStart) {
      endPress();
      longPressed = true;
    }
    openMenu(overlay, e.clientX, e.clientY);
  }

  let renameOpen = $state(false);
  let nameInput = $state('');
  const trimmedName = $derived(nameInput.trim());
  const nameTaken = $derived(overlayStore.overlays.some((overlay) => overlay !== target && overlay.name === trimmedName));

  let editOpen = $state(false);
  let tagsInput = $state('');
  let tagsSelection = $state({ start: 0, end: 0 });

  function startRename() {
    menu?.hidePopover();
    nameInput = target?.name ?? '';
    renameOpen = true;
  }

  function startEdit() {
    menu?.hidePopover();
    tagsInput = target?.text ?? '';
    tagsSelection = { start: tagsInput.length, end: tagsInput.length };
    editOpen = true;
  }

  function pressDelete() {
    if (!deleteArmed) {
      deleteArmed = true;
      return;
    }
    overlayStore.overlays = overlayStore.overlays.filter((overlay) => overlay !== target);
    menu?.hidePopover();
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
    <ScrollArea viewportClass="max-h-32 pr-3">
      <div class="flex flex-wrap gap-1">
        {#each overlayStore.overlays as overlay (overlay.name)}
          <label
            class={[CHIP, 'cursor-pointer border-base-content/20 select-none [-webkit-touch-callout:none]']}
            title={overlay.text}
            oncontextmenu={(e) => showContextMenu(e, overlay)}
            onpointerdown={(e) => startPress(e, overlay)}
            onpointermove={movePress}
            onpointerup={endPress}
            onpointercancel={endPress}
            onclickcapture={skipClickAfterLongPress}
          >
            {@render label(overlay)}
            <input
              type="checkbox"
              class="checkbox checkbox-xs ml-1"
              checked={inPrompt.has(overlay.name)}
              onchange={(e) => onedit(toggleOverlay(text, overlay, e.currentTarget.checked))}
            />
          </label>
        {/each}
        <!-- suggestions come last, dashed so they read as not saved yet -->
        {#each overlayStore.suggestions as suggestion (suggestion.source)}
          <button
            class={[CHIP, 'border-dashed border-base-content/30 opacity-70 hover:opacity-100']}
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

<!-- daisyUI's menu is display: flex, which would keep the popover showing while it's closed -->
<ul
  bind:this={menu}
  popover
  class="menu m-0 w-44 rounded-box bg-base-100 shadow [&:not(:popover-open)]:hidden"
  style:left="{menuPosition.left}px"
  style:top="{menuPosition.top}px"
  style:right="auto"
  style:bottom="auto"
>
  <li><button onclick={startRename}>✏️ Rename</button></li>
  <li><button onclick={startEdit}>🏷️ Edit tags</button></li>
  <li><button class={[deleteArmed && 'text-error']} onclick={pressDelete}>🗑️ {deleteArmed ? 'Delete?' : 'Delete'}</button></li>
</ul>

<Modal bind:open={renameOpen} title="✏️ Rename overlay">
  <form class="flex flex-col gap-3" onsubmit={saveName}>
    <input class="input w-full" name="overlayName" autocomplete="off" bind:value={nameInput} />
    {#if nameTaken}<span class="text-xs opacity-70">Another overlay already has this name</span>{/if}
    <button class="btn btn-primary" disabled={!trimmedName || nameTaken}>Save</button>
  </form>
</Modal>

<Modal bind:open={editOpen} title="🏷️ Edit {target?.name ?? 'overlay'}">
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="flex flex-col gap-3" onkeydown={saveOnEnter}>
    <PromptEditor bind:value={tagsInput} bind:selection={tagsSelection} placeholder="Tags" />
    <span class="text-xs opacity-60">Enter saves, Shift+Enter starts a new line</span>
    <button class="btn btn-primary" onclick={saveTags}>Save</button>
  </div>
</Modal>
