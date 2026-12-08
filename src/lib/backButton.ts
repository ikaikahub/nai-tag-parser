import { onBackButtonPress } from '@tauri-apps/api/app';
import type { PluginListener } from '@tauri-apps/api/core';

const isAndroid = /Android/i.test(navigator.userAgent);

// what Android's back button closes, the last opened first, so a menu over the drawer closes before the drawer does
const closers: (() => void)[] = [];
let listener: Promise<PluginListener> | null = null;

// back runs close while this is registered. returns the unregister. with nothing registered, back does what it always
// does, since any listener stops that
export function closeOnBack(close: () => void) {
  if (!isAndroid) return () => {};
  closers.push(close);
  listener ??= onBackButtonPress(() => closers.at(-1)?.());
  return () => {
    const index = closers.lastIndexOf(close);
    if (index !== -1) closers.splice(index, 1);
    if (closers.length || !listener) return;
    void listener.then((each) => each.unregister());
    listener = null;
  };
}
