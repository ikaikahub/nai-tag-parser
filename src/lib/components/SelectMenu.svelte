<script lang="ts" generics="T extends string | number">
  let {
    value = $bindable(),
    options,
    alignEnd = false,
    buttonClass = 'btn-ghost',
    title,
    onchange,
  }: {
    value: T;
    // the suffix sits right after the label and the hint is pushed to the right, both greyed out in the list.
    // options sharing a group are expected next to each other, and the group's name is shown above the first one
    options: readonly { value: T; label: string; suffix?: string; hint?: string; group?: string }[];
    alignEnd?: boolean;
    buttonClass?: string;
    title?: string;
    onchange?: (value: T) => void;
  } = $props();

  const uid = $props.id();
  let menu = $state<HTMLElement>();

  const current = $derived(options.find((o) => o.value === value));

  function pick(next: T) {
    value = next;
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
<!-- fills the space between the button and the window edge, on whichever side has more of it, and scrolls inside.
     it's as wide as its longest row, and opens to the left of the button when the right side has no room for that -->

<ul
  bind:this={menu}
  id="select-{uid}"
  popover
  class={[
    'dropdown menu max-h-[calc(100%-0.5rem)] w-max max-w-[calc(100vw-1rem)] min-w-48 flex-nowrap overflow-x-hidden overflow-y-auto rounded-box bg-base-100 shadow',
    alignEnd && 'dropdown-end',
  ]}
  style:position-anchor="--select-{uid}"
  style:position-try-fallbacks="flip-block, flip-inline, flip-block flip-inline"
  style:position-try-order="most-height"
>
  {#each options as o, index (o.value)}
    {#if o.group && o.group !== options[index - 1]?.group}
      <li class="menu-title">{o.group}</li>
    {/if}
    <li>
      <button class={['flex justify-between gap-4 whitespace-nowrap', o.value === value && 'menu-active']} onclick={() => pick(o.value)}>
        <span>{o.label}{#if o.suffix}<span class="ml-2 text-xs opacity-50">{o.suffix}</span>{/if}</span>
        {#if o.hint}<span class="text-xs opacity-50">{o.hint}</span>{/if}
      </button>
    </li>
  {/each}
</ul>
