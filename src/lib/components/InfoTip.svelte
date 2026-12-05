<script lang="ts">
  import InfoIcon from '@lucide/svelte/icons/info';
  import * as Popover from '$lib/components/ui/popover/index.js';
  import type { Snippet } from 'svelte';

  let { label, children }: { label: string; children: Snippet } = $props();

  // a mouse shows it while hovering, a click or tap keeps it open until the next one or a click elsewhere
  let open = $state(false);
  let pinned = false;
  const isMouse = (e: PointerEvent) => e.pointerType === 'mouse';

  function toggle(e: MouseEvent) {
    // stops Popover's own toggle, which would close what hovering just opened
    e.preventDefault();
    pinned = !pinned;
    open = pinned;
  }
</script>

<Popover.Root bind:open onOpenChange={(next) => !next && (pinned = false)}>
  <Popover.Trigger
    class="inline-flex shrink-0 cursor-pointer items-center opacity-60 hover:opacity-100"
    aria-label={label}
    onpointerenter={(e: PointerEvent) => isMouse(e) && (open = true)}
    onpointerleave={(e: PointerEvent) => isMouse(e) && !pinned && (open = false)}
    onclick={toggle}
  >
    <InfoIcon class="size-3.5" />
  </Popover.Trigger>
  <Popover.Content class="w-72 p-3 text-xs" onOpenAutoFocus={(e) => e.preventDefault()}>
    {@render children()}
  </Popover.Content>
</Popover.Root>
