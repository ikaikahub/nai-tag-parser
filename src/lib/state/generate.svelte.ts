import { fromOldSyntax } from '$lib/oldPromptSyntax';
import { animaModel } from '$lib/comfy';
import { maxSamples } from '$lib/presets';
import { flushPersisted, persisted } from './persisted.svelte';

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

// a LoRA file picked for an Anima model and how strongly it applies
export type LoraChoice = { file: string; strength: number };

type LoraList = { loras: LoraChoice[] };

// setups saved before several LoRAs could be picked held one lora, '' for none, and its loraStrength
type LegacyLora = { lora?: string; loraStrength?: number };

// a saved setup with its LoRAs as a list, whichever way it was saved
export function withLoraList<T extends object>(saved: T & LegacyLora & Partial<LoraList>): Omit<T, keyof LegacyLora> & LoraList {
    const { lora, loraStrength, ...rest } = saved;
    return { ...rest, loras: lora ? [{ file: lora, strength: loraStrength ?? 1 }] : [...(saved.loras ?? [])] };
}

// everything one generation runs with, the sidebar's settings or the prompt generator's own for its previews
export type GenerationSetup = ModelSettings & LoraList & { model: string; effort: 'high' | 'medium'; mode: 'anime' | 'furry' };

export const isTurboModel = (model: string) => animaModel(model)?.family === 'anima-turbo';
// by its file, or by its name in a <lora:> tag
export const isTurboLora = (file: string) => /turbo/i.test(file);
const hasTurboLora = (loras: readonly LoraChoice[]) => loras.some((lora) => isTurboLora(lora.file));
const isTurbo = (model: string, loras: readonly LoraChoice[]) => isTurboModel(model) || hasTurboLora(loras);
const comfyBucket = (model: string, loras: readonly LoraChoice[]): 'turbo' | 'normal' => (isTurbo(model, loras) ? 'turbo' : 'normal');
// switching onto a Turbo model drops a Turbo LoRA, the other LoRAs stay picked
const resolveComfyLoras = (model: string, loras: readonly LoraChoice[]) =>
    isTurboModel(model) ? loras.filter((lora) => !isTurboLora(lora.file)) : [...loras];

