import { persisted } from './persisted.svelte';

// runs are very consistent, so the estimate only follows the latest few and catches up right away when the
// hardware, ComfyUI's flags or NovelAI's speed change
const AVERAGE_WINDOW = 2;

export type GenerationWork = {
  readonly steps: number;
  readonly width: number;
  readonly height: number;
  readonly samples: number;
  // ComfyUI runs the model twice per step with CFG and once at CFG 1, NovelAI counts as one
  readonly passes: number;
};

// seconds per step per megapixel per image per pass of each model's latest runs, newest last
const times = await persisted('generation-times.json', {
  recentByModel: {} as Record<string, number[]>,
});

const workOf = (work: GenerationWork) => work.steps * ((work.width * work.height) / 1e6) * work.samples * work.passes;

export function recordGenerationTime(model: string, work: GenerationWork, seconds: number) {
  const amount = workOf(work);
  if (amount <= 0) return;
  const recent = times.recentByModel[model] ?? [];
  times.recentByModel[model] = [...recent, seconds / amount].slice(-AVERAGE_WINDOW);
}

// null until the model has been timed at least once
export function estimateGenerationSeconds(model: string, work: GenerationWork) {
  const recent = times.recentByModel[model];
  if (!recent?.length) return null;
  return (recent.reduce((sum, secondsPerWork) => sum + secondsPerWork, 0) / recent.length) * workOf(work);
}
