<script lang="ts">
  import { flip } from 'svelte/animate';
  import { tick, untrack } from 'svelte';
  import GripVerticalIcon from '@lucide/svelte/icons/grip-vertical';
  import RefreshCwIcon from '@lucide/svelte/icons/refresh-cw';
  import { Badge } from '$lib/components/ui/badge/index.js';
  import { Button } from '$lib/components/ui/button/index.js';
  import { Input } from '$lib/components/ui/input/index.js';
  import InfoTip from './InfoTip.svelte';
  import { normalizeServerAddress } from '$lib/comfy';
  import { comfyOptions, comfyServerStatus, probeComfyServers, refreshComfyOptions } from '$lib/state/comfy.svelte';
  import { comfyAddresses, settings } from '$lib/state/settings.svelte';

  let { open = false }: { open?: boolean } = $props();

  const FLIP_MS = 150;
  const list = $derived(settings.comfyAddresses ?? []);

  let newAddress = $state('');
  let probing = $state(false);
  let draggingIndex = $state<number | null>(null);
  let rowElements: HTMLElement[] = [];
  let handleElements: HTMLButtonElement[] = [];

  $effect(() => {
    if (!open) return;
    untrack(() => {
      if (comfyAddresses().length) refreshStatuses();
    });
  });

  async function refreshStatuses() {
    probing = true;
    try {
      await probeComfyServers();
    } finally {
      probing = false;
    }
  }

  function moveItem(from: number, to: number) {
    const next = [...list];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    settings.comfyAddresses = next;
  }

  function startDrag(e: PointerEvent & { currentTarget: HTMLButtonElement }, index: number) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    draggingIndex = index;
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function dragMove(e: PointerEvent) {
    if (draggingIndex === null) return;
    let target = draggingIndex;
    for (let index = 0; index < list.length; index++) {
      const element = rowElements[index];
      if (!element) continue;
      const rect = element.getBoundingClientRect();
      const mid = rect.top + rect.height / 2;
      if (draggingIndex < index && e.clientY > mid) target = index;
      else if (draggingIndex > index && e.clientY < mid) {
        target = index;
        break;
      }
    }
    if (target !== draggingIndex) {
      moveItem(draggingIndex, target);
      draggingIndex = target;
    }
  }

  function endDrag() {
    if (draggingIndex === null) return;
    draggingIndex = null;
    refreshComfyOptions();
  }

  async function handleKey(e: KeyboardEvent, index: number) {
    if (e.key === 'ArrowUp' && index > 0) {
      e.preventDefault();
      moveItem(index, index - 1);
      await tick();
      handleElements[index - 1]?.focus();
      refreshComfyOptions();
    } else if (e.key === 'ArrowDown' && index < list.length - 1) {
      e.preventDefault();
      moveItem(index, index + 1);
      await tick();
      handleElements[index + 1]?.focus();
      refreshComfyOptions();
    }
  }

  function addServer(e: SubmitEvent) {
    e.preventDefault();
    const normalized = normalizeServerAddress(newAddress);
    if (!normalized) return;
    if (!list.includes(normalized)) {
      settings.comfyAddresses = [...list, normalized];
      refreshStatuses();
    }
    newAddress = '';
  }

  function commitEdit(index: number, input: HTMLInputElement) {
    const normalized = normalizeServerAddress(input.value);
    if (!normalized) {
      removeServer(index);
      return;
    }
    if (normalized === list[index]) {
      input.value = normalized;
      return;
    }
    if (list.some((each, i) => i !== index && each === normalized)) {
      input.value = list[index];
      return;
    }
    const next = [...list];
    next[index] = normalized;
    settings.comfyAddresses = next;
    refreshStatuses();
  }

  function removeServer(index: number) {
    settings.comfyAddresses = list.filter((_, i) => i !== index);
    refreshComfyOptions();
  }

  function dotClass(address: string) {
    const status = comfyServerStatus[address];
    if (status === 'online') return 'bg-emerald-500';
    if (status === 'checking') return 'bg-amber-400 animate-pulse';
    if (status === 'offline') return 'bg-destructive/80';
    return 'bg-muted-foreground/40';
  }

  function statusTitle(address: string) {
    const status = comfyServerStatus[address];
    if (comfyOptions.server === address) return 'Active server';
    if (status === 'online') return 'Online (standby)';
    if (status === 'checking') return 'Checking…';
    if (status === 'offline') return 'Offline';
    return 'Not checked';
  }
