<script lang="ts">
  import PromptText from './PromptText.svelte';
  import { suggestRelatedTags, suggestTags, type TagSuggestion } from '$lib/tagSuggestions';
  import { getLastCompletedTag, getTagQuery } from '$lib/tagQuery';
  import { settings } from '$lib/state/settings.svelte';

  let {
    value = $bindable(),
    selection = $bindable(),
    placeholder,
  }: {
    value: string;
    selection: { start: number; end: number };
    placeholder: string;
  } = $props();

  // textarea and the styled copy behind it must lay text out identically
  const TEXT_LAYOUT = 'px-3 py-2 text-sm leading-6 whitespace-pre-wrap break-words';
  // matches leading-6, so the list starts on the line below the caret
  const LINE_HEIGHT = 24;
  const LOOKUP_DELAY_MS = 180;

  type Popup = {
    // query completes the tag being typed, related suggests tags to go with the one just finished
    mode: 'query' | 'related';
    query: string;
    items: TagSuggestion[];
    index: number;
    hasMore: boolean;
    loadingMore: boolean;
  };

  let textarea = $state<HTMLTextAreaElement>();
  let caretMarker = $state<HTMLSpanElement>();
  let suggestionList = $state<HTMLDivElement>();
  let popup = $state<Popup | null>(null);
  let caret = $state({ top: 0, left: 0 });

  // bumped whenever the popup closes or a new lookup starts, so stale responses are dropped
  let requestId = 0;
  let lookupTimer: ReturnType<typeof setTimeout> | undefined;

  $effect(() => {
    if (textarea && (textarea.selectionStart !== selection.start || textarea.selectionEnd !== selection.end)) {
      textarea.setSelectionRange(selection.start, selection.end);
    }
  });

  $effect(() => {
    void value;
    void selection.start;
    if (popup && caretMarker) caret = { top: caretMarker.offsetTop + LINE_HEIGHT, left: caretMarker.offsetLeft };
  });

  $effect(() => () => clearTimeout(lookupTimer));

  function onselectionchange() {
    if (textarea && document.activeElement === textarea) {
      selection = { start: textarea.selectionStart, end: textarea.selectionEnd };
    }
  }

  function closePopup() {
    popup = null;
    clearTimeout(lookupTimer);
    requestId++;
  }

  function oninput(e: Event) {
    const deleting = (e as InputEvent).inputType?.startsWith('delete') ?? false;
    clearTimeout(lookupTimer);
    lookupTimer = setTimeout(() => lookUp(deleting), LOOKUP_DELAY_MS);
  }

  async function lookUp(deleting: boolean) {
    if (!textarea || textarea.selectionStart !== textarea.selectionEnd) return closePopup();
    const text = textarea.value;
    const cursor = textarea.selectionStart;

    const tag = getTagQuery(text, cursor);
    const typingTag = tag && cursor > tag.start;
    // related tags only show right after a comma is typed, not when deleting back to one
    const justFinished = !typingTag && !deleting && /,\s*$/.test(text.slice(0, cursor));
    const query = typingTag ? tag.query : justFinished ? getLastCompletedTag(text, cursor) : null;
    if (!query) return closePopup();

    const mode = typingTag ? 'query' : 'related';
    if (popup?.mode === mode && popup.query === query) return;

    const id = ++requestId;
    try {
      const { items, hasMore } =
        mode === 'query'
          ? { items: await suggestTags(query), hasMore: false }
          : await suggestRelatedTags(query, settings.relatedTagSort, 0);
      if (id !== requestId) return;
      popup = items.length ? { mode, query, items, index: 0, hasMore, loadingMore: false } : null;
    } catch (error) {
      if (id !== requestId) return;
      console.warn('[tag-suggest] lookup failed', error);
      popup = null;
    }
  }

  async function loadMoreRelated() {
    if (!popup || !popup.hasMore || popup.loadingMore) return;
    const current = popup;
    const id = requestId;
    current.loadingMore = true;
    try {
      const more = await suggestRelatedTags(current.query, settings.relatedTagSort, current.items.length);
      if (id !== requestId) return;
      current.items.push(...more.items);
      current.hasMore = more.hasMore;
    } catch (error) {
      console.warn('[tag-suggest] load more failed', error);
    } finally {
      current.loadingMore = false;
    }
  }

  // execCommand keeps the edit on the undo stack, setRangeText covers webviews without it
  function replaceText(start: number, end: number, insert: string, caretAfter: number) {
    if (!textarea) return;
    textarea.setSelectionRange(start, end);
    if (!document.execCommand('insertText', false, insert)) textarea.setRangeText(insert, start, end);
    textarea.setSelectionRange(caretAfter, caretAfter);
    value = textarea.value;
  }

  // replaces the whole prompt as one edit, so Ctrl+Z brings the old prompt back
  export function overwrite(text: string) {
    if (!textarea) return;
    textarea.focus();
    replaceText(0, textarea.value.length, text, text.length);
    // the edit counts as typing, which would otherwise open suggestions for the last tag
    closePopup();
  }

  function accept(item: TagSuggestion) {
    if (!textarea || !popup) return;
    const text = textarea.value;
    const cursor = textarea.selectionStart;
    // NovelAI tags use spaces, emoticons like ^_^ keep their underscores
    const tag = /[a-z0-9]{2}/i.test(item.value) ? item.value.replaceAll('_', ' ') : item.value;

    if (popup.mode === 'query') {
      const query = getTagQuery(text, cursor);
      if (!query) return closePopup();
      // editing a tag mid-prompt already has a comma after it
      const commaFollows = /^\s*,/.test(text.slice(query.end));
      const insert = commaFollows ? tag : `${tag}, `;
      // a tag that's already written out needs no edit, which would only add an empty undo step
      if (text.slice(query.start, query.end) !== insert) replaceText(query.start, query.end, insert, query.start + insert.length);
      closePopup();
      // a new comma finishes the tag, so related tags follow just like after typing one
      if (!commaFollows) lookupTimer = setTimeout(() => lookUp(false), LOOKUP_DELAY_MS);
      return;
    }

    // related tags go at the end of the current block and the list stays open to pick more
    const blockBreak = text.slice(cursor).search(/\n\s*\n/);
    const blockEnd = blockBreak === -1 ? text.length : cursor + blockBreak;
    const before = text.slice(0, blockEnd);
    let insert: string;
    if (item.category === 'character') {
      // characters get their own /c block
      const gap = before === '' || before.endsWith('\n\n') ? '' : before.endsWith('\n') ? '\n' : '\n\n';
      insert = `${gap}/c ${tag}`;
    } else {
      const separator = before === '' || /\s$/.test(before) ? '' : before.endsWith(',') ? ' ' : ', ';
      insert = `${separator}${tag}, `;
    }
    replaceText(blockEnd, blockEnd, insert, cursor);
  }

  function onkeydown(e: KeyboardEvent) {
    if (!popup) return;
    const count = popup.items.length;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      popup.index = (popup.index + (e.key === 'ArrowDown' ? 1 : count - 1)) % count;
      suggestionList?.children[popup.index]?.scrollIntoView({ block: 'nearest' });
    } else if ((e.key === 'Enter' && !e.shiftKey && !e.ctrlKey) || e.key === 'Tab') {
      accept(popup.items[popup.index]);
    } else if (e.key === 'Escape') {
      closePopup();
    } else {
      // moving the caret or a modified Enter (new line, generate) closes the list and does its usual thing
      if (['ArrowLeft', 'ArrowRight', 'Home', 'End', 'Enter'].includes(e.key)) closePopup();
      return;
    }
    e.preventDefault();
    e.stopPropagation();
  }
