<script lang="ts" generics="T extends string | number">
  import { recentChoices, rememberChoice } from '$lib/state/recentChoices.svelte';

  let {
    value = $bindable(),
    options,
    alignEnd = false,
    buttonClass = 'btn-ghost',
    title,
    recentKey,
    onchange,
  }: {
    value: T;
    options: readonly { value: T; label: string }[];
    alignEnd?: boolean;
    buttonClass?: string;
    title?: string;
    // long lists name themselves so the last few picks are listed first
    recentKey?: string;
    onchange?: (value: T) => void;
  } = $props();

  const uid = $props.id();
  let menu = $state<HTMLElement>();

  const current = $derived(options.find((o) => o.value === value));

  const recent = $derived(
    recentKey
      ? recentChoices(recentKey)
          .map((recentValue) => options.find((o) => o.value === recentValue))
          .filter((o) => o !== undefined)
      : [],
  );
  const ordered = $derived([...recent, ...options.filter((o) => !recent.includes(o))]);

  function pick(next: T) {
    value = next;
    if (recentKey) rememberChoice(recentKey, next);
    menu?.hidePopover();
    onchange?.(next);
  }
</script>

<button
  class={['btn min-w-0 justify-between gap-2 font-normal', buttonClass]}
  popovertarget="select-{uid}"
  style:anchor-name="--select-{uid}"
  {title}
>
  <span class="truncate">{current?.label ?? ''}</span>▾
</button>
<!-- fills the space between the button and the window edge, on whichever side has more of it, and scrolls inside -->
<ul
  bind:this={menu}
  id="select-{uid}"
  popover
  class={[
    'dropdown menu max-h-[calc(100%-0.5rem)] w-max max-w-full min-w-48 flex-nowrap overflow-x-hidden overflow-y-auto rounded-box bg-base-100 shadow',
    alignEnd && 'dropdown-end',
  ]}
  style:position-anchor="--select-{uid}"
  style:position-try-fallbacks="flip-block"
  style:position-try-order="most-height"
>
  {#each ordered as o, index (o.value)}
    <li><button class:menu-active={o.value === value} onclick={() => pick(o.value)}>{o.label}</button></li>
    {#if index === recent.length - 1 && recent.length < ordered.length}
      <li class="pointer-events-none my-1 border-t border-base-content/10"></li>
    {/if}
  {/each}
</ul>
