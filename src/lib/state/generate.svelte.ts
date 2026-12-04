import { animaModel } from '$lib/comfy';
import { persisted } from './persisted.svelte';

export type GenerationParams = {
    steps: number;
    scale: number;
    seed: number | null;
    sampler: string;
    // NovelAI only
    cfg_rescale: number;
    // ComfyUI only
    scheduler: string;
    easyCache: EasyCacheSettings;
};

// ComfyUI's EasyCache reuses a step's result when the model's output barely changed, which only happens with
// enough steps, so it's off by default
export type EasyCacheSettings = { enabled: boolean; reuseThreshold: number; startPercent: number; endPercent: number };

const EASY_CACHE_DEFAULTS: EasyCacheSettings = { enabled: false, reuseThreshold: 0.2, startPercent: 0.15, endPercent: 0.95 };

// quality and ucPreset are preset ids, see qualityPresets and ucPresets
type ModelSettings = { params: GenerationParams; quality: string; ucPreset: string };

// the LoRA file picked for an Anima model, '' for none
type LoraChoice = { lora: string; loraStrength: number };

const NO_LORA: LoraChoice = { lora: '', loraStrength: 1 };

// everything one generation runs with, the sidebar's settings or the prompt generator's own for its previews
export type GenerationSetup = ModelSettings & LoraChoice & { model: string; effort: 'high' | 'medium'; mode: 'anime' | 'furry' };

const isTurboModel = (model: string) => animaModel(model)?.family === 'anima-turbo';
const isTurboLora = (lora: string) => /turbo/i.test(lora);
const isTurbo = (model: string, lora: string) => isTurboModel(model) || isTurboLora(lora);
const comfyStepBucket = (model: string, lora: string): 'turbo' | 'normal' => (isTurbo(model, lora) ? 'turbo' : 'normal');
// switching onto a Turbo model disables a Turbo LoRA, any other LoRA stays selected
const resolveComfyLora = (model: string, lora: LoraChoice): LoraChoice => (isTurboModel(model) && isTurboLora(lora.lora) ? NO_LORA : lora);

// what a model starts with the first time it's picked, a Turbo LoRA makes any Anima model run like Turbo.
// distilled Turbo already looks polished, quality and UC tags only push it further into the AI look. what any other
// LoRA wants isn't known, so with one they start off too
export function modelDefaults(model: string, lora = ''): ModelSettings {
    const anima = animaModel(model);
    if (anima) {
        const turbo = isTurboLora(lora);
        const presets = lora || isTurbo(model, lora) ? 'none' : null;
        return {
            params: {
                steps: turbo ? 8 : anima.steps,
                scale: turbo ? 1 : anima.cfg,
                seed: null,
                // the Turbo LoRA's creator finds er_sde too noisy with it and suggests plain euler
                sampler: turbo ? 'euler' : 'er_sde',
                cfg_rescale: 0,
                scheduler: 'simple',
                easyCache: { ...EASY_CACHE_DEFAULTS },
            },
            quality: presets ?? 'standard',
            ucPreset: presets ?? 'recommended',
        };
    }
    return {
        params: {
            steps: 23,
            scale: 7,
            seed: null,
            sampler: 'k_euler_ancestral',
            cfg_rescale: 0,
            scheduler: 'simple',
            easyCache: { ...EASY_CACHE_DEFAULTS },
        },
        quality: 'standard',
        ucPreset: 'heavy',
    };
}

export const generationSettings = await persisted('generation.json', {
    model: 'nai-diffusion-5-full',
    effort: 'high' as 'high' | 'medium',
    mode: 'anime' as 'anime' | 'furry',
    quality: 'standard',
    ucPreset: 'heavy',
    size: { width: 832, height: 1216 },
    samples: 1,
    params: modelDefaults('nai-diffusion-5-full').params,
    ...NO_LORA,
});

// settings saved before a field existed, like the scheduler or EasyCache, get it filled in from the defaults
export const withDefaultParams = (model: string, params: Partial<GenerationParams>): GenerationParams => ({
    ...modelDefaults(model).params,
    ...params,
});

generationSettings.params = withDefaultParams(generationSettings.model, generationSettings.params);

// NovelAI models keep their own settings per model; ComfyUI shares all settings except step count, which only
// keeps two values (turbo model/LoRA vs normal)
const savedModelSettings = await persisted('model-settings.json', {
    // quality is missing from settings saved before it was kept per model
    byModel: {} as Record<string, Omit<ModelSettings, 'quality'> & { quality?: string }>,
    comfy: null as (ModelSettings & LoraChoice) | null,
    comfySteps: { turbo: 8, normal: 30 },
});

