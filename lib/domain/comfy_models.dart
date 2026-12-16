import 'overlay_engine.dart';
import 'resolution.dart';

class ModelGuide {
  final List<String> tips;
  final List<String> settings;
  final String link;

  const ModelGuide({required this.tips, required this.settings, required this.link});
}

enum AnimaFamily { turbo, aesthetic, base }

extension AnimaFamilyId on AnimaFamily {
  String get id {
    switch (this) {
      case AnimaFamily.turbo:
        return 'anima-turbo';
      case AnimaFamily.aesthetic:
        return 'anima-aesthetic';
      case AnimaFamily.base:
        return 'anima-base';
    }
  }
}

class AnimaModel {
  final String id;
  final AnimaFamily family;
  final String label;
  final int steps;
  final double cfg;
  final String sampler;
  final String scheduler;
  final String quality;
  final String negative;
  final bool asTyped;
  final List<String> promptTags;
  final ModelGuide? guide;

  const AnimaModel({
    required this.id,
    required this.family,
    required this.label,
    required this.steps,
    required this.cfg,
    this.sampler = 'er_sde',
    this.scheduler = 'simple',
    required this.quality,
    required this.negative,
    this.asTyped = false,
    this.promptTags = const [],
    this.guide,
  });
}

const String _scoredQuality = 'masterpiece, best quality, score_7';
const String _scoredNegative =
    'worst quality, low quality, score_1, score_2, score_3, artist name, blurry, jpeg artifacts, chromatic aberration';

const List<AnimaModel> animaFamilies = [
  AnimaModel(
    id: 'anima-turbo',
    family: AnimaFamily.turbo,
    label: 'Anima Turbo',
    steps: 8,
    cfg: 1.0,
    quality: _scoredQuality,
    negative: _scoredNegative,
  ),
  AnimaModel(
    id: 'anima-aesthetic',
    family: AnimaFamily.aesthetic,
    label: 'Anima Aesthetic',
    steps: 30,
    cfg: 4.0,
    quality: 'masterpiece, best quality',
    negative: 'worst quality, low quality, artist name, blurry, jpeg artifacts, chromatic aberration',
  ),
  AnimaModel(
    id: 'anima-base',
    family: AnimaFamily.base,
    label: 'Anima Base',
    steps: 30,
    cfg: 4.0,
    quality: _scoredQuality,
    negative: _scoredNegative,
  ),
];

const AnimaModel _ultraRealTemplate = AnimaModel(
  id: 'ultrareal',
  family: AnimaFamily.base,
  label: 'UltraReal',
  steps: 30,
  cfg: 4.0,
  quality: '',
  negative: 'score_1, score_2, score_3, score_4',
  asTyped: true,
  promptTags: [
    '@smartphone_photo',
    '@compact_digital_photo',
    '@film_photo',
    '@vhs_screencap',
    '@dslr_photo',
    '@available_light',
    '@direct_flash',
    '@candid_photo',
    '@posed_photo',
    '@mirror_reflection',
    '@underexposed',
    '@overexposed',
    '@sfw',
    '@nsfw',
    '@1995',
    '@2000',
    '@2005',
    '@2010',
    '@2020',
    '@2025',
    'score_6',
    'score_7',
    'score_8',
    'score_9',
  ],
  guide: ModelGuide(
    tips: [
      'Write camera and look tags, then a plain English description, then an era tag and a score. Avoid tag soup',
      'Camera: @smartphone_photo, @compact_digital_photo, @film_photo, @vhs_screencap, @dslr_photo',
      'Look: @available_light, @direct_flash, @candid_photo, @posed_photo, @mirror_reflection, @underexposed, @overexposed',
      'Always add @sfw or @nsfw',
      'Era: @1995, @2000, @2005, @2010, @2020, @2025',
      'score_8 or score_9 for clean detail. score_6 or score_7 with a phone or compact camera for a lo-fi look',
      "Pouting doesn't work well yet",
      'The prompt is sent as typed, nothing is reordered',
    ],
    settings: [
      "The card gives no sampling settings, these are Anima Base's: 30 steps, CFG 4, er_sde with simple",
      'Negative: score_1 to score_4',
    ],
    link: 'https://huggingface.co/Danrisi/UltraReal_FineTune_Anima_base1_v3',
  ),
);

