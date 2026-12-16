import 'comfy_models.dart';

class NovelAiModelInfo {
  final String id;
  final String label;
  final String? mediumId;

  const NovelAiModelInfo({required this.id, required this.label, this.mediumId});
}

class SamplerOption {
  final String value;
  final String label;

  const SamplerOption({required this.value, required this.label});
}

class GenerationModeInfo {
  final String id;
  final String label;
  final String prefix;

  const GenerationModeInfo({required this.id, required this.label, required this.prefix});
}

class TagPreset {
  final String id;
  final String label;
  final String tags;

  const TagPreset({required this.id, required this.label, required this.tags});
}

class CustomPresetsConfig {
  final List<String> novelAiQuality;
  final List<String> novelAiUc;
  final List<String> comfyQuality;
  final List<String> comfyUc;

  const CustomPresetsConfig({
    this.novelAiQuality = const [],
    this.novelAiUc = const [],
    this.comfyQuality = const [],
    this.comfyUc = const [],
  });

  factory CustomPresetsConfig.fromJson(Map<String, dynamic>? json) {
    final nai = json?['novelai'] as Map<String, dynamic>?;
    final comfy = json?['comfyui'] as Map<String, dynamic>?;
    return CustomPresetsConfig(
      novelAiQuality: (nai?['quality'] as List<dynamic>?)?.cast<String>() ?? const [],
      novelAiUc: (nai?['uc'] as List<dynamic>?)?.cast<String>() ?? const [],
      comfyQuality: (comfy?['quality'] as List<dynamic>?)?.cast<String>() ?? const [],
      comfyUc: (comfy?['uc'] as List<dynamic>?)?.cast<String>() ?? const [],
    );
  }

  Map<String, dynamic> toJson() => {
        'novelai': {'quality': novelAiQuality, 'uc': novelAiUc},
        'comfyui': {'quality': comfyQuality, 'uc': comfyUc},
      };

  CustomPresetsConfig copyWith({
    List<String>? novelAiQuality,
    List<String>? novelAiUc,
    List<String>? comfyQuality,
    List<String>? comfyUc,
  }) =>
      CustomPresetsConfig(
        novelAiQuality: novelAiQuality ?? this.novelAiQuality,
        novelAiUc: novelAiUc ?? this.novelAiUc,
        comfyQuality: comfyQuality ?? this.comfyQuality,
        comfyUc: comfyUc ?? this.comfyUc,
      );
}

const String novelAiQualityTags = 'very aesthetic, amazing quality, no text';

const List<NovelAiModelInfo> novelAiModels = [
  NovelAiModelInfo(
    id: 'nai-diffusion-5-full',
    label: 'V5 Full',
    mediumId: 'nai-diffusion-5-full-medium',
  ),
  NovelAiModelInfo(id: 'nai-diffusion-5-curated', label: 'V5 Curated'),
  NovelAiModelInfo(id: 'nai-diffusion-4-5-full', label: 'V4.5 Full'),
  NovelAiModelInfo(id: 'nai-diffusion-4-5-curated', label: 'V4.5 Curated'),
];

const List<SamplerOption> novelAiSamplers = [
  SamplerOption(value: 'k_euler', label: 'Euler'),
  SamplerOption(value: 'k_euler_ancestral', label: 'Euler Ancestral'),
  SamplerOption(value: 'k_dpmpp_2s_ancestral', label: 'DPM++ 2S Ancestral'),
  SamplerOption(value: 'k_dpmpp_2m_sde', label: 'DPM++ 2M SDE'),
  SamplerOption(value: 'k_dpmpp_2m', label: 'DPM++ 2M'),
  SamplerOption(value: 'k_dpmpp_sde', label: 'DPM++ SDE'),
];

const Map<String, GenerationModeInfo> generationModes = {
  'anime': GenerationModeInfo(id: 'anime', label: 'Anime', prefix: ''),
  'furry': GenerationModeInfo(id: 'furry', label: 'Furry', prefix: 'fur dataset'),
};

const Map<String, dynamic> novelAiMediumParams = {
  'steps': 14,
  'sampler': 'k_euler_ancestral',
  'cfg_rescale': 0.0,
};

String resolveNovelAiModel(String id, String effort) {
  for (final model in novelAiModels) {
    if (model.id == id) {
      return effort == 'medium' && model.mediumId != null ? model.mediumId! : id;
    }
  }
  return id;
}

String novelAiLabel(String id) {
  for (final model in novelAiModels) {
    if (model.id == id) return model.label;
    if (model.mediumId == id) return '${model.label} Medium';
  }
  return id;
}

const String _heavyV45V5 =
    'lowres, artistic error, film grain, scan artifacts, worst quality, bad quality, jpeg artifacts, very displeasing, chromatic aberration, dithering, halftone, screentone, multiple views, logo, too many watermarks, negative space, blank page';