function savedNovelAiSettings(model: string): ModelSettings {
    const defaults = modelDefaults(model);
    const saved = savedModelSettings.byModel[model];
    if (!saved) return defaults;
    return {
        params: { ...defaults.params, ...saved.params },
        quality: saved.quality ?? defaults.quality,
        ucPreset: saved.ucPreset,
    };
}

function comfyStateFor(model: string, base: ModelSettings & LoraChoice, nextLora?: LoraChoice): ModelSettings & LoraChoice {
    const chosenLora = nextLora ?? resolveComfyLora(model, { lora: base.lora, loraStrength: base.loraStrength });
    const steps = savedModelSettings.comfySteps[comfyStepBucket(model, chosenLora.lora)];
    return {
        ...base,
        ...chosenLora,
        params: { ...base.params, steps },
    };
}

function savedComfyState(model: string): ModelSettings & LoraChoice {
    const base: ModelSettings & LoraChoice = savedModelSettings.comfy
        ? { ...savedModelSettings.comfy, params: withDefaultParams(model, savedModelSettings.comfy.params) }
        : { ...modelDefaults(model, ''), ...NO_LORA };
    return comfyStateFor(model, base);
}

function saveCurrent() {
    const snapshot = $state.snapshot(generationSettings);
    if (animaModel(snapshot.model)) {
        savedModelSettings.comfySteps[comfyStepBucket(snapshot.model, snapshot.lora)] = snapshot.params.steps;
        savedModelSettings.comfy = {
            params: snapshot.params,
            quality: snapshot.quality,
            ucPreset: snapshot.ucPreset,
            lora: snapshot.lora,
            loraStrength: snapshot.loraStrength,
        };
        return;
    }
    savedModelSettings.byModel[snapshot.model] = {
        params: snapshot.params,
        quality: snapshot.quality,
        ucPreset: snapshot.ucPreset,
    };
}

export function switchModel(model: string) {
    if (model === generationSettings.model) return;
    saveCurrent();
    if (animaModel(model)) {
        const next = animaModel(generationSettings.model)
            ? comfyStateFor(model, $state.snapshot(generationSettings))
            : savedComfyState(model);
        Object.assign(generationSettings, { model, ...next });
        return;
    }
    Object.assign(generationSettings, { model, ...NO_LORA, ...savedNovelAiSettings(model) });
}

export function switchLora(lora: string) {
    if (lora === generationSettings.lora || !animaModel(generationSettings.model)) return;
    saveCurrent();
    const next = comfyStateFor(generationSettings.model, $state.snapshot(generationSettings), {
        lora,
        loraStrength: generationSettings.loraStrength,
    });
    Object.assign(generationSettings, next);
}

// back to what the model and LoRA start with, the seed is kept since it's picked per image rather than per model
export function resetModelSettings() {
    const { params, quality, ucPreset } = modelDefaults(generationSettings.model, generationSettings.lora);
    Object.assign(generationSettings, { params: { ...params, seed: generationSettings.params.seed }, quality, ucPreset });
}

// what a model would generate with: the current setup when unchanged, otherwise keeping shared ComfyUI settings
// and swapping only the turbo vs normal step count
export function setupFor(model: string, lora?: string, current?: GenerationSetup): GenerationSetup {
    const active = current ?? $state.snapshot(generationSettings);
    const { effort, mode } = active;
    if (model === active.model && (lora === undefined || lora === active.lora)) {
        const { params, quality, ucPreset, lora: currentLora, loraStrength } = active;
        return { model, effort, mode, params, quality, ucPreset, lora: currentLora, loraStrength };
    }
    if (animaModel(model)) {
        if (animaModel(active.model)) {
            savedModelSettings.comfySteps[comfyStepBucket(active.model, active.lora)] = active.params.steps;
            const nextLora = lora !== undefined ? { lora, loraStrength: active.loraStrength } : undefined;
            return { model, effort, mode, ...comfyStateFor(model, active, nextLora) };
        }
        const base = savedComfyState(model);
        const nextLora = lora !== undefined ? { lora, loraStrength: base.loraStrength } : undefined;
        return { model, effort, mode, ...comfyStateFor(model, base, nextLora) };
    }
    return { model, effort, mode, ...savedNovelAiSettings(model), ...NO_LORA };
}

// puts a whole setup into the sidebar, like the one a prompt generator preview ran with
export function useSetup(setup: GenerationSetup, size: { width: number; height: number }, seed: number | null) {
    switchModel(setup.model);
    switchLora(setup.lora);
    const { effort, mode, loraStrength, quality, ucPreset, params } = setup;
    Object.assign(generationSettings, { effort, mode, loraStrength, quality, ucPreset, size: { ...size }, params: { ...params, seed } });
}

export const prompt = await persisted('prompt.json', { text: '' });