const AnimaModel _realCosplayTemplate = AnimaModel(
  id: 'realcosplay',
  family: AnimaFamily.base,
  label: 'RealCosplay',
  steps: 30,
  cfg: 4.5,
  quality: 'masterpiece, best quality, newest, high resolution',
  negative: 'worst quality, low quality, lowres, signature, text, logo',
  guide: ModelGuide(
    tips: [
      'Danbooru tags and artists like Anima',
      'For more realism add photo (medium), weighted 0.5 to 3, like 1.5::photo (medium)::',
      'Use solo focus instead of solo, which pushes it toward 2D',
      "Don't repeat tags like shirt, red shirt",
    ],
    settings: [
      'CFG 3 to 5, 4.5 for realistic',
      'Sampler: er_sde, euler SDE, heun or dpmpp_2m_sde',
      'Scheduler: beta or simple',
      'Quality: masterpiece, best quality, newest, high resolution',
      'Negative: worst quality, low quality, lowres, signature, text, logo',
    ],
    link: 'https://huggingface.co/Sennke/RealCosplayAnima_All-IN-ONE_FullFinetuned',
  ),
);

final RegExp _modelFilePattern = RegExp(r'\.(safetensors|ckpt|pt|bin|gguf)$', caseSensitive: false);
final RegExp _officialFilePattern = RegExp(r'^(anima-(?:turbo|aesthetic|base))-v([\d.]+)\.safetensors$');
final RegExp _loraExtPattern = RegExp(r'\.(safetensors|ckpt|pt|bin)$', caseSensitive: false);

String fileBaseName(String file) => file.split(RegExp(r'[\\/]')).last;
String loraName(String file) => file.replaceFirst(_loraExtPattern, '');
String _normalizePath(String file) => file.replaceAll('\\', '/').toLowerCase();

AnimaModel? comfyModel(String id) {
  for (final family in animaFamilies) {
    if (family.id == id) return family;
  }
  if (!_modelFilePattern.hasMatch(id)) return null;
  final baseName = fileBaseName(id);
  final family = RegExp(r'turbo', caseSensitive: false).hasMatch(id)
      ? animaFamilies[0]
      : RegExp(r'aesthetic', caseSensitive: false).hasMatch(id)
          ? animaFamilies[1]
          : animaFamilies[2];

  AnimaModel? finetune;
  if (RegExp(r'ultrareal', caseSensitive: false).hasMatch(baseName)) finetune = _ultraRealTemplate;
  if (RegExp(r'realcosplay', caseSensitive: false).hasMatch(baseName)) finetune = _realCosplayTemplate;

  return AnimaModel(
    id: id,
    family: finetune?.family ?? family.family,
    label: loraName(baseName),
    steps: finetune?.steps ?? family.steps,
    cfg: finetune?.cfg ?? family.cfg,
    sampler: finetune?.sampler ?? family.sampler,
    scheduler: finetune?.scheduler ?? family.scheduler,
    quality: finetune?.quality ?? family.quality,
    negative: finetune?.negative ?? family.negative,
    asTyped: finetune?.asTyped ?? false,
    promptTags: finetune?.promptTags ?? const [],
    guide: finetune?.guide,
  );
}

int _compareNumericVersion(String a, String b) {
  final pa = a.split('.').map((p) => int.tryParse(p) ?? 0).toList();
  final pb = b.split('.').map((p) => int.tryParse(p) ?? 0).toList();
  final len = pa.length > pb.length ? pa.length : pb.length;
  for (var i = 0; i < len; i++) {
    final va = i < pa.length ? pa[i] : 0;
    final vb = i < pb.length ? pb[i] : 0;
    if (va != vb) return va.compareTo(vb);
  }
  return a.compareTo(b);
}