const String _furryFocus =
    '{worst quality}, distracting watermark, unfinished, bad quality, {widescreen}, upscale, {sequence}, {{grandfathered content}}, blurred foreground, chromatic aberration, sketch, everyone, [sketch background], simple, [flat colors], ych (character), outline, multiple scenes, [[horror (theme)]], comic';
const String _humanFocus = '$_heavyV45V5, @_@, mismatched pupils, glowing eyes, bad anatomy';

const List<TagPreset> _v5Uc = [
  TagPreset(id: 'heavy', label: 'Heavy', tags: _heavyV45V5),
  TagPreset(
    id: 'light',
    label: 'Light',
    tags: 'lowres, bad hands, bad anatomy, artistic error, sepia, white haze, worst quality, very displeasing, jpeg artifacts, 0::ai-generated::',
  ),
  TagPreset(id: 'furryFocus', label: 'Furry Focus', tags: _furryFocus),
  TagPreset(id: 'humanFocus', label: 'Human Focus', tags: _humanFocus),
  TagPreset(id: 'none', label: 'None', tags: ''),
];

const List<TagPreset> _v45FullUc = [
  TagPreset(id: 'heavy', label: 'Heavy', tags: _heavyV45V5),
  TagPreset(
    id: 'light',
    label: 'Light',
    tags: 'lowres, artistic error, scan artifacts, worst quality, bad quality, jpeg artifacts, multiple views, very displeasing, too many watermarks, negative space, blank page',
  ),
  TagPreset(id: 'furryFocus', label: 'Furry Focus', tags: _furryFocus),
  TagPreset(id: 'humanFocus', label: 'Human Focus', tags: _humanFocus),
  TagPreset(id: 'none', label: 'None', tags: ''),
];

const List<TagPreset> _v45CuratedUc = [
  TagPreset(
    id: 'heavy',
    label: 'Heavy',
    tags: 'blurry, lowres, upscaled, artistic error, film grain, scan artifacts, worst quality, bad quality, jpeg artifacts, very displeasing, chromatic aberration, halftone, multiple views, logo, too many watermarks, negative space, blank page',
  ),
  TagPreset(
    id: 'light',
    label: 'Light',
    tags: 'blurry, lowres, upscaled, artistic error, scan artifacts, jpeg artifacts, logo, too many watermarks, negative space, blank page',
  ),
  TagPreset(
    id: 'humanFocus',
    label: 'Human Focus',
    tags: 'blurry, lowres, upscaled, artistic error, film grain, scan artifacts, bad anatomy, bad hands, worst quality, bad quality, jpeg artifacts, very displeasing, chromatic aberration, halftone, multiple views, logo, too many watermarks, @_@, mismatched pupils, glowing eyes, negative space, blank page',
  ),
  TagPreset(id: 'none', label: 'None', tags: ''),
];

const Map<String, List<TagPreset>> novelAiUcPresets = {
  'nai-diffusion-5-full': _v5Uc,
  'nai-diffusion-5-curated': _v5Uc,
  'nai-diffusion-4-5-full': _v45FullUc,
  'nai-diffusion-4-5-curated': _v45CuratedUc,
};

String qualityTagsForModel(String model) => comfyModel(model)?.quality ?? novelAiQualityTags;

List<TagPreset> qualityPresetsForModel(String model, CustomPresetsConfig custom) {
  final tags = qualityTagsForModel(model);
  final userList = comfyModel(model) != null ? custom.comfyQuality : custom.novelAiQuality;
  return [
    if (tags.isNotEmpty) TagPreset(id: 'standard', label: 'Standard', tags: tags),
    const TagPreset(id: 'none', label: 'None', tags: ''),
    for (final item in userList) TagPreset(id: 'custom:$item', label: item, tags: item),
  ];
}

List<TagPreset> ucPresetsForModel(String model, CustomPresetsConfig custom) {
  final comfy = comfyModel(model);
  final builtIn = comfy != null
      ? [
          TagPreset(id: 'recommended', label: 'Recommended', tags: comfy.negative),
          const TagPreset(id: 'none', label: 'None', tags: ''),
        ]
      : (novelAiUcPresets[model] ?? const <TagPreset>[]);
  final userList = comfy != null ? custom.comfyUc : custom.novelAiUc;
  return [
    ...builtIn,
    for (final item in userList) TagPreset(id: 'custom:$item', label: item, tags: item),
  ];
}

TagPreset? findPreset(List<TagPreset> presets, String id) {
  for (final preset in presets) {
    if (preset.id == id) return preset;
  }
  return presets.isNotEmpty ? presets.first : null;
}

const List<({String value, String label})> relatedTagSorts = [
  (value: 'balance', label: 'Typical (balance)'),
  (value: 'focus', label: 'Focused (focus)'),
  (value: 'novelty', label: 'Exploratory (novelty)'),
  (value: 'common', label: 'Common'),
  (value: 'coverage', label: 'Coverage'),
  (value: 'overlap', label: 'Overlap'),
  (value: 'affinity', label: 'Affinity'),
  (value: 'conflict', label: 'Conflict'),
  (value: 'utility', label: 'Utility'),
];
