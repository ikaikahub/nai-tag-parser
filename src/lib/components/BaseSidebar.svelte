<script lang="ts">
  import { onBackButtonPress } from '@tauri-apps/api/app';
  import { untrack, type Snippet } from 'svelte';
  import { MediaQuery } from 'svelte/reactivity';
  import { fade, slide } from 'svelte/transition';
  import CollapseTab from './CollapseTab.svelte';
  import { keyboard } from '$lib/state/keyboard.svelte';
  import { settings } from '$lib/state/settings.svelte';
  import { ANIMATION_MS } from '$lib/theme';

  let {
    open = $bindable(false),
    icon,
    title,
    children,
    footer,
  }: { open?: boolean; icon: string; title: string; children: Snippet; footer?: Snippet } = $props();

  const isDesktop = new MediaQuery('min-width: 768px');
  const isAndroid = /Android/i.test(navigator.userAgent);

  let resizing: { x: number; width: number } | null = null;
  let dragWidth = $state<number | null>(null);

  function startResize(e: PointerEvent & { currentTarget: HTMLElement }) {
    if (settings.sidebarCollapsed) return;
    e.preventDefault();
    resizing = { x: e.clientX, width: settings.sidebarWidth };
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function resize(e: PointerEvent) {
    if (resizing) dragWidth = Math.min(Math.max(resizing.width + e.clientX - resizing.x, 240), 800);
  }

  function endResize() {
    resizing = null;
    if (dragWidth !== null) settings.sidebarWidth = dragWidth;
    dragWidth = null;
  }

  let dragHeight = $state<number | null>(null);
  let drag: { y: number; height: number; moved: boolean } | null = null;

  // sized from the keyboard-free height so the top edge stays put when the keyboard opens
  const openHeight = $derived(Math.max(keyboard.screenHeight * 0.7 - keyboard.height, 0));
  const height = $derived(dragHeight ?? (open ? openHeight : 0));
  // the open height is left to CSS so it follows the keyboard in the same frame the page resizes
  const heightStyle = $derived(
    dragHeight !== null || !open
      ? `${height}px`
      : `max(calc(100dvh - ${keyboard.screenHeight * 0.3}px - var(--keyboard-inset, 0px)), 0px)`,
  );

  function startDrag(e: PointerEvent & { currentTarget: HTMLElement }) {
    drag = { y: e.clientY, height, moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function moveDrag(e: PointerEvent) {
    if (!drag) return;
    const delta = drag.y - e.clientY;
    if (Math.abs(delta) > 4) drag.moved = true;
    dragHeight = Math.min(Math.max(drag.height + delta, 0), openHeight);
  }

  // Android's back button closes the open drawer. the listener is only there while it's open, so back otherwise
  // does what it always does
  $effect(() => {
    if (!open || !isAndroid) return;
    const listening = onBackButtonPress(() => (open = false));
    return () => void listening.then((listener) => listener.unregister());
  });

  // a swipe down anywhere on the drawer closes it, like a bottom sheet. only once everything under the finger is
  // scrolled to its top, and not from a slider
  const SWIPE_START_PX = 10;

  function swipeToClose(element: HTMLElement) {
    let start: { x: number; y: number; height: number } | null = null;
    let swiping = false;

    const scrolledDown = (target: Element | null) => {
      for (; target && target !== element; target = target.parentElement) if (target.scrollTop > 0) return true;
      return false;
    };
    const ontouchstart = (e: TouchEvent) => {
      const target = e.target as Element;
      swiping = false;
      start =
        !open || isDesktop.current || e.touches.length !== 1 || target.closest('[role="slider"], [data-slot="slider"]') || scrolledDown(target)
          ? null
          : { x: e.touches[0].clientX, y: e.touches[0].clientY, height: openHeight };
    };
    const ontouchmove = (e: TouchEvent) => {
      if (!start) return;
      const dx = e.touches[0].clientX - start.x;
      const dy = e.touches[0].clientY - start.y;
      if (!swiping) {
        if (Math.abs(dx) < SWIPE_START_PX && Math.abs(dy) < SWIPE_START_PX) return;
        // up or sideways is scrolling or something else
        if (dy < Math.abs(dx)) return void (start = null);
        swiping = true;
      }
      e.preventDefault();
      dragHeight = Math.min(Math.max(start.height - dy, 0), start.height);
    };
    const ontouchend = () => {
      if (start && swiping) {
        animateNextHeight();
        open = (dragHeight ?? start.height) > start.height * 0.7;
        dragHeight = null;
      }
      start = null;
      swiping = false;
    };

    element.addEventListener('touchstart', ontouchstart, { passive: true });
    element.addEventListener('touchmove', ontouchmove, { passive: false });
    element.addEventListener('touchend', ontouchend);
    element.addEventListener('touchcancel', ontouchend);
    return () => {
      element.removeEventListener('touchstart', ontouchstart);
      element.removeEventListener('touchmove', ontouchmove);
      element.removeEventListener('touchend', ontouchend);
      element.removeEventListener('touchcancel', ontouchend);
    };
  }

  let body = $state<HTMLElement>();

  function revealFocused() {
    const focused = document.activeElement;
    if (body && focused instanceof HTMLElement && body.contains(focused)) focused.scrollIntoView({ block: 'nearest' });
  }

  $effect(() => {
    if (!body) return;
    const observer = new ResizeObserver(revealFocused);
    observer.observe(body);
    return () => observer.disconnect();
  });

  // opening, closing and drag releases animate, keyboard changes apply instantly so the top edge doesn't bounce
  let animateHeight = $state(false);
  let animationTimer: ReturnType<typeof setTimeout> | undefined;

  function animateNextHeight() {
    animateHeight = true;
    clearTimeout(animationTimer);
    animationTimer = setTimeout(() => (animateHeight = false), 250);
  }

  $effect(() => {
    void open;
    animateNextHeight();
  });

  function endDrag() {
    if (!drag) return;
    animateNextHeight();
    open = drag.moved ? (dragHeight ?? 0) > openHeight / 2 : !open;
    drag = null;
    dragHeight = null;
  }
</script>

{#if open && !isDesktop.current}
  <button
    class="fixed inset-0 z-40 bg-black/30"
    aria-label="Hide {title}"
    transition:fade={{ duration: 200 }}
    onclick={() => (open = false)}
  ></button>
{/if}

{#if !settings.sidebarCollapsed || !isDesktop.current}
  <aside
    {@attach (element) => untrack(() => swipeToClose(element))}
    class={[
      'flex shrink-0 flex-col gap-3 bg-card p-2 md:h-full md:w-(--w)',
      'max-md:fixed max-md:inset-x-0 max-md:bottom-(--keyboard-inset,0px) max-md:z-40 max-md:gap-0 max-md:rounded-t-box',
      'max-md:border-t max-md:border-border max-md:pb-[calc(0.5rem+env(safe-area-inset-bottom))]',
    ]}
    style:--w="{dragWidth ?? settings.sidebarWidth}px"
    transition:slide={{ axis: 'x', duration: ANIMATION_MS }}
  >
    <CollapseTab
      side="top"
      class="touch-none text-base md:hidden"
      title={open ? `Hide ${title}` : `Show ${title}`}
      onpointerdown={startDrag}
      onpointermove={moveDrag}
      onpointerup={endDrag}
      onpointercancel={endDrag}
    >
      {icon}
    </CollapseTab>

    <div
      class={[
        'flex min-h-0 flex-col gap-3 md:flex-1',
        'max-md:overflow-hidden',
        dragHeight === null && animateHeight && 'max-md:transition-[height] max-md:duration-200 max-md:ease-out',
      ]}
      style:height={isDesktop.current ? undefined : heightStyle}
    >
      <div
        bind:this={body}
        class="flex min-h-0 flex-1 flex-col gap-3 overflow-x-hidden overflow-y-auto [scrollbar-width:none] max-md:pb-3"
        onfocusin={() => requestAnimationFrame(revealFocused)}
      >
        {@render children()}
      </div>
    </div>

    {@render footer?.()}
  </aside>
{/if}

<div class="relative z-20 hidden shrink-0 md:block">
  <div
    class={['h-full w-1 bg-muted', !settings.sidebarCollapsed && 'cursor-col-resize hover:bg-primary']}
    role="separator"
    aria-orientation="vertical"
    onpointerdown={startResize}
    onpointermove={resize}
    onpointerup={endResize}
    onpointercancel={endResize}
  ></div>
  <CollapseTab
    side="right"
    title={settings.sidebarCollapsed ? 'Show sidebar' : 'Hide sidebar'}
    onclick={() => (settings.sidebarCollapsed = !settings.sidebarCollapsed)}
  >
    {settings.sidebarCollapsed ? '▶' : '◀'}
  </CollapseTab>
</div>
