import { ANIMA_WORKFLOW, ComfyUnreachableError, findNodes, getComfyOptions, type ChoiceGuide, type ComfyOptions } from '$lib/comfy';
import { settings } from './settings.svelte';

// the samplers and schedulers the ComfyUI server offers, loaded while an Anima model is picked
export const comfyOptions = $state<ComfyOptions & { error: string }>({ models: [], samplers: [], schedulers: [], loras: [], error: '' });

// the popup shown when ComfyUI doesn't answer, from whichever page was asking
export const comfyUnavailable = $state({ open: false });

// true when the error was ComfyUI not answering, which opens the popup instead of showing the error
export function handleUnreachable(error: unknown) {
  if (!(error instanceof ComfyUnreachableError)) return false;
  comfyUnavailable.open = true;
  return true;
}

// bumped by each refresh, so an address typed halfway that fails slowly can't overwrite the newer answer
let refreshVersion = 0;

export async function refreshComfyOptions() {
  const version = ++refreshVersion;
  try {
    const options = await getComfyOptions(settings.comfyAddress, ANIMA_WORKFLOW, findNodes(ANIMA_WORKFLOW));
    if (version === refreshVersion) Object.assign(comfyOptions, options, { error: '' });
  } catch (e) {
    if (version !== refreshVersion) return;
    // no popup here, this runs on its own at launch and while the address is typed. generating shows it instead
    comfyOptions.error = e instanceof ComfyUnreachableError ? '' : e instanceof Error ? e.message : String(e);
  }
}

// the ones adding noise first, then the deterministic ones. in each, fastest first, and within the same speed
// the default leads, labelled ai comes next to last and bad last. the current value stays listed even before
// ComfyUI has answered, if it doesn't know it or if it's hidden
export function comfyChoices(list: string[], current: string, guide: ChoiceGuide) {
  const shown = list.filter((value) => value === current || !guide.hidden?.has(value));
  const values = shown.includes(current) ? shown : [current, ...shown];
  const group = (value: string) => (guide.addsNoise ? (guide.addsNoise.has(value) ? 'Adds noise' : 'Deterministic') : undefined);
  const groupOrder = (value: string) => (guide.addsNoise?.has(value) ? 0 : 1);
  const lookOrder = (value: string) => {
    const label = guide.labels[value] ?? '';
    return /\bbad\b/i.test(label) ? 2 : /\bai\b/i.test(label) ? 1 : 0;
  };
  const time = (value: string) => guide.time?.[value] ?? 1;
  const isDefault = (value: string) => (guide.labels[value] === 'default' ? 0 : 1);
  return values
    .toSorted(
      (first, second) =>
        groupOrder(first) - groupOrder(second) ||
        time(first) - time(second) ||
        lookOrder(first) - lookOrder(second) ||
        isDefault(first) - isDefault(second) ||
        first.localeCompare(second),
    )
    .map((value) => {
      const time = guide.time?.[value];
      const hints = [guide.labels[value], guide.hidden?.has(value) && 'broken on Anima'];
      return {
        value,
        label: value,
        suffix: time ? `${time}× time` : undefined,
        hint: hints.filter(Boolean).join(' · ') || undefined,
        group: group(value),
      };
    });
}
