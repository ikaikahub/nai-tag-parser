import 'dart:convert';
import 'dart:typed_data';

import '../../domain/comfy_models.dart';
import '../../domain/overlay_engine.dart';
import '../../domain/presets.dart';
import '../../domain/resolution.dart';

class AppSettings {
  final String? apiKey;
  final bool historyOpen;
  final double sidebarWidth;
  final bool sidebarCollapsed;
  final double overlayListHeight;
  final bool streamGeneration;
  final bool blurStreamed;
  final bool scrollWhenFinished;
  final String relatedTagSort;
  final List<String> comfyAddresses;
  final List<String> promptBlacklist;
  final bool checkForUpdates;
  final bool syncEnabled;
  final bool syncAutoImport;
  final CustomPresetsConfig customPresets;

  const AppSettings({
    this.apiKey,
    this.historyOpen = true,
    this.sidebarWidth = 384,
    this.sidebarCollapsed = false,
    this.overlayListHeight = 192,
    this.streamGeneration = true,
    this.blurStreamed = true,
    this.scrollWhenFinished = true,
    this.relatedTagSort = 'balance',
    this.comfyAddresses = const ['http://127.0.0.1:8188'],
    this.promptBlacklist = const [],
    this.checkForUpdates = true,
    this.syncEnabled = false,
    this.syncAutoImport = false,
    this.customPresets = const CustomPresetsConfig(),
  });

  factory AppSettings.fromJson(Map<String, dynamic> json) {
    List<String> addresses;
    final rawAddresses = json['comfyAddresses'];
    if (rawAddresses is List) {
      addresses = rawAddresses.map((e) => e.toString().trim()).where((s) => s.isNotEmpty).toList();
    } else {
      final legacy = (json['comfyAddress'] as String? ?? 'http://127.0.0.1:8188').trim();
      addresses = legacy.isEmpty ? const [] : [legacy];
    }

    return AppSettings(
      apiKey: json['apiKey'] as String?,
      historyOpen: json['historyOpen'] as bool? ?? true,
      sidebarWidth: (json['sidebarWidth'] as num?)?.toDouble() ?? 384,
      sidebarCollapsed: json['sidebarCollapsed'] as bool? ?? false,
      overlayListHeight: (json['overlayListHeight'] as num?)?.toDouble() ?? 192,
      streamGeneration: json['streamGeneration'] as bool? ?? true,
      blurStreamed: json['blurStreamed'] as bool? ?? true,
      scrollWhenFinished: json['scrollWhenFinished'] as bool? ?? true,
      relatedTagSort: json['relatedTagSort'] as String? ?? 'balance',
      comfyAddresses: addresses,
      promptBlacklist: (json['promptBlacklist'] as List<dynamic>?)?.cast<String>() ?? const [],
      checkForUpdates: json['checkForUpdates'] as bool? ?? true,
      syncEnabled: json['syncEnabled'] as bool? ?? false,
      syncAutoImport: json['syncAutoImport'] as bool? ?? false,
      customPresets: CustomPresetsConfig.fromJson(json['customPresets'] as Map<String, dynamic>?),
    );
  }

  Map<String, dynamic> toJson() => {
        'apiKey': apiKey,
        'historyOpen': historyOpen,
        'sidebarWidth': sidebarWidth,
        'sidebarCollapsed': sidebarCollapsed,
        'overlayListHeight': overlayListHeight,
        'streamGeneration': streamGeneration,
        'blurStreamed': blurStreamed,
        'scrollWhenFinished': scrollWhenFinished,
        'relatedTagSort': relatedTagSort,
        'comfyAddresses': comfyAddresses,
        'promptBlacklist': promptBlacklist,
        'checkForUpdates': checkForUpdates,
        'syncEnabled': syncEnabled,
        'syncAutoImport': syncAutoImport,
        'customPresets': customPresets.toJson(),
      };

