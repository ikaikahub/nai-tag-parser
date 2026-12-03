<script lang="ts">
  import ImageMenu, { savedImageActions } from './ImageMenu.svelte';
  import { Badge } from '$lib/components/ui/badge/index.js';
  import { Spinner } from '$lib/components/ui/spinner/index.js';
  import { history, historySelection, loadMoreHistory } from '$lib/state/history.svelte';
  import type { Resolution } from '$lib/presets';
  import type { GenerationProgress } from '$lib/state/generationTimes.svelte';
  import { settings } from '$lib/state/settings.svelte';

  type PendingGeneration = {
    readonly id: number;
    readonly size: Resolution;
    readonly previews: readonly { readonly src: string | null }[];
    readonly progress: GenerationProgress;
  };

  let {
    pending,
    now,
    onselect,
    onselectpending,
  }: {
    pending: readonly PendingGeneration[];
    now: number;
    onselect: (id: number) => void;
    onselectpending: (id: number) => void;
  } = $props();

  let buttons: Record<number, HTMLElement> = $state({});

  $effect(() => {
    if (historySelection.entryId !== null) buttons[historySelection.entryId]?.scrollIntoView({ block: 'nearest' });
  });

  function onscroll(e: Event & { currentTarget: HTMLElement }) {
    const el = e.currentTarget;
    if (el.scrollTop + el.clientHeight > el.scrollHeight - 300) loadMoreHistory();
  }
</script>

<div class="flex h-full w-28 shrink-0 flex-col gap-1 overflow-y-auto border-l border-border bg-card p-1" {onscroll}>
  {#each pending as job (job.id)}
    {@const preview = job.previews.find((each) => each.src !== null)?.src ?? null}
    {@const fraction = job.progress.fraction(now)}
    <button
      class="relative grid shrink-0 place-items-center overflow-hidden rounded-lg border-2 border-transparent bg-muted"
      style:aspect-ratio="{job.size.width} / {job.size.height}"
      title="Generating"
      onclick={() => onselectpending(job.id)}
    >
      {#if preview}
        <img src={preview} alt="" decoding="async" class={['absolute inset-0 size-full object-cover opacity-70', settings.blurStreamed && 'blur-sm']} />
      {/if}
      <Spinner class="relative size-5 opacity-80" />
      {#if fraction !== null}
        <span class="absolute bottom-0 left-0 h-1 bg-primary/70 transition-[width] duration-100 ease-linear" style:width="{fraction * 100}%"></span>
      {/if}
    </button>
  {/each}
  {#each history.items as entry (entry.id)}
    <ImageMenu actions={savedImageActions(entry.images[0].id, entry.images[0].relative_path)}>
      <button
        bind:this={buttons[entry.id]}
        title={entry.prompt_text}
        class={[
          'relative shrink-0 overflow-hidden rounded-lg border-2',
          historySelection.entryId === entry.id ? 'border-primary' : 'border-transparent',
        ]}
        onclick={() => onselect(entry.id)}
      >
        <img src={entry.images[0].src} alt="" loading="lazy" width={entry.width} height={entry.height} class="h-auto w-full" />
        {#if entry.images.length > 1}
          <Badge variant="secondary" class="absolute right-0.5 bottom-0.5">x{entry.images.length}</Badge>
        {/if}
        {#if entry.images.some((image) => image.favourite)}
          <span class="absolute top-0.5 right-0.5 text-xs leading-none" title="Has a favourite">💖</span>
        {/if}
      </button>
    </ImageMenu>
  {/each}
  {#if history.loading}
    <Spinner class="size-6 mx-auto" />
  {/if}
</div>