</script>

<svelte:document {onselectionchange} />

<div class="relative rounded-field border border-base-content/20 bg-base-100 focus-within:border-base-content/50">
  <div class={[TEXT_LAYOUT, 'pointer-events-none min-h-32']} aria-hidden="true">
    <PromptText text={value} />{' '}
  </div>

  {#if popup}
    <!-- an invisible copy of the text up to the caret, to find where the list goes -->
    <div class={[TEXT_LAYOUT, 'pointer-events-none invisible absolute inset-0 overflow-hidden']} aria-hidden="true">{value.slice(0, selection.start)}<span bind:this={caretMarker}></span></div>
  {/if}

  <textarea
    bind:this={textarea}
    bind:value
    {placeholder}
    spellcheck="false"
    class={[
      TEXT_LAYOUT,
      'absolute inset-0 size-full resize-none overflow-hidden bg-transparent text-transparent caret-base-content outline-none',
      'placeholder:text-base-content/40',
    ]}
    {oninput}
    {onkeydown}
    onclick={closePopup}
    onblur={closePopup}
  ></textarea>

  {#if popup}
    <!-- mousedown is cancelled so clicking a row or dragging the scrollbar keeps focus in the textarea -->
    <div
      bind:this={suggestionList}
      role="listbox"
      tabindex="-1"
      class="absolute z-30 max-h-64 w-[min(18rem,100%)] overflow-y-auto rounded-box border border-base-300 bg-base-200 shadow-lg"
      style:top="{caret.top}px"
      style:left="min({caret.left}px, 100% - min(18rem, 100%))"
      onmousedown={(e) => e.preventDefault()}
      onscroll={(e) => {
        const list = e.currentTarget;
        if (list.scrollTop + list.clientHeight >= list.scrollHeight - LINE_HEIGHT) loadMoreRelated();
      }}
    >
      {#each popup.items as item, index (item.value + ':' + index)}
        <button
          type="button"
          role="option"
          aria-selected={index === popup.index}
          class={[
            'flex w-full items-center gap-2 px-2 py-1 text-left text-xs',
            index === popup.index ? 'bg-primary/20' : 'hover:bg-base-300',
          ]}
          onclick={() => accept(item)}
          onmouseenter={() => {
            if (popup) popup.index = index;
          }}
        >
          <span class="min-w-0 flex-1 truncate">{item.label}</span>
          {#if item.antecedent}
            <span class="truncate text-[11px] opacity-50">← {item.antecedent.replaceAll('_', ' ')}</span>
          {/if}
          <span class="text-[10px] uppercase opacity-45">{item.category}</span>
          <span class="text-[11px] tabular-nums opacity-50">{item.postCount.toLocaleString()}</span>
        </button>
      {/each}
      {#if popup.loadingMore}
        <div class="px-2 py-1 text-center text-xs opacity-50">Loading more…</div>
      {/if}
    </div>
  {/if}
</div>