  AppSettings copyWith({
    String? Function()? apiKey,
    bool? historyOpen,
    double? sidebarWidth,
    bool? sidebarCollapsed,
    double? overlayListHeight,
    bool? streamGeneration,
    bool? blurStreamed,
    bool? scrollWhenFinished,
    String? relatedTagSort,
    List<String>? comfyAddresses,
    List<String>? promptBlacklist,
    bool? checkForUpdates,
    bool? syncEnabled,
    bool? syncAutoImport,
    CustomPresetsConfig? customPresets,
  }) =>
      AppSettings(
        apiKey: apiKey != null ? apiKey() : this.apiKey,
        historyOpen: historyOpen ?? this.historyOpen,
        sidebarWidth: sidebarWidth ?? this.sidebarWidth,
        sidebarCollapsed: sidebarCollapsed ?? this.sidebarCollapsed,
        overlayListHeight: overlayListHeight ?? this.overlayListHeight,
        streamGeneration: streamGeneration ?? this.streamGeneration,
        blurStreamed: blurStreamed ?? this.blurStreamed,
        scrollWhenFinished: scrollWhenFinished ?? this.scrollWhenFinished,
        relatedTagSort: relatedTagSort ?? this.relatedTagSort,
        comfyAddresses: comfyAddresses ?? this.comfyAddresses,
        promptBlacklist: promptBlacklist ?? this.promptBlacklist,
        checkForUpdates: checkForUpdates ?? this.checkForUpdates,
        syncEnabled: syncEnabled ?? this.syncEnabled,
        syncAutoImport: syncAutoImport ?? this.syncAutoImport,
        customPresets: customPresets ?? this.customPresets,
      );
}

class GenerationParams {
  final int steps;
  final double scale;
  final int? seed;
  final String sampler;
  final double cfgRescale;
  final String scheduler;
  final EasyCacheSettings easyCache;

  const GenerationParams({
    required this.steps,
    required this.scale,
    this.seed,
    required this.sampler,
    this.cfgRescale = 0,
    this.scheduler = 'simple',
    this.easyCache = const EasyCacheSettings(),
  });

  factory GenerationParams.defaultsFor(String model, {List<LoraChoice> loras = const []}) {
    final anima = comfyModel(model);
    if (anima != null) {
      final turbo = loras.any((l) => isTurboLora(l.file));
      return GenerationParams(
        steps: turbo ? 8 : anima.steps,
        scale: turbo ? 1.0 : anima.cfg,
        seed: null,
        sampler: turbo ? 'euler' : anima.sampler,
        cfgRescale: 0,
        scheduler: anima.scheduler,
        easyCache: const EasyCacheSettings(),
      );
    }
    return const GenerationParams(
      steps: 23,
      scale: 7.0,
      seed: null,
      sampler: 'k_euler_ancestral',
      cfgRescale: 0,
      scheduler: 'simple',
      easyCache: EasyCacheSettings(),
    );
  }

  factory GenerationParams.fromJson(Map<String, dynamic>? json, String model) {
    final defaults = GenerationParams.defaultsFor(model);
    if (json == null) return defaults;
    return GenerationParams(
      steps: (json['steps'] as num?)?.toInt() ?? defaults.steps,
      scale: (json['scale'] as num?)?.toDouble() ?? defaults.scale,
      seed: (json['seed'] as num?)?.toInt(),
      sampler: json['sampler'] as String? ?? defaults.sampler,
      cfgRescale: (json['cfg_rescale'] as num?)?.toDouble() ?? defaults.cfgRescale,
      scheduler: json['scheduler'] as String? ?? defaults.scheduler,
      easyCache: EasyCacheSettings.fromJson(json['easyCache'] as Map<String, dynamic>?),
    );
  }

  Map<String, dynamic> toJson() => {
        'steps': steps,
        'scale': scale,
        'seed': seed,
        'sampler': sampler,
        'cfg_rescale': cfgRescale,
        'scheduler': scheduler,
        'easyCache': easyCache.toJson(),
      };

