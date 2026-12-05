<script lang="ts" module>
  import { getVersion } from '@tauri-apps/api/app';
  import { openUrl } from '@tauri-apps/plugin-opener';
  import { relaunch } from '@tauri-apps/plugin-process';
  import { check } from '@tauri-apps/plugin-updater';

  // github.com release downloads have no CORS headers, but the API does
  const LATEST_RELEASE = 'https://api.github.com/repos/ikaikahub/nai-tag-parser/releases/latest';
  const ON_ANDROID = /android/i.test(navigator.userAgent);

  type AvailableUpdate = { tag: string; install: () => Promise<void> };

  // available: the update the notice offers, until it's dismissed or the next check. result: how the last check went,
  // for the Check now button in settings
  export const updates = $state({
    available: null as AvailableUpdate | null,
    installing: false,
    checking: false,
    result: null as string | null,
  });

  let lastCheckedAt = 0;

  // a dismissed update shows again with the next check
  export async function checkForUpdate() {
    if (updates.installing || updates.checking) return;
    lastCheckedAt = Date.now();
    updates.checking = true;
    try {
      const found = await (ON_ANDROID ? androidUpdate() : desktopUpdate());
      if (!updates.installing) updates.available = found;
      updates.result = found ? `${found.tag} is available` : 'Up to date';
    } catch (error) {
      console.warn('Update check failed', error);
      updates.result = `Couldn't check: ${error}`;
    } finally {
      updates.checking = false;
    }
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
</script>

<script lang="ts">
  import { Button } from '$lib/components/ui/button/index.js';
  import { onMount } from 'svelte';
  import { settings } from '$lib/state/settings.svelte';

  const RECHECK_AFTER_MS = 15 * 60 * 1000;

  let installError = $state<string | null>(null);

  // at launch, then whenever the app comes back into view if the last check was a while ago. a phone app resumes
  // instead of restarting, and a desktop window can stay open for days. turned off in settings, only Check now checks
  onMount(() => {
    if (settings.checkForUpdates) checkForUpdate();
    const checkIfStale = () => {
      if (!settings.checkForUpdates || document.visibilityState !== 'visible') return;
      if (Date.now() - lastCheckedAt >= RECHECK_AFTER_MS) checkForUpdate();
    };
    addEventListener('focus', checkIfStale);
    document.addEventListener('visibilitychange', checkIfStale);
    return () => {
      removeEventListener('focus', checkIfStale);
      document.removeEventListener('visibilitychange', checkIfStale);
    };
  });

  async function install() {
    if (!updates.available) return;
    updates.installing = true;
    installError = null;
    try {
      await updates.available.install();
      if (ON_ANDROID) updates.available = null;
    } catch (error) {
      installError = `Update failed: ${error}`;
    } finally {
      updates.installing = false;
    }
  }
</script>

{#if updates.available}
  <!-- the strip spans the window to centre the notice, only the notice itself takes clicks so buttons under the strip still work -->
  <div class="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex justify-center" role="status">
    <div class="pointer-events-auto flex max-w-[90vw] items-center gap-2 rounded-lg border bg-popover p-3 text-sm text-popover-foreground shadow-lg">
      <span>
        {installError ?? (updates.installing ? `Updating to ${updates.available.tag}…` : `${updates.available.tag} is available`)}
      </span>
      <Button size="sm" disabled={updates.installing} onclick={install}>Update</Button>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label="Dismiss update"
        disabled={updates.installing}
        onclick={() => (updates.available = null)}
      >
        ✕
      </Button>
    </div>
  </div>
{/if}