String? _newestOfficial(String family, List<String> installed) {
  final matches = installed.where((file) => _officialFilePattern.firstMatch(fileBaseName(file))?.group(1) == family).toList();
  if (matches.isEmpty) return null;
  matches.sort((a, b) {
    final va = _officialFilePattern.firstMatch(fileBaseName(a))!.group(2)!;
    final vb = _officialFilePattern.firstMatch(fileBaseName(b))!.group(2)!;
    return _compareNumericVersion(va, vb);
  });
  return matches.last;
}

String? modelFile(String id, List<String> installed) {
  if (animaFamilies.any((f) => f.id == id)) return _newestOfficial(id, installed);
  if (installed.contains(id)) return id;
  final normId = _normalizePath(id);
  for (final file in installed) {
    if (_normalizePath(file) == normId) return file;
  }
  final officialFamily = _officialFilePattern.firstMatch(fileBaseName(id))?.group(1);
  if (officialFamily != null) return _newestOfficial(officialFamily, installed);
  final baseLower = fileBaseName(id).toLowerCase();
  for (final file in installed) {
    if (fileBaseName(file).toLowerCase() == baseLower) return file;
  }
  return null;
}

String? matchLora(String lora, List<String> installed) {
  if (lora.isEmpty) return '';
  if (installed.contains(lora)) return lora;
  final norm = _normalizePath(lora);
  for (final file in installed) {
    if (_normalizePath(file) == norm) return file;
  }
  final baseLower = fileBaseName(lora).toLowerCase();
  for (final file in installed) {
    if (fileBaseName(file).toLowerCase() == baseLower) return file;
  }
  final stem = loraName(fileBaseName(lora)).toLowerCase();
  for (final file in installed) {
    if (loraName(fileBaseName(file)).toLowerCase() == stem) return file;
  }
  return null;
}

String modelIdOfFile(String file, List<String> installed) {
  final family = _officialFilePattern.firstMatch(fileBaseName(file))?.group(1);
  if (family != null && (!installed.contains(file) || _newestOfficial(family, installed) == file)) {
    return family;
  }
  return file;
}

List<({String value, String label})> animaChoices(List<String> installed) {
  final files = installed.where((file) => RegExp(r'anima', caseSensitive: false).hasMatch(file)).toList();
  if (files.isEmpty) {
    return animaFamilies.map((f) => (value: f.id, label: f.label)).toList();
  }
  return files.map((file) {
    final id = modelIdOfFile(file, installed);
    AnimaModel? family;
    for (final each in animaFamilies) {
      if (each.id == id) {
        family = each;
        break;
      }
    }
    final version = _officialFilePattern.firstMatch(fileBaseName(file))?.group(2);
    final label = family != null && version != null ? '${family.label} v$version' : loraName(file);
    return (value: id, label: label);
  }).toList();
}

class ChoiceGuide {
  final Map<String, String> labels;
  final Set<String> addsNoise;
  final Map<String, double> time;
  final Set<String> hidden;

  const ChoiceGuide({
    this.labels = const {},
    this.addsNoise = const {},
    this.time = const {},
    this.hidden = const {},
  });
}

