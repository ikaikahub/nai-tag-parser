<script lang="ts">
  import { Button } from '$lib/components/ui/button/index.js';
  import { getVersion } from '@tauri-apps/api/app';
  import { openUrl } from '@tauri-apps/plugin-opener';
  import { relaunch } from '@tauri-apps/plugin-process';
  import { check } from '@tauri-apps/plugin-updater';
  import { onMount } from 'svelte';

  // github.com release downloads have no CORS headers, but the API does
  const LATEST_RELEASE = 'https://api.github.com/repos/ikaikahub/nai-tag-parser/releases/latest';
  const ON_ANDROID = /android/i.test(navigator.userAgent);
  const RECHECK_AFTER_MS = 15 * 60 * 1000;

  type AvailableUpdate = { tag: string; install: () => Promise<void> };

  let available = $state<AvailableUpdate | null>(null);
  let installing = $state(false);
  let installError = $state<string | null>(null);
  // ✕ hides that version until the app restarts, a newer one still shows
  let dismissedTag: string | null = null;
  let lastCheckedAt = 0;

  function checkForUpdate() {
    if (installing) return;
    lastCheckedAt = Date.now();
    (ON_ANDROID ? androidUpdate() : desktopUpdate()).then(
      (found) => {
        if (!installing) available = found && found.tag !== dismissedTag ? found : null;
      },
      (error) => console.warn('Update check failed', error),
    );
  }

  // at launch, then whenever the app comes back into view if the last check was a while ago. a phone app resumes
  // instead of restarting, and a desktop window can stay open for days
  onMount(() => {
    checkForUpdate();
    const checkIfStale = () => {
      if (document.visibilityState === 'visible' && Date.now() - lastCheckedAt >= RECHECK_AFTER_MS) checkForUpdate();
    };
    addEventListener('focus', checkIfStale);
    document.addEventListener('visibilitychange', checkIfStale);
    return () => {
      removeEventListener('focus', checkIfStale);
      document.removeEventListener('visibilitychange', checkIfStale);
    };
  });

  function dismiss() {
    dismissedTag = available?.tag ?? null;
    available = null;
  }

  // releases are tagged vN and the app version is 0.0.N
  const releaseNumber = (version: string) => Number(version.split('.').at(-1));

  async function desktopUpdate(): Promise<AvailableUpdate | null> {
    const update = await check();
    if (!update) return null;
    return {
      tag: `v${releaseNumber(update.version)}`,
      install: async () => {
        await update.downloadAndInstall();
        await relaunch();
      },
    };
  }

  // android has no updater plugin, so the browser downloads the APK and android offers to install it
  async function androidUpdate(): Promise<AvailableUpdate | null> {
    const response = await fetch(LATEST_RELEASE);
    if (!response.ok) return null;
    const release: { tag_name: string; assets: { name: string; browser_download_url: string }[] } = await response.json();
    const apk = release.assets.find((asset) => asset.name.endsWith('-android.apk'));
    const newer = Number(release.tag_name.slice(1)) > releaseNumber(await getVersion());
    if (!apk || !newer) return null;
    return { tag: release.tag_name, install: () => openUrl(apk.browser_download_url) };
  }

  async function install() {
    if (!available) return;
    installing = true;
    installError = null;
    try {
      await available.install();
      if (ON_ANDROID) available = null;
    } catch (error) {
      installError = `Update failed: ${error}`;
    } finally {
      installing = false;
    }
  }
</script>

{#if available}
  <!-- the strip spans the window to centre the notice, only the notice itself takes clicks so buttons under the strip still work -->
  <div class="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex justify-center" role="status">
    <div class="pointer-events-auto flex max-w-[90vw] items-center gap-2 rounded-lg border bg-popover p-3 text-sm text-popover-foreground shadow-lg">
      <span>{installError ?? (installing ? `Updating to ${available.tag}…` : `${available.tag} is available`)}</span>
      <Button size="sm" disabled={installing} onclick={install}>Update</Button>
      <Button variant="ghost" size="icon-sm" aria-label="Dismiss update" disabled={installing} onclick={dismiss}>✕</Button>
    </div>
  </div>
{/if}