  GenerationParams copyWith({
    int? steps,
    double? scale,
    int? Function()? seed,
    String? sampler,
    double? cfgRescale,
    String? scheduler,
    EasyCacheSettings? easyCache,
  }) =>
      GenerationParams(
        steps: steps ?? this.steps,
        scale: scale ?? this.scale,
        seed: seed != null ? seed() : this.seed,
        sampler: sampler ?? this.sampler,
        cfgRescale: cfgRescale ?? this.cfgRescale,
        scheduler: scheduler ?? this.scheduler,
        easyCache: easyCache ?? this.easyCache,
      );
}

class ModelPresetPair {
  final GenerationParams params;
  final String quality;
  final String ucPreset;

  const ModelPresetPair({required this.params, required this.quality, required this.ucPreset});

  factory ModelPresetPair.defaultsFor(String model, {List<LoraChoice> loras = const []}) {
    final anima = comfyModel(model);
    if (anima != null) {
      final hasSpecial = loras.isNotEmpty || isTurboModel(model);
      return ModelPresetPair(
        params: GenerationParams.defaultsFor(model, loras: loras),
        quality: hasSpecial ? 'none' : 'standard',
        ucPreset: hasSpecial ? 'none' : 'recommended',
      );
    }
    return ModelPresetPair(
      params: GenerationParams.defaultsFor(model),
      quality: 'standard',
      ucPreset: 'heavy',
    );
  }
}

class GenerationSetup {
  final String model;
  final String effort; // 'high' | 'medium'
  final String mode; // 'anime' | 'furry'
  final String quality;
  final String ucPreset;
  final GenerationParams params;
  final List<LoraChoice> loras;

  const GenerationSetup({
    required this.model,
    this.effort = 'high',
    this.mode = 'anime',
    required this.quality,
    required this.ucPreset,
    required this.params,
    this.loras = const [],
  });

  GenerationSetup copyWith({
    String? model,
    String? effort,
    String? mode,
    String? quality,
    String? ucPreset,
    GenerationParams? params,
    List<LoraChoice>? loras,
  }) =>
      GenerationSetup(
        model: model ?? this.model,
        effort: effort ?? this.effort,
        mode: mode ?? this.mode,
        quality: quality ?? this.quality,
        ucPreset: ucPreset ?? this.ucPreset,
        params: params ?? this.params,
        loras: loras ?? this.loras,
      );
}

class GenerationSettingsState {
  final String model;
  final String effort;
  final String mode;
  final String quality;
  final String ucPreset;
  final ImageSize size;
  final int samples;
  final GenerationParams params;
  final List<LoraChoice> loras;
  final bool shuffleTags;

  const GenerationSettingsState({
    this.model = 'nai-diffusion-5-full',
    this.effort = 'high',
    this.mode = 'anime',
    this.quality = 'standard',
    this.ucPreset = 'heavy',
    this.size = const ImageSize(width: 832, height: 1216),
    this.samples = 1,
    required this.params,
    this.loras = const [],
    this.shuffleTags = false,
  });

  factory GenerationSettingsState.initial() => GenerationSettingsState(
        params: GenerationParams.defaultsFor('nai-diffusion-5-full'),
      );

  GenerationSetup toSetup() => GenerationSetup(
        model: model,
        effort: effort,
        mode: mode,
        quality: quality,
        ucPreset: ucPreset,
        params: params,
        loras: loras,
      );