const ChoiceGuide animaSamplerGuide = ChoiceGuide(
  labels: {
    'euler': 'default',
    'uni_pc': 'shadows+',
    'uni_pc_bh2': 'shadows+',
    'res_multistep': 'shadows+',
    'dpm_2': 'shadows+',
    'gradient_estimation': 'ai+',
    'euler_cfg_pp': 'ai+',
    'heun': 'ai+',
    'heunpp2': 'ai+',
    'exp_heun_2_x0': 'ai+',
    'dpmpp_2m': 'ai+',
    'lms': 'bad at 10 steps',
    'ipndm_v': 'bad at 10 steps',
    'euler_ancestral': 'varied',
    'er_sde': 'varied',
    'euler_ancestral_cfg_pp': 'varied',
    'exp_heun_2_x0_sde': 'varied+',
    'seeds_2': 'varied+',
    'seeds_3': 'varied+ ai+',
    'sa_solver': 'colors+',
    'sa_solver_pece': 'colors+',
    'dpmpp_2m_sde': 'varied++',
    'dpmpp_2m_sde_gpu': 'varied++',
    'dpmpp_2m_sde_heun': 'varied++',
    'dpmpp_2m_sde_heun_gpu': 'varied++',
    'dpmpp_3m_sde': 'varied++',
    'dpmpp_3m_sde_gpu': 'varied++ ai+',
    'dpmpp_sde': 'ai++',
    'dpmpp_sde_gpu': 'varied+',
    'dpm_2_ancestral': 'ai++',
    'dpmpp_2s_ancestral': 'ai++',
    'lcm': 'looks the best on turbo lora',
  },
  addsNoise: {
    'euler_ancestral',
    'euler_ancestral_cfg_pp',
    'er_sde',
    'exp_heun_2_x0_sde',
    'seeds_2',
    'seeds_3',
    'sa_solver',
    'sa_solver_pece',
    'dpmpp_sde',
    'dpmpp_sde_gpu',
    'dpmpp_2m_sde',
    'dpmpp_2m_sde_gpu',
    'dpmpp_2m_sde_heun',
    'dpmpp_2m_sde_heun_gpu',
    'dpmpp_3m_sde',
    'dpmpp_3m_sde_gpu',
    'dpm_2_ancestral',
    'dpmpp_2s_ancestral',
    'lcm',
  },
  time: {
    'sa_solver': 1.1,
    'dpmpp_2m_sde': 1.2,
    'dpmpp_2m_sde_heun': 1.2,
    'dpmpp_3m_sde': 1.3,
    'heun': 1.8,
    'exp_heun_2_x0': 1.8,
    'exp_heun_2_x0_sde': 1.8,
    'dpm_2': 1.8,
    'dpm_2_ancestral': 1.8,
    'dpmpp_2s_ancestral': 1.8,
    'dpmpp_sde_gpu': 1.8,
    'seeds_2': 1.8,
    'sa_solver_pece': 1.8,
    'euler_cfg_pp': 1.9,
    'euler_ancestral_cfg_pp': 1.9,
    'dpmpp_sde': 2.2,
    'heunpp2': 2.4,
    'seeds_3': 2.5,
  },
  hidden: {
    'ddpm',
    'res_multistep_ancestral',
    'dpmpp_2m_cfg_pp',
    'res_multistep_cfg_pp',
    'res_multistep_ancestral_cfg_pp',
    'gradient_estimation_cfg_pp',
    'dpmpp_2s_ancestral_cfg_pp',
    'dpm_fast',
    'dpm_adaptive',
  },
);

const ChoiceGuide animaSchedulerGuide = ChoiceGuide(
  labels: {
    'simple': 'default',
    'sgm_uniform': 'looks identical',
    'beta': 'looks identical',
    'normal': 'looks identical',
    'linear_quadratic': 'slight variation',
    'kl_optimal': 'slight variation',
    'ddim_uniform': 'very different',
    'karras': 'blurry at 10 steps',
    'exponential': 'blurry at 10 steps',
  },
);

class EasyCacheSettings {
  final bool enabled;
  final double reuseThreshold;
  final double startPercent;
  final double endPercent;

  const EasyCacheSettings({
    this.enabled = false,
    this.reuseThreshold = 0.2,
    this.startPercent = 0.15,
    this.endPercent = 0.95,
  });

  factory EasyCacheSettings.fromJson(Map<String, dynamic>? json) => EasyCacheSettings(
        enabled: json?['enabled'] as bool? ?? false,
        reuseThreshold: (json?['reuseThreshold'] as num?)?.toDouble() ?? 0.2,
        startPercent: (json?['startPercent'] as num?)?.toDouble() ?? 0.15,
        endPercent: (json?['endPercent'] as num?)?.toDouble() ?? 0.95,
      );