// what a model starts with the first time it's picked, a Turbo LoRA makes any Anima model run like Turbo.
// distilled Turbo already looks polished, quality and UC tags only push it further into the AI look. what any other
// LoRA wants isn't known, so with one they start off too
export function modelDefaults(model: string, loras: readonly LoraChoice[] = []): ModelSettings {
    const anima = animaModel(model);
    if (anima) {
        const turbo = hasTurboLora(loras);
        const presets = loras.length || isTurbo(model, loras) ? 'none' : null;
        return {
            params: {
                steps: turbo ? 8 : anima.steps,
                scale: turbo ? 1 : anima.cfg,
                seed: null,
                // the Turbo LoRA's creator finds er_sde too noisy with it and suggests plain euler
                sampler: turbo ? 'euler' : anima.sampler,
                cfg_rescale: 0,
                scheduler: anima.scheduler,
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
    loras: [] as LoraChoice[],
    // each generation from the Generate page sends the general tags in a new order
    shuffleTags: false,
});

// the one LoRA saved before there could be several becomes the list. the store keeps the emptied old key
const legacySettings = generationSettings as typeof generationSettings & LegacyLora;
if (legacySettings.lora) {
    generationSettings.loras = withLoraList(legacySettings).loras;
    legacySettings.lora = '';
}

// settings saved before a field existed, like the scheduler or EasyCache, get it filled in from the defaults
export const withDefaultParams = (model: string, params: Partial<GenerationParams>): GenerationParams => ({
    ...modelDefaults(model).params,
    ...params,
});

generationSettings.params = withDefaultParams(generationSettings.model, generationSettings.params);

// NovelAI models keep their own settings per model; ComfyUI shares all settings except steps and CFG, which only
// keep two values each (turbo model/LoRA vs normal). normal CFG starts at the model's own. loraStrengths: the last strength each LoRA file had, for when it's
// picked again. loraAliases: the names given to LoRAs in the dropdown, by file name so another server's folders
// don't matter. loraLastUsed and loraFirstSeen: when each LoRA last generated and when it first showed up on a
// server, by file name, for the dropdown's order
const savedModelSettings = await persisted('model-settings.json', {
    // quality is missing from settings saved before it was kept per model
    byModel: {} as Record<string, Omit<ModelSettings, 'quality'> & { quality?: string }>,
    comfy: null as (ModelSettings & LoraList) | null,
    comfySteps: { turbo: 8, normal: 30 },
    comfyScale: { turbo: 1, normal: null as number | null },
    loraStrengths: {} as Record<string, number>,
    loraAliases: {} as Record<string, string>,
    loraLastUsed: {} as Record<string, number>,
    loraFirstSeen: {} as Record<string, number>,
});

if (savedModelSettings.comfy) savedModelSettings.comfy = withLoraList(savedModelSettings.comfy);

export const loraStrengths = savedModelSettings.loraStrengths;
export const loraAliases = savedModelSettings.loraAliases;
export const flushModelSettings = () => flushPersisted(savedModelSettings);
export const loraLastUsed = savedModelSettings.loraLastUsed;
export const loraFirstSeen = savedModelSettings.loraFirstSeen;

function savedPerModelSettings(model: string): ModelSettings {
    const defaults = modelDefaults(model);
    const saved = savedModelSettings.byModel[model];
    if (!saved) return defaults;
    return {
        params: { ...defaults.params, ...saved.params },
        quality: saved.quality ?? defaults.quality,
        ucPreset: saved.ucPreset,
    };
}

function comfyStateFor(model: string, base: ModelSettings & LoraList, nextLoras?: readonly LoraChoice[]): ModelSettings & LoraList {
    const loras = nextLoras ? [...nextLoras] : resolveComfyLoras(model, base.loras);
    const bucket = comfyBucket(model, loras);
    const steps = savedModelSettings.comfySteps[bucket];
    const scale = savedModelSettings.comfyScale[bucket] ?? modelDefaults(model).params.scale;
    return {
        // The caller may pass the entire previous setup, including its model ID.
        quality: base.quality,
        ucPreset: base.ucPreset,
        loras,
        params: { ...base.params, steps, scale },
    };
}

// the steps and CFG of what's being switched away from, for switching back
function saveBucket(model: string, loras: readonly LoraChoice[], params: GenerationParams) {
    const bucket = comfyBucket(model, loras);
    savedModelSettings.comfySteps[bucket] = params.steps;
    savedModelSettings.comfyScale[bucket] = params.scale;
}

function savedComfyState(model: string): ModelSettings & LoraList {
    const base: ModelSettings & LoraList = savedModelSettings.comfy
        ? { ...savedModelSettings.comfy, params: withDefaultParams(model, savedModelSettings.comfy.params) }
        : { ...modelDefaults(model), loras: [] };
    return comfyStateFor(model, base);
}

function saveCurrent() {
    const snapshot = $state.snapshot(generationSettings);
    if (animaModel(snapshot.model)) {
        saveBucket(snapshot.model, snapshot.loras, snapshot.params);
        savedModelSettings.comfy = {
            params: snapshot.params,
            quality: snapshot.quality,
            ucPreset: snapshot.ucPreset,
            loras: snapshot.loras,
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
    // a ComfyUI batch can be bigger than NovelAI allows
    const { width, height } = generationSettings.size;
    generationSettings.samples = Math.min(generationSettings.samples, maxSamples(width, height, !!animaModel(model)));
    if (animaModel(model)) {
        const next = animaModel(generationSettings.model)
            ? comfyStateFor(model, $state.snapshot(generationSettings))
            : savedComfyState(model);
        Object.assign(generationSettings, { model, ...next });
        return;
    }
    Object.assign(generationSettings, { model, loras: [], ...savedPerModelSettings(model) });
}

// picking or dropping a Turbo LoRA swaps the step count, like switching to or from a Turbo model
export function switchLoras(loras: readonly LoraChoice[]) {
    if (!animaModel(generationSettings.model)) return;
    saveCurrent();
    Object.assign(generationSettings, comfyStateFor(generationSettings.model, $state.snapshot(generationSettings), loras));
}

// back to what the model and LoRAs start with, the seed is kept since it's picked per image rather than per model
export function resetModelSettings() {
    const { params, quality, ucPreset } = modelDefaults(generationSettings.model, generationSettings.loras);
    Object.assign(generationSettings, { params: { ...params, seed: generationSettings.params.seed }, quality, ucPreset });
}

export const sameLoras = (first: readonly LoraChoice[], second: readonly LoraChoice[]) =>
    first.length === second.length && first.every((lora, index) => lora.file === second[index].file && lora.strength === second[index].strength);

// what a model would generate with: the current setup when unchanged, otherwise keeping shared ComfyUI settings
// and swapping only the turbo vs normal step count
export function setupFor(model: string, loras?: readonly LoraChoice[], current?: GenerationSetup): GenerationSetup {
    const active = current ?? $state.snapshot(generationSettings);
    const { effort, mode } = active;
    if (model === active.model && (loras === undefined || sameLoras(loras, active.loras))) {
        const { params, quality, ucPreset } = active;
        return { model, effort, mode, params, quality, ucPreset, loras: [...active.loras] };
    }
    if (animaModel(model)) {
        if (animaModel(active.model)) {
            saveBucket(active.model, active.loras, active.params);
            return { model, effort, mode, ...comfyStateFor(model, active, loras) };
        }
        return { model, effort, mode, ...comfyStateFor(model, savedComfyState(model), loras) };
    }
    return { model, effort, mode, ...savedPerModelSettings(model), loras: [] };
}

// puts a whole setup into the sidebar, like the one a prompt generator preview ran with
export function useSetup(setup: GenerationSetup, size: { width: number; height: number }, seed: number | null) {
    switchModel(setup.model);
    switchLoras(setup.loras);
    const { effort, mode, quality, ucPreset, params } = setup;
    Object.assign(generationSettings, { effort, mode, quality, ucPreset, size: { ...size }, params: { ...params, seed } });
}

export const prompt = await persisted('prompt.json', { text: '' });
// a prompt written with /char ... /c is converted once
prompt.text = fromOldSyntax(prompt.text);