  factory GenerationSettingsState.fromJson(Map<String, dynamic> json) {
    final model = json['model'] as String? ?? 'nai-diffusion-5-full';
    final rawLoras = json['loras'] as List<dynamic>?;
    final legacyLora = json['lora'] as String?;
    final legacyStrength = (json['loraStrength'] as num?)?.toDouble() ?? 1.0;

    final loras = <LoraChoice>[
      if (legacyLora != null && legacyLora.isNotEmpty)
        LoraChoice(file: legacyLora, strength: legacyStrength)
      else if (rawLoras != null)
        ...rawLoras.whereType<Map<String, dynamic>>().map(LoraChoice.fromJson),
    ];

    return GenerationSettingsState(
      model: model,
      effort: json['effort'] as String? ?? 'high',
      mode: json['mode'] as String? ?? 'anime',
      quality: json['quality'] as String? ?? 'standard',
      ucPreset: json['ucPreset'] as String? ?? 'heavy',
      size: json['size'] is Map<String, dynamic>
          ? ImageSize.fromJson(json['size'] as Map<String, dynamic>)
          : const ImageSize(width: 832, height: 1216),
      samples: (json['samples'] as num?)?.toInt() ?? 1,
      params: GenerationParams.fromJson(json['params'] as Map<String, dynamic>?, model),
      loras: loras,
      shuffleTags: json['shuffleTags'] as bool? ?? false,
    );
  }

  Map<String, dynamic> toJson() => {
        'model': model,
        'effort': effort,
        'mode': mode,
        'quality': quality,
        'ucPreset': ucPreset,
        'size': size.toJson(),
        'samples': samples,
        'params': params.toJson(),
        'loras': loras.map((l) => l.toJson()).toList(),
        'shuffleTags': shuffleTags,
      };

  GenerationSettingsState copyWith({
    String? model,
    String? effort,
    String? mode,
    String? quality,
    String? ucPreset,
    ImageSize? size,
    int? samples,
    GenerationParams? params,
    List<LoraChoice>? loras,
    bool? shuffleTags,
  }) =>
      GenerationSettingsState(
        model: model ?? this.model,
        effort: effort ?? this.effort,
        mode: mode ?? this.mode,
        quality: quality ?? this.quality,
        ucPreset: ucPreset ?? this.ucPreset,
        size: size ?? this.size,
        samples: samples ?? this.samples,
        params: params ?? this.params,
        loras: loras ?? this.loras,
        shuffleTags: shuffleTags ?? this.shuffleTags,
      );
}

class ModelSettingsStore {
  final Map<String, ({GenerationParams params, String quality, String ucPreset})> byModel;
  final ({GenerationParams params, String quality, String ucPreset, List<LoraChoice> loras})? comfy;
  final Map<String, int> comfySteps;
  final Map<String, double?> comfyScale;
  final Map<String, double> loraStrengths;
  final Map<String, String> loraAliases;
  final Map<String, int> loraLastUsed;
  final Map<String, int> loraFirstSeen;

  const ModelSettingsStore({
    this.byModel = const {},
    this.comfy,
    this.comfySteps = const {'turbo': 8, 'normal': 30},
    this.comfyScale = const {'turbo': 1.0, 'normal': null},
    this.loraStrengths = const {},
    this.loraAliases = const {},
    this.loraLastUsed = const {},
    this.loraFirstSeen = const {},
  });