  Map<String, dynamic> toJson() => {
        'enabled': enabled,
        'reuseThreshold': reuseThreshold,
        'startPercent': startPercent,
        'endPercent': endPercent,
      };

  EasyCacheSettings copyWith({
    bool? enabled,
    double? reuseThreshold,
    double? startPercent,
    double? endPercent,
  }) =>
      EasyCacheSettings(
        enabled: enabled ?? this.enabled,
        reuseThreshold: reuseThreshold ?? this.reuseThreshold,
        startPercent: startPercent ?? this.startPercent,
        endPercent: endPercent ?? this.endPercent,
      );
}

Map<String, dynamic> baseAnimaWorkflow() => {
      '1': {
        'class_type': 'PreviewImage',
        'inputs': {
          'images': ['8', 0],
        },
      },
      '8': {
        'class_type': 'VAEDecode',
        'inputs': {
          'samples': ['19', 0],
          'vae': ['15', 0],
        },
      },
      '11': {
        'class_type': 'CLIPTextEncode',
        'inputs': {
          'text': '',
          'clip': ['45', 0],
        },
      },
      '12': {
        'class_type': 'CLIPTextEncode',
        'inputs': {
          'text': '',
          'clip': ['45', 0],
        },
      },
      '15': {
        'class_type': 'VAELoader',
        'inputs': {'vae_name': 'qwen_image_vae.safetensors'},
      },
      '19': {
        'class_type': 'KSampler',
        'inputs': {
          'seed': 0,
          'steps': 30,
          'cfg': 4,
          'sampler_name': 'er_sde',
          'scheduler': 'simple',
          'denoise': 1,
          'model': ['44', 0],
          'positive': ['11', 0],
          'negative': ['12', 0],
          'latent_image': ['28', 0],
        },
      },
      '28': {
        'class_type': 'EmptyLatentImage',
        'inputs': {'width': 1024, 'height': 1024, 'batch_size': 1},
      },
      '44': {
        'class_type': 'UNETLoader',
        'inputs': {'unet_name': '', 'weight_dtype': 'default'},
      },
      '45': {
        'class_type': 'CLIPLoader',
        'inputs': {
          'clip_name': 'qwen_3_06b_base.safetensors',
          'type': 'stable_diffusion',
          'device': 'default',
        },
      },
    };

Map<String, dynamic> buildAnimaWorkflow({
  required String modelFileName,
  required int seed,
  required int steps,
  required double cfg,
  required String sampler,
  required String scheduler,
  required ImageSize size,
  required int batchSize,
  required String positive,
  required String negative,
  required List<LoraChoice> loras,
  required EasyCacheSettings easyCache,
}) {
  final workflow = baseAnimaWorkflow();
  final loaderInputs = (workflow['44'] as Map<String, dynamic>)['inputs'] as Map<String, dynamic>;
  loaderInputs['unet_name'] = modelFileName;

  final samplerInputs = (workflow['19'] as Map<String, dynamic>)['inputs'] as Map<String, dynamic>;
  samplerInputs['seed'] = seed;
  samplerInputs['steps'] = steps;
  samplerInputs['cfg'] = cfg;
  samplerInputs['sampler_name'] = sampler;
  samplerInputs['scheduler'] = scheduler;

  final latentInputs = (workflow['28'] as Map<String, dynamic>)['inputs'] as Map<String, dynamic>;
  latentInputs['width'] = size.width;
  latentInputs['height'] = size.height;
  latentInputs['batch_size'] = batchSize;

  ((workflow['11'] as Map<String, dynamic>)['inputs'] as Map<String, dynamic>)['text'] = positive;
  ((workflow['12'] as Map<String, dynamic>)['inputs'] as Map<String, dynamic>)['text'] = negative;

  dynamic modelRef = samplerInputs['model'];
  for (var i = 0; i < loras.length; i++) {
    final id = 'lora$i';
    workflow[id] = {
      'class_type': 'LoraLoaderModelOnly',
      'inputs': {
        'lora_name': loras[i].file,
        'strength_model': loras[i].strength,
        'model': modelRef,
      },
    };
    modelRef = [id, 0];
  }

  if (easyCache.enabled) {
    workflow['easyCache'] = {
      'class_type': 'EasyCache',
      'inputs': {
        'model': modelRef,
        'reuse_threshold': easyCache.reuseThreshold,
        'start_percent': easyCache.startPercent,
        'end_percent': easyCache.endPercent,
        'verbose': false,
      },
    };
    modelRef = ['easyCache', 0];
  }

  samplerInputs['model'] = modelRef;
  return workflow;
}

