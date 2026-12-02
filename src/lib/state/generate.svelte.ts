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
// enough steps, so it's off by default and kept per model like the rest
export type EasyCacheSettings = { enabled: boolean; reuseThreshold: number; startPercent: number; endPercent: number };

const EASY_CACHE_DEFAULTS: EasyCacheSettings = { enabled: false, reuseThreshold: 0.2, startPercent: 0.15, endPercent: 0.95 };

// quality and ucPreset are preset ids, see qualityPresets and ucPresets
type ModelSettings = { params: GenerationParams; quality: string; ucPreset: string };

// the LoRA file picked for an Anima model, '' for none
type LoraChoice = { lora: string; loraStrength: number };

const NO_LORA: LoraChoice = { lora: '', loraStrength: 1 };

// everything one generation runs with, the sidebar's settings or the prompt generator's own for its previews
export type GenerationSetup = ModelSettings & LoraChoice & { model: string; effort: 'high' | 'medium'; mode: 'anime' | 'furry' };

const isTurbo = (model: string, lora: string) => animaModel(model)?.family === 'anima-turbo' || /turbo/i.test(lora);

// what a model starts with the first time it's picked, a Turbo LoRA makes any Anima model run like Turbo.
// distilled Turbo already looks polished, quality and UC tags only push it further into the AI look. what any other
// LoRA wants isn't known, so with one they start off too
export function modelDefaults(model: string, lora = ''): ModelSettings {
    const anima = animaModel(model);
    if (anima) {
        const turbo = /turbo/i.test(lora);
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

// settings are kept per model and LoRA together, so the Turbo LoRA on Aesthetic remembers its own steps and CFG.
// each model also remembers which LoRA it had
const savedModelSettings = await persisted('model-settings.json', {
    // quality is missing from settings saved before it was kept per model
    byModel: {} as Record<string, Omit<ModelSettings, 'quality'> & { quality?: string }>,
    loraByModel: {} as Record<string, LoraChoice>,
});

const settingsKey = (model: string, lora: string) => (lora ? `${model}|${lora}` : model);

// settings saved before quality was per model take the model's default quality, and for Turbo its default UC too
function savedSettings(model: string, lora: string): ModelSettings {
    const defaults = modelDefaults(model, lora);
    const saved = savedModelSettings.byModel[settingsKey(model, lora)];
    if (!saved) return defaults;
    const fromBefore = saved.quality === undefined;
    return {
        params: { ...defaults.params, ...saved.params },
        quality: saved.quality ?? defaults.quality,
        ucPreset: fromBefore && isTurbo(model, lora) ? defaults.ucPreset : saved.ucPreset,
    };
}

function saveCurrent() {
    savedModelSettings.byModel[settingsKey(generationSettings.model, generationSettings.lora)] = {
        params: $state.snapshot(generationSettings.params),
        quality: generationSettings.quality,
        ucPreset: generationSettings.ucPreset,
    };
    savedModelSettings.loraByModel[generationSettings.model] = { lora: generationSettings.lora, loraStrength: generationSettings.loraStrength };
}

function load(model: string, lora: LoraChoice) {
    Object.assign(generationSettings, { model, ...lora, ...savedSettings(model, lora.lora) });
}

export function switchModel(model: string) {
    if (model === generationSettings.model) return;
    saveCurrent();
    // NovelAI models have no LoRAs
    load(model, animaModel(model) ? (savedModelSettings.loraByModel[model] ?? NO_LORA) : NO_LORA);
}

export function switchLora(lora: string) {
    if (lora === generationSettings.lora) return;
    saveCurrent();
    load(generationSettings.model, { lora, loraStrength: generationSettings.loraStrength });
}

// back to what the model and LoRA start with, the seed is kept since it's picked per image rather than per model
export function resetModelSettings() {
    const { params, quality, ucPreset } = modelDefaults(generationSettings.model, generationSettings.lora);
    Object.assign(generationSettings, { params: { ...params, seed: generationSettings.params.seed }, quality, ucPreset });
}

// what a model would generate with: the sidebar's settings for its own model, otherwise what the model last had.
// passing a LoRA picks that LoRA's saved settings instead of the LoRA the model last had
export function setupFor(model: string, lora?: string): GenerationSetup {
    const { effort, mode } = generationSettings;
    if (model === generationSettings.model && (lora === undefined || lora === generationSettings.lora)) {
        const { params, quality, ucPreset, lora: current, loraStrength } = $state.snapshot(generationSettings);
        return { model, effort, mode, params, quality, ucPreset, lora: current, loraStrength };
    }
    const lastLora = savedModelSettings.loraByModel[model] ?? NO_LORA;
    // NovelAI models have no LoRAs
    const choice = !animaModel(model) ? NO_LORA : lora === undefined ? lastLora : { lora, loraStrength: lastLora.loraStrength };
    return { model, effort, mode, ...savedSettings(model, choice.lora), ...choice };
}

// puts a whole setup into the sidebar, like the one a prompt generator preview ran with
export function useSetup(setup: GenerationSetup, size: { width: number; height: number }, seed: number | null) {
    switchModel(setup.model);
    switchLora(setup.lora);
    const { effort, mode, loraStrength, quality, ucPreset, params } = setup;
    Object.assign(generationSettings, { effort, mode, loraStrength, quality, ucPreset, size: { ...size }, params: { ...params, seed } });
}

export const prompt = await persisted('prompt.json', { text: '' });