  factory ModelSettingsStore.fromJson(Map<String, dynamic> json) {
    final rawByModel = json['byModel'] as Map<String, dynamic>? ?? const {};
    final byModel = <String, ({GenerationParams params, String quality, String ucPreset})>{};
    for (final entry in rawByModel.entries) {
      if (entry.value is! Map<String, dynamic>) continue;
      final map = entry.value as Map<String, dynamic>;
      final defaults = ModelPresetPair.defaultsFor(entry.key);
      byModel[entry.key] = (
        params: GenerationParams.fromJson(map['params'] as Map<String, dynamic>?, entry.key),
        quality: map['quality'] as String? ?? defaults.quality,
        ucPreset: map['ucPreset'] as String? ?? defaults.ucPreset,
      );
    }

    ({GenerationParams params, String quality, String ucPreset, List<LoraChoice> loras})? comfy;
    final rawComfy = json['comfy'];
    if (rawComfy is Map<String, dynamic>) {
      final rawLoras = rawComfy['loras'] as List<dynamic>?;
      final legacyLora = rawComfy['lora'] as String?;
      final legacyStrength = (rawComfy['loraStrength'] as num?)?.toDouble() ?? 1.0;
      comfy = (
        params: GenerationParams.fromJson(rawComfy['params'] as Map<String, dynamic>?, 'anima-base'),
        quality: rawComfy['quality'] as String? ?? 'standard',
        ucPreset: rawComfy['ucPreset'] as String? ?? 'recommended',
        loras: legacyLora != null && legacyLora.isNotEmpty
            ? [LoraChoice(file: legacyLora, strength: legacyStrength)]
            : (rawLoras?.whereType<Map<String, dynamic>>().map(LoraChoice.fromJson).toList() ?? const []),
      );
    }

    final rawSteps = json['comfySteps'] as Map<String, dynamic>? ?? const {};
    final rawScale = json['comfyScale'] as Map<String, dynamic>? ?? const {};

    Map<String, double> toDoubleMap(dynamic v) =>
        v is Map ? v.map((k, val) => MapEntry(k.toString(), (val as num).toDouble())) : const {};
    Map<String, String> toStringMap(dynamic v) =>
        v is Map ? v.map((k, val) => MapEntry(k.toString(), val.toString())) : const {};
    Map<String, int> toIntMap(dynamic v) =>
        v is Map ? v.map((k, val) => MapEntry(k.toString(), (val as num).toInt())) : const {};

    return ModelSettingsStore(
      byModel: byModel,
      comfy: comfy,
      comfySteps: {
        'turbo': (rawSteps['turbo'] as num?)?.toInt() ?? 8,
        'normal': (rawSteps['normal'] as num?)?.toInt() ?? 30,
      },
      comfyScale: {
        'turbo': (rawScale['turbo'] as num?)?.toDouble() ?? 1.0,
        'normal': (rawScale['normal'] as num?)?.toDouble(),
      },
      loraStrengths: Map<String, double>.from(toDoubleMap(json['loraStrengths'])),
      loraAliases: Map<String, String>.from(toStringMap(json['loraAliases'])),
      loraLastUsed: Map<String, int>.from(toIntMap(json['loraLastUsed'])),
      loraFirstSeen: Map<String, int>.from(toIntMap(json['loraFirstSeen'])),
    );
  }

  Map<String, dynamic> toJson() => {
        'byModel': {
          for (final entry in byModel.entries)
            entry.key: {
              'params': entry.value.params.toJson(),
              'quality': entry.value.quality,
              'ucPreset': entry.value.ucPreset,
            },
        },
        'comfy': comfy == null
            ? null
            : {
                'params': comfy!.params.toJson(),
                'quality': comfy!.quality,
                'ucPreset': comfy!.ucPreset,
                'loras': comfy!.loras.map((l) => l.toJson()).toList(),
              },
        'comfySteps': comfySteps,
        'comfyScale': comfyScale,
        'loraStrengths': loraStrengths,
        'loraAliases': loraAliases,
        'loraLastUsed': loraLastUsed,
        'loraFirstSeen': loraFirstSeen,
      };
}

class OverlayStoreState {
  final List<OverlayItem> overlays;
  final List<String> removedIds;

  const OverlayStoreState({this.overlays = const [], this.removedIds = const []});

  factory OverlayStoreState.fromJson(Map<String, dynamic> json) {
    final rawOverlays = json['overlays'] as List<dynamic>? ?? const [];
    return OverlayStoreState(
      overlays: rawOverlays.whereType<Map<String, dynamic>>().map(OverlayItem.fromJson).toList(),
      removedIds: (json['removedIds'] as List<dynamic>?)?.cast<String>() ?? const [],
    );
  }

  Map<String, dynamic> toJson() => {
        'overlays': overlays.map((o) => o.toJson()).toList(),
        'removedIds': removedIds,
      };
}

class GenerationImageItem {
  final int id;
  final String relativePath;
  final int seed;
  final bool favourite;

