import { animaModel } from '$lib/comfy';
import { settings } from '$lib/state/settings.svelte';

const NOVELAI_QUALITY_TAGS = 'very aesthetic, amazing quality, no text';

// Anima's model card recommends score tags, except for Aesthetic which was tuned without them
export function qualityTags(model: string) {
    const anima = animaModel(model);
    if (!anima) return NOVELAI_QUALITY_TAGS;
    return anima.scoreTags ? 'masterpiece, best quality, score_7' : 'masterpiece, best quality';
}

export type UcPreset = { id: string; label: string; tags: string };

const HEAVY_V45_V5 =
    'lowres, artistic error, film grain, scan artifacts, worst quality, bad quality, jpeg artifacts, very displeasing, chromatic aberration, dithering, halftone, screentone, multiple views, logo, too many watermarks, negative space, blank page';

const FURRY_FOCUS =
    '{worst quality}, distracting watermark, unfinished, bad quality, {widescreen}, upscale, {sequence}, {{grandfathered content}}, blurred foreground, chromatic aberration, sketch, everyone, [sketch background], simple, [flat colors], ych (character), outline, multiple scenes, [[horror (theme)]], comic';

const HUMAN_FOCUS = `${HEAVY_V45_V5}, @_@, mismatched pupils, glowing eyes, bad anatomy`;

const V5: UcPreset[] = [
    { id: 'heavy', label: 'Heavy', tags: HEAVY_V45_V5 },
    {
        id: 'light',
        label: 'Light',
        tags: 'lowres, bad hands, bad anatomy, artistic error, sepia, white haze, worst quality, very displeasing, jpeg artifacts, 0::ai-generated::',
    },
    { id: 'furryFocus', label: 'Furry Focus', tags: FURRY_FOCUS },
    { id: 'humanFocus', label: 'Human Focus', tags: HUMAN_FOCUS },
    { id: 'none', label: 'None', tags: '' },
];

const V45_FULL: UcPreset[] = [
    { id: 'heavy', label: 'Heavy', tags: HEAVY_V45_V5 },
    {
        id: 'light',
        label: 'Light',
        tags: 'lowres, artistic error, scan artifacts, worst quality, bad quality, jpeg artifacts, multiple views, very displeasing, too many watermarks, negative space, blank page',
    },
    { id: 'furryFocus', label: 'Furry Focus', tags: FURRY_FOCUS },
    { id: 'humanFocus', label: 'Human Focus', tags: HUMAN_FOCUS },
    { id: 'none', label: 'None', tags: '' },
];

const V45_CURATED: UcPreset[] = [
    {
        id: 'heavy',
        label: 'Heavy',
        tags: 'blurry, lowres, upscaled, artistic error, film grain, scan artifacts, worst quality, bad quality, jpeg artifacts, very displeasing, chromatic aberration, halftone, multiple views, logo, too many watermarks, negative space, blank page',
    },
    {
        id: 'light',
        label: 'Light',
        tags: 'blurry, lowres, upscaled, artistic error, scan artifacts, jpeg artifacts, logo, too many watermarks, negative space, blank page',
    },
    {
        id: 'humanFocus',
        label: 'Human Focus',
        tags: 'blurry, lowres, upscaled, artistic error, film grain, scan artifacts, bad anatomy, bad hands, worst quality, bad quality, jpeg artifacts, very displeasing, chromatic aberration, halftone, multiple views, logo, too many watermarks, @_@, mismatched pupils, glowing eyes, negative space, blank page',
    },
    { id: 'none', label: 'None', tags: '' },
];

const ANIMA: UcPreset[] = [
    {
        id: 'recommended',
        label: 'Recommended',
        tags: 'worst quality, low quality, score_1, score_2, score_3, artist name, blurry, jpeg artifacts, chromatic aberration',
    },
    { id: 'none', label: 'None', tags: '' },
];

const ANIMA_AESTHETIC: UcPreset[] = [
    {
        id: 'recommended',
        label: 'Recommended',
        tags: 'worst quality, low quality, artist name, blurry, jpeg artifacts, chromatic aberration',
    },
    { id: 'none', label: 'None', tags: '' },
];

export const UC_PRESETS: Record<string, UcPreset[]> = {
    'nai-diffusion-5-full': V5,
    'nai-diffusion-5-curated': V5,
    'nai-diffusion-4-5-full': V45_FULL,
    'nai-diffusion-4-5-curated': V45_CURATED,
};

// a custom preset's id is its tags, so it stays picked as long as the same text is in the list
const customPresets = (model: string, kind: 'quality' | 'uc'): UcPreset[] =>
    settings.customPresets[animaModel(model) ? 'comfyui' : 'novelai'][kind].map((tags) => ({ id: `custom:${tags}`, label: tags, tags }));

export const qualityPresets = (model: string): UcPreset[] => [
    { id: 'standard', label: 'Standard', tags: qualityTags(model) },
    { id: 'none', label: 'None', tags: '' },
    ...customPresets(model, 'quality'),
];

export const ucPresets = (model: string): UcPreset[] => {
    const anima = animaModel(model);
    const builtIn = anima ? (anima.family === 'anima-aesthetic' ? ANIMA_AESTHETIC : ANIMA) : (UC_PRESETS[model] ?? []);
    return [...builtIn, ...customPresets(model, 'uc')];
};

// a custom preset that was deleted falls back to the model's first one
export const findPreset = (presets: UcPreset[], id: string): UcPreset | undefined => presets.find((preset) => preset.id === id) ?? presets[0];

export type Orientation = 'portrait' | 'landscape' | 'square';

export type Resolution = {
    width: number;
    height: number;
}

export const RESOLUTIONS: Record<string, Partial<Record<Orientation, Resolution>>> = {
    Small: {
        portrait: { width: 512, height: 768 },
        landscape: { width: 768, height: 512 },
        square: { width: 640, height: 640 },
    },
    Normal: {
        portrait: { width: 832, height: 1216 },
        landscape: { width: 1216, height: 832 },
        square: { width: 1024, height: 1024 },
    },
    Large: {
        portrait: { width: 1024, height: 1536 },
        landscape: { width: 1536, height: 1024 },
        square: { width: 1472, height: 1472 },
    },
    Wallpaper: {
        portrait: { width: 1088, height: 1920 },
        landscape: { width: 1920, height: 1088 },
    },
};

export function maxSamples(width: number, height: number) {
    return width * height <= 409600 ? 6 : 4;
}
