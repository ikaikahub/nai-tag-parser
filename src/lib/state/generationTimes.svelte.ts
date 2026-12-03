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

// seconds per unit of work of each timed thing's latest runs, newest last. an image model's unit is a step of one
// megapixel image in one pass, TIPO's is one candidate
const times = await persisted('generation-times.json', {
  recentByModel: {} as Record<string, number[]>,
});

const workOf = (work: GenerationWork) => work.steps * ((work.width * work.height) / 1e6) * work.samples * work.passes;

export function recordTime(key: string, amount: number, seconds: number) {
  if (amount <= 0) return;
  const recent = times.recentByModel[key] ?? [];
  times.recentByModel[key] = [...recent, seconds / amount].slice(-AVERAGE_WINDOW);
}

// null until it has been timed at least once
export function estimateTime(key: string, amount: number) {
  const recent = times.recentByModel[key];
  if (!recent?.length) return null;
  return (recent.reduce((sum, secondsPerWork) => sum + secondsPerWork, 0) / recent.length) * amount;
}

export const recordGenerationTime = (model: string, work: GenerationWork, seconds: number) => recordTime(model, workOf(work), seconds);

export const estimateGenerationSeconds = (model: string, work: GenerationWork, fallbackModel?: string) => {
  const amount = workOf(work);
  return estimateTime(model, amount) ?? (fallbackModel ? estimateTime(fallbackModel, amount) : null);
};

export const formatSeconds = (seconds: number) =>
  seconds < 60 ? `${seconds.toFixed(1)}s` : `${Math.floor(seconds / 60)}m ${(seconds % 60).toFixed(1)}s`;

// how far one generation has got against its estimate, shown the same way on the Generate and Prompts pages.
// waiting in a queue or loading a model isn't part of the estimate, so the countdown and bar hold still through those
export class GenerationProgress {
  readonly estimate: number | null;
  readonly #stepSeconds: number | null;
  // false while it waits here for the ones before it
  running = $state(false);
  #startedAt = $state(0);
  // the node ComfyUI is running, NovelAI never sends one
  #stage = $state<string | null>(null);
  // the stage the steps came from, so the step count goes away once ComfyUI moves on to decoding
  #stepProgress = $state<{ step: number; steps: number; stage: string | null } | null>(null);
  #samplingSince = 0;
  #waitingMs = $state(0);
  #lastTick = 0;

  constructor(estimate: number | null, steps: number) {
    this.estimate = estimate;
    this.#stepSeconds = estimate === null ? null : estimate / steps;
  }

  start(now: number) {
    this.running = true;
    this.#startedAt = this.#lastTick = now;
  }

  readonly onstage = (stage: string) => {
    if (stage === 'Sampling') this.#samplingSince = performance.now();
    this.#stage = stage;
  };

  readonly onprogress = (step: number, steps: number) => {
    this.#stepProgress = { step, steps, stage: this.#stage };
  };

  // a model whose loader is cached can still have to move back onto the GPU, which happens inside the sampler
  // before its first step. a first step taking over two steps' time is that
  #isWaiting(now: number) {
    const stage = this.#stage;
    return (
      !this.running ||
      !!stage?.startsWith('Loading') ||
      stage === 'Waiting in queue' ||
      (stage === 'Sampling' &&
        this.#stepProgress?.stage !== 'Sampling' &&
        this.#stepSeconds !== null &&
        (now - this.#samplingSince) / 1000 > 2 * this.#stepSeconds)
    );
  }

  // called on a timer, the time since the last call is left out while it waits
  tick(now: number) {
    if (this.running && this.#isWaiting(now)) this.#waitingMs += now - this.#lastTick;
    this.#lastTick = now;
  }

  #elapsedSeconds(now: number) {
    return this.running ? (now - this.#startedAt - this.#waitingMs) / 1000 : 0;
  }

  // the whole estimate while it waits, null when there's no estimate yet
  secondsLeft(now: number) {
    return this.estimate === null ? null : Math.max(this.estimate - this.#elapsedSeconds(now), 0);
  }

  // moves smoothly with the time against the estimate and stops short of full so a slow run doesn't look finished.
  // a model's first run has no estimate yet, so it follows the steps
  fraction(now: number) {
    if (!this.running) return null;
    if (this.estimate !== null) return Math.min(this.#elapsedSeconds(now) / this.estimate, 0.95);
    return this.#stepProgress ? this.#stepProgress.step / this.#stepProgress.steps : null;
  }

  // ComfyUI's current node and its step, then the estimate counting down
  status(now: number) {
    if (!this.running) return `Waiting${this.estimate !== null ? ` · ~${formatSeconds(this.estimate)}` : ''}`;
    const stage = this.#stage;
    if (this.#isWaiting(now)) return stage === 'Sampling' ? 'Loading model' : stage;
    const steps = this.#stepProgress?.stage === stage ? `${this.#stepProgress!.step}/${this.#stepProgress!.steps}` : null;
    const remaining = this.secondsLeft(now);
    const countdown = remaining === null ? null : remaining > 0 ? `~${formatSeconds(remaining)} left` : 'almost done';
    return [[stage, steps].filter(Boolean).join(' '), countdown].filter(Boolean).join(' · ') || null;
  }
}