</script>

<div class="flex flex-col gap-1.5">
  <div class="flex items-center justify-between gap-2">
    <span class="flex items-center gap-1.5 text-sm">
      🖥️ ComfyUI servers
      <InfoTip label="About ComfyUI servers">
        Drag to prioritize — uses the first reachable server. For Anima models, ComfyUI needs the model in
        models/diffusion_models, qwen_3_06b_base in text_encoders and qwen_image_vae in vae.
      </InfoTip>
    </span>
    {#if list.length}
      <Button
        type="button"
        variant="ghost"
        size="icon-xs"
        title="Check server status"
        disabled={probing}
        onclick={refreshStatuses}
      >
        <RefreshCwIcon class={['size-3.5', probing && 'animate-spin']} />
      </Button>
    {/if}
  </div>

  {#if list.length}
    <div class="flex flex-col gap-1.5 rounded-lg border border-border bg-muted/30 p-1.5">
      {#each list as address, index (address)}
        {@const active = comfyOptions.server === address}
        {@const status = comfyServerStatus[address]}
        <div
          bind:this={rowElements[index]}
          animate:flip={{ duration: FLIP_MS }}
          class={[
            'flex items-center gap-1.5 rounded-md border bg-card px-2 py-1 shadow-xs transition-shadow',
            draggingIndex === index ? 'z-10 border-primary ring-2 ring-primary/40 shadow-md' : 'border-border',
          ]}
        >
          <button
            bind:this={handleElements[index]}
            type="button"
            class="touch-none cursor-grab rounded p-0.5 text-muted-foreground hover:text-foreground active:cursor-grabbing"
            title="Drag or use ↑/↓ keys to reorder priority"
            aria-label="Reorder {address}"
            onpointerdown={(e) => startDrag(e, index)}
            onpointermove={dragMove}
            onpointerup={endDrag}
            onpointercancel={endDrag}
            onkeydown={(e) => handleKey(e, index)}
          >
            <GripVerticalIcon class="size-4" />
          </button>

          <span class={['size-2 shrink-0 rounded-full', dotClass(address)]} title={statusTitle(address)}></span>

          <Input
            class="h-7 min-w-0 flex-1 border-0 bg-transparent px-1 font-mono text-xs shadow-none focus-visible:bg-background focus-visible:ring-1"
            value={address}
            aria-label="ComfyUI server address {index + 1}"
            onblur={(e) => commitEdit(index, e.currentTarget)}
            onkeydown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
          />

          {#if active}
            <Badge variant="secondary" class="shrink-0 px-1.5 py-0 text-[10px]">Active</Badge>
          {:else if status === 'offline'}
            <span class="shrink-0 text-[10px] text-muted-foreground">Offline</span>
          {/if}

          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            title="Remove server"
            onclick={() => removeServer(index)}
          >
            🗑️
          </Button>
        </div>
      {/each}
    </div>
  {/if}

  <form class="flex w-full gap-1" onsubmit={addServer}>
    <Input
      class="h-8 w-full font-mono text-xs"
      name="comfyAddress"
      placeholder="http://127.0.0.1:8188"
      bind:value={newAddress}
    />
    <Button type="submit" variant="outline" size="sm" title="Add ComfyUI server" disabled={!newAddress.trim()}>➕</Button>
  </form>
</div>
