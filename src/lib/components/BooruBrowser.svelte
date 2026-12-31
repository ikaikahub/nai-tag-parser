<script lang="ts">
  import { invoke } from '@tauri-apps/api/core';
  import { listen } from '@tauri-apps/api/event';
  import { onDestroy, onMount, tick } from 'svelte';
  import { toast } from 'svelte-sonner';
  import { Button } from '$lib/components/ui/button/index.js';
  import { Spinner } from '$lib/components/ui/spinner/index.js';
  import { androidBridge } from '$lib/android';
  import { BOORU_SITES, BOORU_SITE_LIST, booruSiteOf, formatBooruTags, parseBooruPost, type BooruSite, type BooruTag } from '$lib/booru';
  import { usePrompt } from '$lib/state/mainPage.svelte';

  let { open = $bindable(false) }: { open: boolean } = $props();

  const isAndroid = /Android/i.test(navigator.userAgent);
  const isIos =
    /iPhone|iPad/i.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

  let viewport = $state<HTMLElement>();
  let currentUrl = $state(BOORU_SITES.danbooru.home);
  let loading = $state(false);
  let extracting = $state(false);
  let error = $state('');
  let hasOpened = false;

  const activeSite = $derived(booruSiteOf(currentUrl));
  const currentPost = $derived(parseBooruPost(currentUrl));

  function displayUrl(url: string) {
    try {
      const parsed = new URL(url);
      return `${parsed.host}${parsed.pathname}${parsed.search}`;
    } catch {
      return url;
    }
  }

  async function applyExtractedTags(tags: readonly BooruTag[]) {
    const formatted = formatBooruTags(tags);
    if (!formatted) {
      toast.error('No tags found on this post');
      return;
    }
    await usePrompt(formatted, null);
  }

  function closeOverlay() {
    open = false;
    void invoke('booru_hide').catch(() => {});
  }

  function syncBounds() {
    if (!open || !viewport) return;
    const rect = viewport.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) return;
    void invoke('booru_set_bounds', {
      x: rect.left,
      y: rect.top,
      width: rect.width,
      height: rect.height,
    }).catch(() => {});
  }

  async function switchSite(site: BooruSite) {
    error = '';
    const url = BOORU_SITES[site].home;
    currentUrl = url;
    loading = true;
    try {
      await invoke('booru_navigate', { url });
    } catch (e) {
      loading = false;
      error = String(e);
    }
  }

  function historyAction(action: 'back' | 'forward' | 'reload') {
    error = '';
    void invoke('booru_history', { action }).catch((e) => (error = String(e)));
  }

  async function useCurrentTags() {
    if (!currentPost || extracting) return;
    extracting = true;
    error = '';
    try {
      const tags = await invoke<BooruTag[]>('booru_extract_tags');
      closeOverlay();
      await applyExtractedTags(tags);
    } catch (e) {
      error = e instanceof Error ? e.message : String(e);
    } finally {
      extracting = false;
    }
  }

  // Android dispatches extracted tags back to the main WebView through a CustomEvent
  onMount(() => {
    const onAndroidTags = (event: Event) => {
      const detail = (event as CustomEvent<{ url?: string; tags?: BooruTag[] }>).detail;
      const url = detail?.url ?? '';
      if (detail?.tags?.length) {
        void applyExtractedTags(detail.tags);
      } else if (url) {
        void invoke<BooruTag[]>('booru_fetch_post_tags', { url })
          .then((tags) => applyExtractedTags(tags))
          .catch((e) => toast.error(String(e)));
      }
    };
    window.addEventListener('boorutags', onAndroidTags);

    const listening = listen<{ url: string; loading: boolean }>('booru-state', (event) => {
      if (event.payload.url) currentUrl = event.payload.url;
      loading = event.payload.loading;
    });

    return () => {
      window.removeEventListener('boorutags', onAndroidTags);
      void listening.then((unlisten) => unlisten());
    };
  });

  // opens the native Android dialog directly, or mounts and positions the desktop child webview
  $effect(() => {
    if (!open) return;

    const bridge = androidBridge();
    if (bridge?.openBooru) {
      open = false;
      bridge.openBooru(BOORU_SITES.danbooru.home);
      return;
    }

    if (isIos) {
      open = false;
      toast.error('The embedded booru browser is available on desktop and Android');
      return;
    }

    let cancelled = false;
    let rafId = 0;
    let observer: ResizeObserver | null = null;
    const scheduleBounds = () => {
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        syncBounds();
      });
    };

    error = '';
    void tick().then(async () => {
      if (cancelled || !viewport) return;
      const rect = viewport.getBoundingClientRect();
      try {
        const url = await invoke<string>('booru_open', {
          url: hasOpened ? null : BOORU_SITES.danbooru.home,
          x: rect.left,
          y: rect.top,
          width: rect.width,
          height: rect.height,
        });
        if (cancelled) {
          void invoke('booru_hide').catch(() => {});
          return;
        }
        hasOpened = true;
        currentUrl = url;
      } catch (e) {
        if (!cancelled) error = String(e);
      }

      if (cancelled || !viewport) return;
      observer = new ResizeObserver(scheduleBounds);
      observer.observe(viewport);
      window.addEventListener('resize', scheduleBounds);
    });

    return () => {
      cancelled = true;
      if (rafId) cancelAnimationFrame(rafId);
      observer?.disconnect();
      window.removeEventListener('resize', scheduleBounds);
      void invoke('booru_hide').catch(() => {});
    };
  });

  onDestroy(() => {
    if (hasOpened) void invoke('booru_hide').catch(() => {});
  });

  function onkeydown(e: KeyboardEvent) {
    if (open && e.key === 'Escape') {
      e.preventDefault();
      closeOverlay();
    }
  }