List<LoraChoice> workflowLoras(Map<String, dynamic> workflow) {
  final loras = <LoraChoice>[];
  for (final entry in workflow.values) {
    if (entry is Map<String, dynamic> && entry['class_type'] == 'LoraLoaderModelOnly') {
      final inputs = entry['inputs'] as Map<String, dynamic>? ?? const {};
      final file = inputs['lora_name'] as String? ?? '';
      if (file.isNotEmpty) {
        loras.add(LoraChoice(
          file: file,
          strength: (inputs['strength_model'] as num?)?.toDouble() ?? 1.0,
        ));
      }
    }
  }
  return loras;
}

String? workflowModelFile(Map<String, dynamic> workflow) {
  for (final node in workflow.values) {
    if (node is! Map<String, dynamic>) continue;
    final inputs = node['inputs'] as Map<String, dynamic>?;
    if (inputs == null) continue;
    if (inputs['unet_name'] is String && (inputs['unet_name'] as String).isNotEmpty) {
      return inputs['unet_name'] as String;
    }
    if (inputs['ckpt_name'] is String && (inputs['ckpt_name'] as String).isNotEmpty) {
      return inputs['ckpt_name'] as String;
    }
  }
  return null;
}

bool isTurboModel(String model) => comfyModel(model)?.family == AnimaFamily.turbo;
bool isTurboLora(String file) => RegExp(r'turbo', caseSensitive: false).hasMatch(file);

String serverLabel(String address) {
  final uri = Uri.tryParse(address.trim());
  if (uri != null && uri.host.isNotEmpty) {
    return uri.hasPort ? '${uri.host}:${uri.port}' : uri.host;
  }
  return address.trim();
}

String normalizeServerAddress(String raw) {
  final trimmed = raw.trim().replaceFirst(RegExp(r'/+$'), '');
  if (trimmed.isEmpty) return '';
  return RegExp(r'^[a-z]+://', caseSensitive: false).hasMatch(trimmed) ? trimmed : 'http://$trimmed';
}

List<({String value, String label, String? hint, bool addsNoise})> comfyDropdownChoices(
  List<String> serverOptions,
  String current,
  ChoiceGuide guide,
) {
  final list = <String>[
    ...serverOptions.where((opt) => !guide.hidden.contains(opt)),
  ];
  if (current.isNotEmpty && !list.contains(current)) list.insert(0, current);

  int bucket(String opt) {
    final label = guide.labels[opt] ?? '';
    final isBad = label.startsWith('bad') || label.startsWith('blurry');
    final isAi = label.contains('ai+');
    if (isBad) return 4;
    if (guide.addsNoise.contains(opt)) return isAi ? 1 : 0;
    return isAi ? 3 : 2;
  }

  list.sort((a, b) {
    final ba = bucket(a);
    final bb = bucket(b);
    if (ba != bb) return ba.compareTo(bb);
    final ta = guide.time[a] ?? 1.0;
    final tb = guide.time[b] ?? 1.0;
    if (ta != tb) return ta.compareTo(tb);
    return a.compareTo(b);
  });

  return list.map((opt) {
    final note = guide.labels[opt];
    final speed = guide.time[opt];
    final hintParts = [
      if (note != null && note.isNotEmpty) note,
      if (speed != null) '${speed}x',
    ];
    return (
      value: opt,
      label: opt,
      hint: hintParts.isEmpty ? null : hintParts.join(' · '),
      addsNoise: guide.addsNoise.contains(opt),
    );
  }).toList();
}