  const GenerationImageItem({
    required this.id,
    required this.relativePath,
    required this.seed,
    required this.favourite,
  });

  GenerationImageItem copyWith({bool? favourite}) => GenerationImageItem(
        id: id,
        relativePath: relativePath,
        seed: seed,
        favourite: favourite ?? this.favourite,
      );
}

class HistoryEntryItem {
  final int id;
  final int width;
  final int height;
  final String promptText;
  final List<GenerationImageItem> images;

  const HistoryEntryItem({
    required this.id,
    required this.width,
    required this.height,
    required this.promptText,
    required this.images,
  });
}

class GalleryImageItem {
  final int id;
  final int generationId;
  final String relativePath;
  final int seed;
  final bool favourite;
  final int width;
  final int height;
  final String promptText;
  final int entryId;
  final String createdAt;
  final String parametersJson;
  final int promptCount;
  final int tagCount;

  const GalleryImageItem({
    required this.id,
    required this.generationId,
    required this.relativePath,
    required this.seed,
    required this.favourite,
    required this.width,
    required this.height,
    required this.promptText,
    required this.entryId,
    required this.createdAt,
    required this.parametersJson,
    required this.promptCount,
    required this.tagCount,
  });

  Map<String, dynamic> parsedParameters() => jsonDecode(parametersJson) as Map<String, dynamic>;

  GalleryImageItem copyWith({bool? favourite}) => GalleryImageItem(
        id: id,
        generationId: generationId,
        relativePath: relativePath,
        seed: seed,
        favourite: favourite ?? this.favourite,
        width: width,
        height: height,
        promptText: promptText,
        entryId: entryId,
        createdAt: createdAt,
        parametersJson: parametersJson,
        promptCount: promptCount,
        tagCount: tagCount,
      );
}

enum GallerySort { date, settings, tags, size, prompts }

extension GallerySortLabel on GallerySort {
  String get label {
    switch (this) {
      case GallerySort.date:
        return 'Date';
      case GallerySort.settings:
        return 'Settings';
      case GallerySort.tags:
        return 'Tags';
      case GallerySort.size:
        return 'Size';
      case GallerySort.prompts:
        return 'Images';
    }
  }
}

class ImageFilter {
  final bool favourites;
  final List<String> include;
  final List<String> exclude;
  final ImageSize? size;

  const ImageFilter({
    this.favourites = false,
    this.include = const [],
    this.exclude = const [],
    this.size,
  });
}

class GenerationDetails {
  final Map<String, dynamic> record;
  final String promptText;
  final ImageSize size;
  final String createdAt;
  final double? seconds;

  const GenerationDetails({
    required this.record,
    required this.promptText,
    required this.size,
    required this.createdAt,
    this.seconds,
  });
}

class StorageBucketUsage {
  final int files;
  final int bytes;

  const StorageBucketUsage({required this.files, required this.bytes});
}

class StorageUsageInfo {
  final StorageBucketUsage database;
  final StorageBucketUsage stores;
  final StorageBucketUsage images;

  const StorageUsageInfo({
    required this.database,
    required this.stores,
    required this.images,
  });

  int get totalBytes => database.bytes + stores.bytes + images.bytes;
}

class SavedImageInput {
  final String extension;
  final Uint8List bytes;
  final int seed;

  const SavedImageInput({required this.extension, required this.bytes, required this.seed});
}

class PersistedBootstrap {
  final AppSettings settings;
  final OverlayStoreState overlayStore;
  final GenerationSettingsState generationSettings;
  final ModelSettingsStore modelSettings;
  final String promptText;
  final Map<String, List<double>> generationTimes;
  final String? syncDeviceId;

  const PersistedBootstrap({
    required this.settings,
    required this.overlayStore,
    required this.generationSettings,
    required this.modelSettings,
    required this.promptText,
    required this.generationTimes,
    this.syncDeviceId,
  });
}