</script>

<svelte:window {onkeydown} />

{#if open && !isAndroid && !isIos}
  <!-- svelte-ignore a11y_click_events_have_key_events -->
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div
    class="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-3 md:p-6"
    onclick={(e) => e.target === e.currentTarget && closeOverlay()}
  >
    <div
      role="dialog"
      aria-label="Booru browser"
      class="flex h-full w-full max-w-6xl flex-col overflow-hidden rounded-lg border border-border bg-background shadow-2xl"
    >
      <div class="flex shrink-0 items-center gap-1.5 border-b border-border bg-card px-2.5 py-2">
        <Button variant="ghost" size="icon-sm" title="Back" onclick={() => historyAction('back')}>◀</Button>
        <Button variant="ghost" size="icon-sm" title="Forward" onclick={() => historyAction('forward')}>▶</Button>
        <Button variant="ghost" size="icon-sm" title="Reload" onclick={() => historyAction('reload')}>↻</Button>

        <div class="flex items-center gap-1 px-1">
          {#each BOORU_SITE_LIST as site (site)}
            <Button
              variant={activeSite === site ? 'secondary' : 'ghost'}
              size="xs"
              class={[activeSite === site && 'border border-primary/60 text-primary']}
              onclick={() => switchSite(site)}
            >
              {BOORU_SITES[site].label}
            </Button>
          {/each}
        </div>

        <div class="flex min-w-0 flex-1 items-center gap-1.5 rounded bg-background/70 px-2 py-1 text-xs text-muted-foreground">
          {#if loading}<Spinner class="size-3 shrink-0" />{/if}
          <span class="truncate font-mono" title={currentUrl}>{displayUrl(currentUrl)}</span>
        </div>

        <Button variant="ghost" size="icon-sm" title="Close" onclick={closeOverlay}>✕</Button>
      </div>

      <!-- The native child webview is positioned directly over this slot -->
      <div bind:this={viewport} class="relative min-h-0 flex-1 bg-background"></div>

      <div class="flex shrink-0 items-center justify-between gap-3 border-t border-border bg-card px-3 py-2">
        <div class="min-w-0 truncate text-xs">
          {#if error}
            <span class="text-destructive">⚠️ {error}</span>
          {:else if currentPost}
            <span class="text-foreground/80">
              {BOORU_SITES[currentPost.site].label} #{currentPost.postId}
            </span>
          {:else}
            <span class="text-muted-foreground">Browse to a Danbooru, Gelbooru or nhentai post to copy its tags</span>
          {/if}
        </div>

        <Button
          size="sm"
          class="shrink-0"
          disabled={!currentPost || extracting}
          title={currentPost ? 'Copy all tags from this post to the prompt box and open Generate' : 'Open a Danbooru, Gelbooru or nhentai post first'}
          onclick={useCurrentTags}
        >
          {#if extracting}
            <Spinner class="size-3.5" /> Reading tags…
          {:else}
            Use tags
          {/if}
        </Button>
      </div>
    </div>
  </div>
{/if}
