import { ANIMA_WORKFLOW, findNodes, getComfyOptions, type ComfyOptions } from '$lib/comfy';
import { settings } from './settings.svelte';

// the samplers and schedulers the ComfyUI server offers, loaded while an Anima model is picked
export const comfyOptions = $state<ComfyOptions & { error: string }>({ models: [], samplers: [], schedulers: [], loras: [], error: '' });

export async function refreshComfyOptions() {
  try {
    Object.assign(comfyOptions, await getComfyOptions(settings.comfyAddress, ANIMA_WORKFLOW, findNodes(ANIMA_WORKFLOW)), { error: '' });
  } catch (e) {
    comfyOptions.error = e instanceof Error ? e.message : String(e);
  }
}

// keeps the current value listed even before ComfyUI has answered or if it doesn't know it
export const comfyChoices = (list: string[], current: string) =>
  (list.includes(current) ? list : [current, ...list]).map((value) => ({ value, label: value }));
