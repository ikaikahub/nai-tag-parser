import 'dart:async';
import 'dart:math';
import 'dart:typed_data';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uuid/uuid.dart';

import '../../data/api/comfy_client.dart';
import '../../data/api/danbooru_client.dart';
import '../../data/api/novelai_client.dart';
import '../../data/models/app_models.dart';
import '../../data/storage/app_repository.dart';
import '../../data/sync/lan_sync_service.dart';
import '../../data/updater/update_service.dart';
import '../../domain/comfy_models.dart';
import '../../domain/overlay_engine.dart';
import '../../domain/presets.dart';
import '../../domain/prompt_markers.dart';
import '../../domain/prompt_parser.dart';
import '../../domain/resolution.dart';
import '../../domain/tags.dart';

const _uuid = Uuid();

final repositoryProvider = Provider<AppRepository>((ref) => throw UnimplementedError());
final bootstrapProvider = Provider<PersistedBootstrap>((ref) => throw UnimplementedError());

final novelAiClientProvider = Provider<NovelAiClient>((ref) => NovelAiClient());
final comfyClientProvider = Provider<ComfyClient>((ref) => ComfyClient());
final danbooruClientProvider = Provider<DanbooruClient>(
  (ref) => DanbooruClient(ref.watch(repositoryProvider)),
);
final lanSyncServiceProvider = Provider<LanSyncService>((ref) => createLanSyncService());
final updateServiceProvider = Provider<UpdateService>((ref) => createUpdateService());

final activeTabIndexProvider = NotifierProvider<ActiveTabNotifier, int>(ActiveTabNotifier.new);

class ActiveTabNotifier extends Notifier<int> {
  @override
  int build() => 0;

  void setTab(int index) => state = index;
}

// --- Settings ---

final settingsProvider = NotifierProvider<SettingsNotifier, AppSettings>(SettingsNotifier.new);

class SettingsNotifier extends Notifier<AppSettings> {
  @override
  AppSettings build() => ref.watch(bootstrapProvider).settings;

  void update(AppSettings Function(AppSettings current) transform) {
    final next = transform(state);
    state = next;
    ref.read(repositoryProvider).saveSettings(next);
  }
}

// --- Overlays ---

final overlaysProvider = NotifierProvider<OverlaysNotifier, OverlayStoreState>(OverlaysNotifier.new);

class OverlaysNotifier extends Notifier<OverlayStoreState> {
  @override
  OverlayStoreState build() => ref.watch(bootstrapProvider).overlayStore;

  void _save(OverlayStoreState next) {
    state = next;
    ref.read(repositoryProvider).saveOverlays(next);
  }

  OverlayItem addOverlay({
    required String name,
    required String rawTags,
    required OverlayType type,
    LoraChoice? lora,
  }) {
    final kind = overlayKindFromType(type);
    final gender = isCharacterOverlayType(type)
        ? switch (type) {
            OverlayType.female => Gender.female,
            OverlayType.male => Gender.male,
            _ => Gender.other,
          }
        : null;
    final storedText = kind == OverlayKind.character
        ? toStoredOverlayRefs(characterTags(rawTags), state.overlays)
        : toStoredOverlayRefs(rawTags.trim(), state.overlays);

    final item = OverlayItem(
      id: _uuid.v4(),
      name: uniqueOverlayName(state.overlays, name.trim()),
      text: storedText,
      kind: kind,
      gender: gender,
      lastUsed: DateTime.now().millisecondsSinceEpoch,
      lora: lora,
    );
    _save(OverlayStoreState(overlays: [...state.overlays, item], removedIds: state.removedIds));
    return item;
  }

  OverlayItem? editOverlay({
    required String id,
    required String name,
    required String rawTags,
    required OverlayType type,
    LoraChoice? lora,
  }) {
    final idx = state.overlays.indexWhere((o) => o.id == id);
    if (idx == -1) return null;
    final existing = state.overlays[idx];
    final kind = overlayKindFromType(type);
    final gender = isCharacterOverlayType(type)
        ? switch (type) {
            OverlayType.female => Gender.female,
            OverlayType.male => Gender.male,
            _ => Gender.other,
          }
        : null;
    final nextName = uniqueOverlayName(state.overlays, name.trim(), excluding: existing);
    final storedText = kind == OverlayKind.character
        ? toStoredOverlayRefs(characterTags(rawTags), state.overlays)
        : toStoredOverlayRefs(rawTags.trim(), state.overlays);

    var updated = withUpdatedOverlayText(state.overlays, id, storedText);
    final updatedIdx = updated.indexWhere((o) => o.id == id);
    updated[updatedIdx] = updated[updatedIdx].copyWith(
      name: nextName,
      kind: kind,
      gender: () => gender,
      lora: () => lora,
      lastUsed: DateTime.now().millisecondsSinceEpoch,
    );

    if (existing.name != nextName) {
      final promptNotifier = ref.read(promptProvider.notifier);
      final currentPrompt = ref.read(promptProvider);
      promptNotifier.setText(
        renameSpans(currentPrompt, (n) => n == existing.name ? nextName : null),
      );
    }

    _save(OverlayStoreState(overlays: updated, removedIds: state.removedIds));
    return updated[updatedIdx];
  }

  void updateFromPrompt(OverlayItem overlay, String promptText) {
    final next = updateOverlayFromPrompt(promptText, overlay, state.overlays);
    _save(OverlayStoreState(overlays: next, removedIds: state.removedIds));
  }

  void removeOverlay(OverlayItem removed) {
    final nextOverlays = state.overlays
        .where((o) => o.id != removed.id)
        .map(
          (o) => o.copyWith(
            text: renameSpans(o.text, (name) => name == '@${removed.id}' ? removed.name : null),
          ),
        )
        .toList();
    _save(OverlayStoreState(
      overlays: nextOverlays,
      removedIds: [...state.removedIds, removed.id],
    ));
  }

  void touchOverlay(String id) {
    final idx = state.overlays.indexWhere((o) => o.id == id);
    if (idx == -1) return;
    final next = [...state.overlays];
    next[idx] = next[idx].copyWith(lastUsed: DateTime.now().millisecondsSinceEpoch);
    _save(OverlayStoreState(overlays: next, removedIds: state.removedIds));
  }

  void replaceAll(OverlayStoreState next) => _save(next);
}

// --- Prompt ---

final promptProvider = NotifierProvider<PromptNotifier, String>(PromptNotifier.new);

class PromptNotifier extends Notifier<String> {
  @override
  String build() => ref.watch(bootstrapProvider).promptText;

  void setText(String text) {
    if (text == state) return;
    state = text;
    ref.read(repositoryProvider).savePromptText(text);
  }
}

final promptDocProvider = Provider<PromptDocument>((ref) {
  return parsePrompt(ref.watch(promptProvider));
});

final preparedOverlaysProvider = Provider<List<PreparedOverlayItem>>((ref) {
  final text = ref.watch(promptProvider);
  final doc = ref.watch(promptDocProvider);
  final overlays = ref.watch(overlaysProvider).overlays;
  return prepareOverlayItems(text, doc, overlays);
});

final activeOverlaysProvider = Provider<List<OverlayItem>>((ref) {
  return ref.watch(preparedOverlaysProvider).where((p) => p.on).map((p) => p.overlay).toList();
});

final characterCountPrefixProvider = Provider<String>((ref) {
  final text = ref.watch(promptProvider);
  final doc = ref.watch(promptDocProvider);
  final overlays = ref.watch(overlaysProvider).overlays;
  return characterCount(text, overlays, doc.blocks);
});

// --- Generation & Model Settings ---

final generationSettingsProvider =
    NotifierProvider<GenerationSettingsNotifier, GenerationSettingsState>(GenerationSettingsNotifier.new);

class GenerationSettingsNotifier extends Notifier<GenerationSettingsState> {
  late ModelSettingsStore _modelStore;

  @override
  GenerationSettingsState build() {
    final boot = ref.watch(bootstrapProvider);
    _modelStore = boot.modelSettings;
    return boot.generationSettings;
  }

  ModelSettingsStore get modelStore => _modelStore;

  void _persist({bool saveModels = false}) {
    final repo = ref.read(repositoryProvider);
    repo.saveGenerationSettings(state);
    if (saveModels) repo.saveModelSettings(_modelStore);
  }

  String _comfyBucket(String model, List<LoraChoice> loras) {
    final turbo = isTurboModel(model) || loras.any((l) => isTurboLora(l.file));
    return turbo ? 'turbo' : 'normal';
  }

  void _saveCurrentToModelStore() {
    if (comfyModel(state.model) != null) {
      final bucket = _comfyBucket(state.model, state.loras);
      _modelStore = ModelSettingsStore(
        byModel: _modelStore.byModel,
        comfy: (
          params: state.params,
          quality: state.quality,
          ucPreset: state.ucPreset,
          loras: state.loras,
        ),
        comfySteps: {..._modelStore.comfySteps, bucket: state.params.steps},
        comfyScale: {..._modelStore.comfyScale, bucket: state.params.scale},
        loraStrengths: _modelStore.loraStrengths,
        loraAliases: _modelStore.loraAliases,
        loraLastUsed: _modelStore.loraLastUsed,
        loraFirstSeen: _modelStore.loraFirstSeen,
      );
    } else {
      _modelStore = ModelSettingsStore(
        byModel: {
          ..._modelStore.byModel,
          state.model: (params: state.params, quality: state.quality, ucPreset: state.ucPreset),
        },
        comfy: _modelStore.comfy,
        comfySteps: _modelStore.comfySteps,
        comfyScale: _modelStore.comfyScale,
        loraStrengths: _modelStore.loraStrengths,
        loraAliases: _modelStore.loraAliases,
        loraLastUsed: _modelStore.loraLastUsed,
        loraFirstSeen: _modelStore.loraFirstSeen,
      );
    }
  }

  void update(GenerationSettingsState Function(GenerationSettingsState current) transform) {
    state = transform(state);
    _persist();
  }

  void updateParams(GenerationParams Function(GenerationParams current) transform) {
    state = state.copyWith(params: transform(state.params));
    _persist();
  }

  void setSize(ImageSize next) {
    final maxAllowed = maxSamples(next.width, next.height, isComfy: comfyModel(state.model) != null);
    state = state.copyWith(size: next, samples: state.samples.clamp(1, maxAllowed));
    _persist();
  }

  void switchModel(String model) {
    if (model == state.model) return;
    _saveCurrentToModelStore();
    final isComfy = comfyModel(model) != null;
    final wasComfy = comfyModel(state.model) != null;
    final clampedSamples = state.samples.clamp(1, maxSamples(state.size.width, state.size.height, isComfy: isComfy));

    if (isComfy) {
      final base = wasComfy
          ? (
              params: state.params,
              quality: state.quality,
              ucPreset: state.ucPreset,
              loras: state.loras,
            )
          : (_modelStore.comfy ??
              (
                params: GenerationParams.defaultsFor(model),
                quality: ModelPresetPair.defaultsFor(model).quality,
                ucPreset: ModelPresetPair.defaultsFor(model).ucPreset,
                loras: const <LoraChoice>[],
              ));
      final nextLoras = isTurboModel(model)
          ? base.loras.where((l) => !isTurboLora(l.file)).toList()
          : base.loras;
      final bucket = _comfyBucket(model, nextLoras);
      final steps = _modelStore.comfySteps[bucket] ?? GenerationParams.defaultsFor(model).steps;
      final scale = _modelStore.comfyScale[bucket] ?? GenerationParams.defaultsFor(model).scale;
      state = state.copyWith(
        model: model,
        samples: clampedSamples,
        loras: nextLoras,
        quality: base.quality,
        ucPreset: base.ucPreset,
        params: base.params.copyWith(steps: steps, scale: scale),
      );
    } else {
      final saved = _modelStore.byModel[model];
      final defaults = ModelPresetPair.defaultsFor(model);
      state = state.copyWith(
        model: model,
        samples: clampedSamples,
        loras: const [],
        params: saved?.params ?? defaults.params,
        quality: saved?.quality ?? defaults.quality,
        ucPreset: saved?.ucPreset ?? defaults.ucPreset,
      );
    }
    _persist(saveModels: true);
  }

  void setLoras(List<LoraChoice> loras) {
    if (comfyModel(state.model) == null) return;
    _saveCurrentToModelStore();
    final bucket = _comfyBucket(state.model, loras);
    final steps = _modelStore.comfySteps[bucket] ?? state.params.steps;
    final scale = _modelStore.comfyScale[bucket] ?? state.params.scale;
    state = state.copyWith(
      loras: loras,
      params: state.params.copyWith(steps: steps, scale: scale),
    );
    _persist(saveModels: true);
  }

  void addLora(String file) {
    if (state.loras.any((l) => l.file == file)) return;
    final strength = _modelStore.loraStrengths[file] ?? 1.0;
    setLoras([...state.loras, LoraChoice(file: file, strength: strength)]);
  }

  void removeLora(String file) {
    setLoras(state.loras.where((l) => l.file != file).toList());
  }

  void setLoraStrength(String file, double strength) {
    _modelStore = ModelSettingsStore(
      byModel: _modelStore.byModel,
      comfy: _modelStore.comfy,
      comfySteps: _modelStore.comfySteps,
      comfyScale: _modelStore.comfyScale,
      loraStrengths: {..._modelStore.loraStrengths, file: strength},
      loraAliases: _modelStore.loraAliases,
      loraLastUsed: _modelStore.loraLastUsed,
      loraFirstSeen: _modelStore.loraFirstSeen,
    );
    state = state.copyWith(
      loras: state.loras.map((l) => l.file == file ? l.copyWith(strength: strength) : l).toList(),
    );
    _persist(saveModels: true);
  }

  double savedStrengthFor(String file) => _modelStore.loraStrengths[file] ?? 1.0;

  String? loraAliasFor(String file) {
    final alias = _modelStore.loraAliases[fileBaseName(file)];
    return (alias == null || alias.isEmpty) ? null : alias;
  }

  void setLoraAlias(String file, String alias) {
    _modelStore = ModelSettingsStore(
      byModel: _modelStore.byModel,
      comfy: _modelStore.comfy,
      comfySteps: _modelStore.comfySteps,
      comfyScale: _modelStore.comfyScale,
      loraStrengths: _modelStore.loraStrengths,
      loraAliases: {..._modelStore.loraAliases, fileBaseName(file): alias.trim()},
      loraLastUsed: _modelStore.loraLastUsed,
      loraFirstSeen: _modelStore.loraFirstSeen,
    );
    _persist(saveModels: true);
  }

  void recordLorasUsed(List<LoraChoice> loras) {
    final now = DateTime.now().millisecondsSinceEpoch;
    final updated = Map<String, int>.from(_modelStore.loraLastUsed);
    for (final l in loras) {
      updated[fileBaseName(l.file)] = now;
    }
    _modelStore = ModelSettingsStore(
      byModel: _modelStore.byModel,
      comfy: _modelStore.comfy,
      comfySteps: _modelStore.comfySteps,
      comfyScale: _modelStore.comfyScale,
      loraStrengths: _modelStore.loraStrengths,
      loraAliases: _modelStore.loraAliases,
      loraLastUsed: updated,
      loraFirstSeen: _modelStore.loraFirstSeen,
    );
    _persist(saveModels: true);
  }

  void recordLorasSeen(List<String> files) {
    final now = DateTime.now().millisecondsSinceEpoch;
    final updated = Map<String, int>.from(_modelStore.loraFirstSeen);
    var changed = false;
    for (var i = 0; i < files.length; i++) {
      final key = fileBaseName(files[i]);
      if (!updated.containsKey(key)) {
        updated[key] = now + files.length - i;
        changed = true;
      }
    }
    if (!changed) return;
    _modelStore = ModelSettingsStore(
      byModel: _modelStore.byModel,
      comfy: _modelStore.comfy,
      comfySteps: _modelStore.comfySteps,
      comfyScale: _modelStore.comfyScale,
      loraStrengths: _modelStore.loraStrengths,
      loraAliases: _modelStore.loraAliases,
      loraLastUsed: _modelStore.loraLastUsed,
      loraFirstSeen: updated,
    );
    _persist(saveModels: true);
  }

  void resetModelSettings() {
    final defaults = ModelPresetPair.defaultsFor(state.model, loras: state.loras);
    state = state.copyWith(
      params: defaults.params.copyWith(seed: () => state.params.seed),
      quality: defaults.quality,
      ucPreset: defaults.ucPreset,
    );
    _persist();
  }

  void restoreFromRecord(Map<String, dynamic> record, {required bool withSeed, int? imageSeed}) {
    if (record['backend'] == 'comfyui') {
      final workflow = record['workflow'] as Map<String, dynamic>;
      final rawFile = workflowModelFile(workflow);
      final installed = ref.read(comfyOptionsProvider).models;
      final model = rawFile != null ? modelIdOfFile(rawFile, installed) : state.model;
      final samplerNode = workflow.values.whereType<Map<String, dynamic>>().firstWhere(
            (n) => n['class_type'] == 'KSampler',
            orElse: () => const {},
          );
      final latentNode = workflow.values.whereType<Map<String, dynamic>>().firstWhere(
            (n) => n['class_type'] == 'EmptyLatentImage',
            orElse: () => const {},
          );
      final easyNode = workflow.values.whereType<Map<String, dynamic>>().cast<Map<String, dynamic>?>().firstWhere(
            (n) => n?['class_type'] == 'EasyCache',
            orElse: () => null,
          );
      final sInputs = samplerNode['inputs'] as Map<String, dynamic>? ?? const {};
      final lInputs = latentNode['inputs'] as Map<String, dynamic>? ?? const {};

      switchModel(model);
      setLoras(workflowLoras(workflow));
      state = state.copyWith(
        size: ImageSize(
          width: (lInputs['width'] as num?)?.toInt() ?? state.size.width,
          height: (lInputs['height'] as num?)?.toInt() ?? state.size.height,
        ),
        samples: (lInputs['batch_size'] as num?)?.toInt() ?? state.samples,
        params: state.params.copyWith(
          steps: (sInputs['steps'] as num?)?.toInt() ?? state.params.steps,
          scale: (sInputs['cfg'] as num?)?.toDouble() ?? state.params.scale,
          sampler: sInputs['sampler_name'] as String? ?? state.params.sampler,
          scheduler: sInputs['scheduler'] as String? ?? state.params.scheduler,
          seed: () => withSeed ? (imageSeed ?? (sInputs['seed'] as num?)?.toInt()) : state.params.seed,
          easyCache: easyNode != null
              ? EasyCacheSettings(
                  enabled: true,
                  reuseThreshold: ((easyNode['inputs'] as Map<String, dynamic>)['reuse_threshold'] as num).toDouble(),
                  startPercent: ((easyNode['inputs'] as Map<String, dynamic>)['start_percent'] as num).toDouble(),
                  endPercent: ((easyNode['inputs'] as Map<String, dynamic>)['end_percent'] as num).toDouble(),
                )
              : state.params.easyCache.copyWith(enabled: false),
        ),
      );
      _persist();
      return;
    }

    final rawModel = record['model'] as String? ?? '';
    NovelAiModelInfo? found;
    for (final m in novelAiModels) {
      if (m.id == rawModel || m.mediumId == rawModel) {
        found = m;
        break;
      }
    }
    if (found == null) return;
    final medium = rawModel == found.mediumId;
    switchModel(found.id);
    final parameters = record['parameters'] as Map<String, dynamic>? ?? const {};
    state = state.copyWith(
      effort: medium ? 'medium' : 'high',
      size: ImageSize(
        width: (parameters['width'] as num?)?.toInt() ?? state.size.width,
        height: (parameters['height'] as num?)?.toInt() ?? state.size.height,
      ),
      samples: (parameters['n_samples'] as num?)?.toInt() ?? state.samples,
      params: state.params.copyWith(
        scale: (parameters['scale'] as num?)?.toDouble() ?? state.params.scale,
        steps: medium ? state.params.steps : (parameters['steps'] as num?)?.toInt() ?? state.params.steps,
        sampler: medium ? state.params.sampler : parameters['sampler'] as String? ?? state.params.sampler,
        cfgRescale: medium
            ? state.params.cfgRescale
            : (parameters['cfg_rescale'] as num?)?.toDouble() ?? state.params.cfgRescale,
        seed: () => withSeed ? (imageSeed ?? (parameters['seed'] as num?)?.toInt()) : state.params.seed,
      ),
    );
    _persist();
  }
}

final effectiveLorasProvider = Provider<List<LoraChoice>>((ref) {
  final manual = ref.watch(generationSettingsProvider.select((s) => s.loras));
  final activeOverlays = ref.watch(activeOverlaysProvider);
  return resolveEffectiveLoras(manual, activeOverlays);
});

// --- ComfyUI Options & Servers ---

enum ServerStatus { checking, online, offline }

class ComfyOptionsState {
  final List<String> models;
  final List<String> samplers;
  final List<String> schedulers;
  final List<String> loras;
  final String? server;
  final String error;
  final Map<String, ServerStatus> status;

  const ComfyOptionsState({
    this.models = const [],
    this.samplers = const [],
    this.schedulers = const [],
    this.loras = const [],
    this.server,
    this.error = '',
    this.status = const {},
  });

  ComfyOptionsState copyWith({
    List<String>? models,
    List<String>? samplers,
    List<String>? schedulers,
    List<String>? loras,
    String? Function()? server,
    String? error,
    Map<String, ServerStatus>? status,
  }) =>
      ComfyOptionsState(
        models: models ?? this.models,
        samplers: samplers ?? this.samplers,
        schedulers: schedulers ?? this.schedulers,
        loras: loras ?? this.loras,
        server: server != null ? server() : this.server,
        error: error ?? this.error,
        status: status ?? this.status,
      );
}

final comfyOptionsProvider =
    NotifierProvider<ComfyOptionsNotifier, ComfyOptionsState>(ComfyOptionsNotifier.new);

class ComfyOptionsNotifier extends Notifier<ComfyOptionsState> {
  @override
  ComfyOptionsState build() => const ComfyOptionsState();

  Future<String?> refresh({Set<String> exclude = const {}}) async {
    final addresses = ref.read(settingsProvider).comfyAddresses;
    final candidates = addresses.where((a) => a.trim().isNotEmpty && !exclude.contains(a)).toList();
    if (candidates.isEmpty) {
      state = state.copyWith(server: () => null, error: '');
      return null;
    }

    final client = ref.read(comfyClientProvider);
    final nextStatus = Map<String, ServerStatus>.from(state.status);
    for (final addr in candidates) {
      nextStatus[addr] = ServerStatus.checking;
    }
    state = state.copyWith(status: nextStatus);

    String? picked;
    final results = await Future.wait(candidates.map((addr) async {
      final ok = await client.reachable(addr);
      return (addr: addr, ok: ok);
    }));

    final updatedStatus = Map<String, ServerStatus>.from(state.status);
    for (final res in results) {
      updatedStatus[res.addr] = res.ok ? ServerStatus.online : ServerStatus.offline;
      if (res.ok && picked == null) picked = res.addr;
    }
    state = state.copyWith(status: updatedStatus);

    if (picked == null) {
      state = state.copyWith(server: () => null, error: '');
      return null;
    }

    try {
      final options = await client.getOptions(picked);
      state = state.copyWith(
        models: options.models,
        samplers: options.samplers,
        schedulers: options.schedulers,
        loras: options.loras,
        server: () => picked,
        error: '',
      );
      ref.read(generationSettingsProvider.notifier).recordLorasSeen(options.loras);
    } catch (e) {
      state = state.copyWith(server: () => picked, error: e.toString());
    }
    return picked;
  }
}

// --- NovelAI Account ---

final accountProvider = NotifierProvider<AccountNotifier, AccountUsage?>(AccountNotifier.new);

class AccountNotifier extends Notifier<AccountUsage?> {
  @override
  AccountUsage? build() => null;

  Future<void> refresh() async {
    final apiKey = ref.read(settingsProvider).apiKey;
    if (apiKey == null || apiKey.trim().isEmpty) {
      state = null;
      return;
    }
    try {
      state = await ref.read(novelAiClientProvider).getAnlas(apiKey.trim());
    } catch (_) {}
  }
}

// --- Generation Times ---

final generationTimesProvider =
    NotifierProvider<GenerationTimesNotifier, Map<String, List<double>>>(GenerationTimesNotifier.new);

class GenerationTimesNotifier extends Notifier<Map<String, List<double>>> {
  @override
  Map<String, List<double>> build() => ref.watch(bootstrapProvider).generationTimes;

  double _workAmount({
    required int steps,
    required int width,
    required int height,
    required int samples,
    required int passes,
  }) =>
      steps * ((width * height) / 1000000.0) * samples * passes;

  void record({
    required String modelKey,
    required int steps,
    required int width,
    required int height,
    required int samples,
    required int passes,
    required double seconds,
  }) {
    final amount = _workAmount(
      steps: steps,
      width: width,
      height: height,
      samples: samples,
      passes: passes,
    );
    if (amount <= 0) return;
    final recent = [...(state[modelKey] ?? const <double>[]), seconds / amount];
    final trimmed = recent.length > 2 ? recent.sublist(recent.length - 2) : recent;
    state = {...state, modelKey: trimmed};
    ref.read(repositoryProvider).saveGenerationTimes(state);
  }

  double? estimate({
    required String model,
    required String effort,
    required int steps,
    required int width,
    required int height,
    required int samples,
    String? comfyServer,
  }) {
    final isComfy = comfyModel(model) != null;
    final passes = isComfy ? (steps > 0 ? 2 : 1) : 1;
    final key = isComfy
        ? (comfyServer != null ? '${serverLabel(comfyServer)}|$model' : model)
        : resolveNovelAiModel(model, effort);
    final recent = state[key] ?? (isComfy ? state[model] : null);
    if (recent == null || recent.isEmpty) return null;
    final avg = recent.reduce((a, b) => a + b) / recent.length;
    return avg *
        _workAmount(
          steps: steps,
          width: width,
          height: height,
          samples: samples,
          passes: passes,
        );
  }
}

// --- Generation Jobs & Execution ---

class ActiveJobState {
  final int id;
  final bool isComfy;
  final ImageSize size;
  final bool running;
  final String stage;
  final int? step;
  final int totalSteps;
  final double? estimateSeconds;
  final DateTime? startedAt;
  final List<Uint8List?> previews;
  final CancellationToken cancelToken;

  const ActiveJobState({
    required this.id,
    required this.isComfy,
    required this.size,
    required this.running,
    required this.stage,
    this.step,
    required this.totalSteps,
    this.estimateSeconds,
    this.startedAt,
    required this.previews,
    required this.cancelToken,
  });

  ActiveJobState copyWith({
    bool? running,
    String? stage,
    int? Function()? step,
    DateTime? startedAt,
    List<Uint8List?>? previews,
  }) =>
      ActiveJobState(
        id: id,
        isComfy: isComfy,
        size: size,
        running: running ?? this.running,
        stage: stage ?? this.stage,
        step: step != null ? step() : this.step,
        totalSteps: totalSteps,
        estimateSeconds: estimateSeconds,
        startedAt: startedAt ?? this.startedAt,
        previews: previews ?? this.previews,
        cancelToken: cancelToken,
      );
}

final generationJobsProvider =
    NotifierProvider<GenerationJobsNotifier, List<ActiveJobState>>(GenerationJobsNotifier.new);

final generationErrorProvider = NotifierProvider<GenerationErrorNotifier, String?>(GenerationErrorNotifier.new);

class GenerationErrorNotifier extends Notifier<String?> {
  @override
  String? build() => null;
  void setError(String? err) => state = err;
}

class GenerationJobsNotifier extends Notifier<List<ActiveJobState>> {
  int _nextId = 1;
  Future<void> _novelAiQueue = Future.value();

  @override
  List<ActiveJobState> build() => const [];

  void _updateJob(int id, ActiveJobState Function(ActiveJobState j) transform) {
    state = [
      for (final j in state)
        if (j.id == id) transform(j) else j,
    ];
  }

  void _removeJob(int id) {
    state = state.where((j) => j.id != id).toList();
  }

  void cancelLatest() {
    for (var i = state.length - 1; i >= 0; i--) {
      final job = state[i];
      if (job.isComfy || !job.running) {
        job.cancelToken.cancel();
        _removeJob(job.id);
        return;
      }
    }
  }

  Future<({int generationId, List<({int id, String relativePath, int seed})> images})?> generate({
    String? promptOverride,
    ImageSize? sizeOverride,
    int? samplesOverride,
    int? seedOverride,
    Map<String, dynamic>? recordOverride,
    int? groupId,
  }) async {
    ref.read(generationErrorProvider.notifier).setError(null);
    final genSettings = ref.read(generationSettingsProvider);
    final appSettings = ref.read(settingsProvider);
    final overlays = ref.read(overlaysProvider).overlays;
    final effectiveLoras = ref.read(effectiveLorasProvider);
    final size = sizeOverride ?? genSettings.size;
    final samples = samplesOverride ?? genSettings.samples;
    final typedText = expandOverlays(promptOverride ?? ref.read(promptProvider), overlays);
    final isComfy = recordOverride != null
        ? recordOverride['backend'] == 'comfyui'
        : comfyModel(genSettings.model) != null;

    if (!isComfy && (appSettings.apiKey == null || appSettings.apiKey!.trim().isEmpty)) {
      ref.read(generationErrorProvider.notifier).setError('Add your NovelAI API key in Settings');
      return null;
    }

    final jobId = _nextId++;
    final token = CancellationToken();
    final estimate = ref.read(generationTimesProvider.notifier).estimate(
          model: genSettings.model,
          effort: genSettings.effort,
          steps: genSettings.params.steps,
          width: size.width,
          height: size.height,
          samples: samples,
          comfyServer: ref.read(comfyOptionsProvider).server,
        );

    final job = ActiveJobState(
      id: jobId,
      isComfy: isComfy,
      size: size,
      running: false,
      stage: isComfy ? 'Waiting in queue' : 'Queued',
      totalSteps: genSettings.params.steps,
      estimateSeconds: estimate,
      previews: List<Uint8List?>.filled(samples, null),
      cancelToken: token,
    );
    state = [...state, job];

    Future<({int generationId, List<({int id, String relativePath, int seed})> images})?> run() async {
      final repo = ref.read(repositoryProvider);
      final danbooru = ref.read(danbooruClientProvider);
      try {
        var promptText = typedText;
        if (genSettings.shuffleTags && recordOverride == null) {
          final cats = await danbooru.tagCategories(shuffleLookupTags(typedText));
          promptText = shuffleTags(typedText, cats);
        }

        final started = DateTime.now();
        _updateJob(jobId, (j) => j.copyWith(running: true, startedAt: started, stage: 'Generating'));

        late Map<String, dynamic> savedRecord;
        late List<SavedImageInput> savedInputs;

        if (isComfy) {
          final modelInfo = comfyModel(genSettings.model);
          final categories = (recordOverride == null && modelInfo != null && !modelInfo.asTyped)
              ? await danbooru.tagCategories(animaLookupTags(promptText))
              : <String, TagCategory>{};

          final tried = <String>{};
          while (true) {
            final server = await ref.read(comfyOptionsProvider.notifier).refresh(exclude: tried);
            if (server == null) {
              throw const ComfyUnreachableException('No reachable ComfyUI server');
            }
            final opts = ref.read(comfyOptionsProvider);
            final seed = seedOverride ?? genSettings.params.seed ?? Random().nextInt(1 << 31);

            late Map<String, dynamic> workflow;
            late String positive;
            late String negative;

            if (recordOverride != null) {
              workflow = Map<String, dynamic>.from(recordOverride['workflow'] as Map<String, dynamic>);
              positive = recordOverride['prompt'] as String? ?? '';
              negative = recordOverride['negative'] as String? ?? '';
            } else {
              final quality = findPreset(
                    qualityPresetsForModel(genSettings.model, appSettings.customPresets),
                    genSettings.quality,
                  )?.tags ??
                  '';
              final uc = findPreset(
                    ucPresetsForModel(genSettings.model, appSettings.customPresets),
                    genSettings.ucPreset,
                  )?.tags ??
                  '';
              final compiled = (modelInfo?.asTyped ?? false)
                  ? buildTypedPrompt(promptText, quality, uc)
                  : buildAnimaPrompt(promptText, quality, uc, categories: categories);
              positive = compiled.positive;
              negative = compiled.negative;
              final resolvedModel = modelFile(genSettings.model, opts.models) ?? genSettings.model;
              final matchedLoras = effectiveLoras
                  .map((l) {
                    final matched = matchLora(l.file, opts.loras);
                    return matched != null && matched.isNotEmpty ? l.copyWith(file: matched) : null;
                  })
                  .whereType<LoraChoice>()
                  .toList();

              workflow = buildAnimaWorkflow(
                modelFileName: resolvedModel,
                seed: seed,
                steps: genSettings.params.steps,
                cfg: genSettings.params.scale,
                sampler: opts.samplers.contains(genSettings.params.sampler)
                    ? genSettings.params.sampler
                    : (opts.samplers.contains('euler') ? 'euler' : genSettings.params.sampler),
                scheduler: opts.schedulers.contains(genSettings.params.scheduler)
                    ? genSettings.params.scheduler
                    : (opts.schedulers.contains('simple') ? 'simple' : genSettings.params.scheduler),
                size: size,
                batchSize: samples,
                positive: positive,
                negative: negative,
                loras: matchedLoras,
                easyCache: genSettings.params.easyCache,
              );
            }

            try {
              final imgs = await ref.read(comfyClientProvider).generateImages(
                    address: server,
                    workflow: workflow,
                    cancelToken: token,
                    onStage: (stage) => _updateJob(jobId, (j) => j.copyWith(stage: stage)),
                    onProgress: (step, total) =>
                        _updateJob(jobId, (j) => j.copyWith(step: () => step)),
                    onPreview: (bytes, index) {
                      final activeJob = state.where((j) => j.id == jobId).firstOrNull;
                      if (activeJob == null) return;
                      final previews = [...activeJob.previews];
                      if (index >= 0 && index < previews.length) previews[index] = bytes;
                      _updateJob(jobId, (j) => j.copyWith(previews: previews));
                    },
                  );
              savedRecord = {'backend': 'comfyui', 'prompt': positive, 'negative': negative, 'workflow': workflow};
              savedInputs = imgs
                  .map((img) => SavedImageInput(extension: img.extension, bytes: img.bytes, seed: seed))
                  .toList();
              ref.read(generationSettingsProvider.notifier).recordLorasUsed(workflowLoras(workflow));
              break;
            } on ComfyUnreachableException {
              if (token.isCancelled) rethrow;
              tried.add(server);
            }
          }
        } else {
          final quality = findPreset(
                qualityPresetsForModel(genSettings.model, appSettings.customPresets),
                genSettings.quality,
              )?.tags ??
              '';
          final uc = findPreset(
                ucPresetsForModel(genSettings.model, appSettings.customPresets),
                genSettings.ucPreset,
              )?.tags ??
              '';
          final modePrefix = generationModes[genSettings.mode]?.prefix ?? '';
          final artistFixed = promptText.replaceAllMapped(
            RegExp(r'(^|,\s*|\n\s*)@(?=[\p{L}\p{N}])', unicode: true),
            (m) => '${m.group(1)}artist:',
          );
          final built = buildPrompt(artistFixed);
          final resolvedModel = resolveNovelAiModel(genSettings.model, genSettings.effort);
          final medium = resolvedModel != genSettings.model;
          final steps = medium ? novelAiMediumParams['steps'] as int : genSettings.params.steps;
          final sampler = medium ? novelAiMediumParams['sampler'] as String : genSettings.params.sampler;
          final cfgRescale =
              medium ? novelAiMediumParams['cfg_rescale'] as double : genSettings.params.cfgRescale;
          final seed = seedOverride ?? genSettings.params.seed ?? Random().nextInt(1 << 31);

          savedRecord = recordOverride ??
              buildNovelAiRequest(
                model: resolvedModel,
                prompt: joinTags([modePrefix, built.base, quality]),
                undesired: joinTags([uc, built.undesired]),
                characters: built.characters,
                width: size.width,
                height: size.height,
                samples: samples,
                steps: steps,
                scale: genSettings.params.scale,
                seed: seed,
                sampler: sampler,
                cfgRescale: cfgRescale,
              );

          final imgs = await ref.read(novelAiClientProvider).generateImages(
                apiKey: appSettings.apiKey!.trim(),
                request: savedRecord,
                cancelToken: token,
                onPreview: appSettings.streamGeneration
                    ? (bytes, index) {
                        final activeJob = state.where((j) => j.id == jobId).firstOrNull;
                        if (activeJob == null) return;
                        final previews = [...activeJob.previews];
                        if (index >= 0 && index < previews.length) previews[index] = bytes;
                        _updateJob(jobId, (j) => j.copyWith(previews: previews));
                      }
                    : null,
                onProgress: (step, total) => _updateJob(jobId, (j) => j.copyWith(step: () => step)),
              );
          savedInputs = imgs
              .map((img) => SavedImageInput(extension: img.extension, bytes: img.bytes, seed: img.seed))
              .toList();
          ref.read(accountProvider.notifier).refresh();
        }

        final seconds = DateTime.now().difference(started).inMilliseconds / 1000.0;
        final builtForTags = buildPrompt(promptText);
        final tags = parseTags(joinTags([builtForTags.base, ...builtForTags.characters.map((c) => c.prompt)]));

        final saved = await repo.saveGeneration(
          record: savedRecord,
          promptText: promptText,
          size: size,
          tags: tags,
          images: savedInputs,
          groupId: groupId,
          seconds: seconds,
        );

        ref.read(historyProvider.notifier).prependOrReload();
        ref.read(galleryProvider.notifier).markDirty();
        return saved;
      } catch (e) {
        if (!token.isCancelled) {
          ref.read(generationErrorProvider.notifier).setError(e.toString());
        }
        return null;
      } finally {
        _removeJob(jobId);
      }
    }

    if (isComfy) {
      return run();
    } else {
      final completer =
          Completer<({int generationId, List<({int id, String relativePath, int seed})> images})?>();
      _novelAiQueue = _novelAiQueue.then((_) async {
        if (token.isCancelled) {
          _removeJob(jobId);
          completer.complete(null);
          return;
        }
        completer.complete(await run());
      });
      return completer.future;
    }
  }
}

// --- History & Gallery ---

class HistoryState {
  final List<HistoryEntryItem> entries;
  final bool loading;
  final bool hasMore;
  final int? selectedEntryId;

  const HistoryState({
    this.entries = const [],
    this.loading = false,
    this.hasMore = true,
    this.selectedEntryId,
  });

  HistoryState copyWith({
    List<HistoryEntryItem>? entries,
    bool? loading,
    bool? hasMore,
    int? Function()? selectedEntryId,
  }) =>
      HistoryState(
        entries: entries ?? this.entries,
        loading: loading ?? this.loading,
        hasMore: hasMore ?? this.hasMore,
        selectedEntryId: selectedEntryId != null ? selectedEntryId() : this.selectedEntryId,
      );
}

final historyProvider = NotifierProvider<HistoryNotifier, HistoryState>(HistoryNotifier.new);

class HistoryNotifier extends Notifier<HistoryState> {
  static const int _pageSize = 20;

  @override
  HistoryState build() {
    Future.microtask(reload);
    return const HistoryState();
  }

  Future<void> reload() async {
    state = state.copyWith(loading: true);
    final entries = await ref.read(repositoryProvider).listGenerations(offset: 0, limit: _pageSize);
    state = state.copyWith(
      entries: entries,
      loading: false,
      hasMore: entries.length >= _pageSize,
      selectedEntryId: () => state.selectedEntryId ?? entries.firstOrNull?.id,
    );
  }

  Future<void> prependOrReload() async {
    final entries = await ref.read(repositoryProvider).listGenerations(offset: 0, limit: _pageSize);
    state = state.copyWith(
      entries: entries,
      hasMore: entries.length >= _pageSize,
      selectedEntryId: () => entries.firstOrNull?.id,
    );
  }

  Future<void> loadMore() async {
    if (state.loading || !state.hasMore) return;
    state = state.copyWith(loading: true);
    final more = await ref
        .read(repositoryProvider)
        .listGenerations(offset: state.entries.length, limit: _pageSize);
    state = state.copyWith(
      entries: [...state.entries, ...more],
      loading: false,
      hasMore: more.length >= _pageSize,
    );
  }

  void select(int? entryId) => state = state.copyWith(selectedEntryId: () => entryId);

  Future<void> setFavourite(int imageId, bool favourite) async {
    await ref.read(repositoryProvider).setFavourite(imageId, favourite);
    state = state.copyWith(
      entries: [
        for (final entry in state.entries)
          HistoryEntryItem(
            id: entry.id,
            width: entry.width,
            height: entry.height,
            promptText: entry.promptText,
            images: [
              for (final img in entry.images)
                if (img.id == imageId) img.copyWith(favourite: favourite) else img,
            ],
          ),
      ],
    );
    ref.read(galleryProvider.notifier).updateFavouriteLocally(imageId, favourite);
  }
}

class GalleryState {
  final List<GalleryImageItem> items;
  final bool loading;
  final bool hasMore;
  final bool dirty;
  final ImageFilter filter;
  final GallerySort sort;
  final bool descending;
  final bool tableView;
  final Set<int> selectedIds;
  final bool allSelected;

  const GalleryState({
    this.items = const [],
    this.loading = false,
    this.hasMore = true,
    this.dirty = true,
    this.filter = const ImageFilter(),
    this.sort = GallerySort.date,
    this.descending = true,
    this.tableView = false,
    this.selectedIds = const {},
    this.allSelected = false,
  });

  GalleryState copyWith({
    List<GalleryImageItem>? items,
    bool? loading,
    bool? hasMore,
    bool? dirty,
    ImageFilter? filter,
    GallerySort? sort,
    bool? descending,
    bool? tableView,
    Set<int>? selectedIds,
    bool? allSelected,
  }) =>
      GalleryState(
        items: items ?? this.items,
        loading: loading ?? this.loading,
        hasMore: hasMore ?? this.hasMore,
        dirty: dirty ?? this.dirty,
        filter: filter ?? this.filter,
        sort: sort ?? this.sort,
        descending: descending ?? this.descending,
        tableView: tableView ?? this.tableView,
        selectedIds: selectedIds ?? this.selectedIds,
        allSelected: allSelected ?? this.allSelected,
      );
}

final galleryProvider = NotifierProvider<GalleryNotifier, GalleryState>(GalleryNotifier.new);

class GalleryNotifier extends Notifier<GalleryState> {
  static const int _pageSize = 60;

  @override
  GalleryState build() => const GalleryState();

  void markDirty() => state = state.copyWith(dirty: true);

  Future<void> reload() async {
    state = state.copyWith(loading: true, dirty: false);
    final items = await ref.read(repositoryProvider).listImages(
          filter: state.filter,
          sort: state.sort,
          descending: state.descending,
          offset: 0,
          limit: _pageSize,
        );
    state = state.copyWith(
      items: items,
      loading: false,
      hasMore: items.length >= _pageSize,
    );
  }

  Future<void> loadMore() async {
    if (state.loading || !state.hasMore) return;
    state = state.copyWith(loading: true);
    final more = await ref.read(repositoryProvider).listImages(
          filter: state.filter,
          sort: state.sort,
          descending: state.descending,
          offset: state.items.length,
          limit: _pageSize,
        );
    state = state.copyWith(
      items: [...state.items, ...more],
      loading: false,
      hasMore: more.length >= _pageSize,
    );
  }

  void setFilter(ImageFilter filter) {
    state = state.copyWith(filter: filter, selectedIds: const {}, allSelected: false);
    reload();
  }

  void setSort(GallerySort sort) {
    if (state.sort == sort) {
      state = state.copyWith(descending: !state.descending);
    } else {
      state = state.copyWith(sort: sort, descending: sort != GallerySort.settings);
    }
    reload();
  }

  void toggleTableView() => state = state.copyWith(tableView: !state.tableView);

  void toggleSelect(int id) {
    final next = Set<int>.from(state.selectedIds);
    if (!next.remove(id)) next.add(id);
    state = state.copyWith(selectedIds: next);
  }

  void clearSelection() => state = state.copyWith(selectedIds: const {}, allSelected: false);

  void selectAllLoaded() => state = state.copyWith(
        selectedIds: state.items.map((e) => e.id).toSet(),
        allSelected: false,
      );

  Future<void> toggleFavourite(GalleryImageItem item) async {
    final next = !item.favourite;
    await ref.read(repositoryProvider).setFavourite(item.id, next);
    updateFavouriteLocally(item.id, next);
    ref.read(historyProvider.notifier).reload();
  }

  void updateFavouriteLocally(int imageId, bool favourite) {
    state = state.copyWith(
      items: [
        for (final item in state.items)
          if (item.id == imageId) item.copyWith(favourite: favourite) else item,
      ],
    );
  }

  Future<void> deleteImages(List<int> ids) async {
    await ref.read(repositoryProvider).deleteImages(ids);
    final set = ids.toSet();
    state = state.copyWith(
      items: state.items.where((i) => !set.contains(i.id)).toList(),
      selectedIds: state.selectedIds.difference(set),
    );
    ref.read(historyProvider.notifier).reload();
  }
}

// --- LAN Sync ---

class SyncStateView {
  final List<SyncPeer> peers;
  final String? error;

  const SyncStateView({this.peers = const [], this.error});
}

final syncProvider = NotifierProvider<SyncNotifier, SyncStateView>(SyncNotifier.new);

class SyncNotifier extends Notifier<SyncStateView> {
  StreamSubscription<List<SyncPeer>>? _sub;

  @override
  SyncStateView build() {
    ref.onDispose(() {
      _sub?.cancel();
    });
    return const SyncStateView();
  }

  Future<void> initAndBind() async {
    final service = ref.read(lanSyncServiceProvider);
    await _sub?.cancel();
    _sub = service.peersStream.listen((peers) {
      state = SyncStateView(peers: peers, error: service.error);
      if (ref.read(settingsProvider).syncAutoImport) {
        for (final peer in peers) {
          importFromPeer(peer.id, autoOnly: true);
        }
      }
    });
    if (ref.read(settingsProvider).syncEnabled) {
      await start();
    }
  }

  Future<void> start() async {
    final boot = ref.read(bootstrapProvider);
    var deviceId = boot.syncDeviceId;
    if (deviceId == null || deviceId.isEmpty) {
      deviceId = _uuid.v4().replaceAll('-', '').substring(0, 16);
      await ref.read(repositoryProvider).saveSyncDeviceId(deviceId);
    }
    final service = ref.read(lanSyncServiceProvider);
    await service.start(
      deviceId: deviceId,
      readShared: () {
        final appSettings = ref.read(settingsProvider);
        final genNotifier = ref.read(generationSettingsProvider.notifier);
        return SyncSharedPayload(
          overlays: ref.read(overlaysProvider).overlays,
          comfyAddresses: appSettings.comfyAddresses,
          promptBlacklist: appSettings.promptBlacklist,
          customPresets: appSettings.customPresets,
          apiKey: appSettings.apiKey,
          loraAliases: genNotifier.modelStore.loraAliases,
          loraStrengths: genNotifier.modelStore.loraStrengths,
        );
      },
    );
    state = SyncStateView(peers: service.currentPeers, error: service.error);
  }

  Future<void> stop() async {
    await ref.read(lanSyncServiceProvider).stop();
    state = const SyncStateView();
  }

  Future<SyncAdditions?> fetchAdditions(String peerId) async {
    final shared = await ref.read(lanSyncServiceProvider).fetchFromPeer(peerId);
    if (shared == null) return null;

    final existingOverlays = ref.read(overlaysProvider).overlays;
    final skipped = ref.read(overlaysProvider).removedIds.toSet();
    final appSettings = ref.read(settingsProvider);
    final addresses = appSettings.comfyAddresses.toSet();
    final blacklisted = appSettings.promptBlacklist.map(tagKey).toSet();
    final genStore = ref.read(generationSettingsProvider.notifier).modelStore;

    return SyncAdditions(
      overlays: overlayAdditions(shared.overlays, existingOverlays, skippedIds: skipped),
      changedOverlays: changedOverlays(shared.overlays, existingOverlays),
      comfyAddresses: shared.comfyAddresses.where((a) => !addresses.contains(a.trim())).toList(),
      promptBlacklist: shared.promptBlacklist.where((t) => !blacklisted.contains(tagKey(t))).toList(),
      customPresets: CustomPresetsConfig(
        novelAiQuality: shared.customPresets.novelAiQuality
            .where((p) => !appSettings.customPresets.novelAiQuality.contains(p))
            .toList(),
        novelAiUc: shared.customPresets.novelAiUc
            .where((p) => !appSettings.customPresets.novelAiUc.contains(p))
            .toList(),
        comfyQuality: shared.customPresets.comfyQuality
            .where((p) => !appSettings.customPresets.comfyQuality.contains(p))
            .toList(),
        comfyUc: shared.customPresets.comfyUc
            .where((p) => !appSettings.customPresets.comfyUc.contains(p))
            .toList(),
      ),
      apiKey: (appSettings.apiKey?.isNotEmpty ?? false) ? null : shared.apiKey,
      loraAliases: {
        for (final e in shared.loraAliases.entries)
          if (e.value.isNotEmpty && !genStore.loraAliases.containsKey(e.key)) e.key: e.value,
      },
      changedLoraAliases: {
        for (final e in shared.loraAliases.entries)
          if (e.value.isNotEmpty &&
              genStore.loraAliases.containsKey(e.key) &&
              genStore.loraAliases[e.key] != e.value)
            e.key: e.value,
      },
    );
  }

  Future<void> importFromPeer(
    String peerId, {
    bool autoOnly = false,
    bool withChanges = false,
  }) async {
    try {
      final additions = await fetchAdditions(peerId);
      if (additions == null) return;
      if (additions.overlays.isNotEmpty || (withChanges && additions.changedOverlays.isNotEmpty)) {
        final current = ref.read(overlaysProvider);
        final list = [...current.overlays];
        for (final item in additions.overlays) {
          list.add(item.copyWith(
            id: item.id.isNotEmpty ? item.id : _uuid.v4(),
            name: uniqueOverlayName(list, item.name),
          ));
        }
        if (withChanges) {
          for (final version in additions.changedOverlays) {
            final idx = list.indexWhere((o) => o.id == version.id);
            if (idx != -1) {
              list[idx] = version.copyWith(
                name: uniqueOverlayName(list, version.name, excluding: list[idx]),
              );
            }
          }
        }
        ref.read(overlaysProvider.notifier).replaceAll(
              OverlayStoreState(overlays: list, removedIds: current.removedIds),
            );
      }

      if (additions.comfyAddresses.isNotEmpty ||
          additions.promptBlacklist.isNotEmpty ||
          additions.apiKey != null ||
          additions.customPresets.novelAiQuality.isNotEmpty ||
          additions.customPresets.novelAiUc.isNotEmpty ||
          additions.customPresets.comfyQuality.isNotEmpty ||
          additions.customPresets.comfyUc.isNotEmpty) {
        ref.read(settingsProvider.notifier).update((s) => s.copyWith(
              comfyAddresses: [...s.comfyAddresses, ...additions.comfyAddresses],
              promptBlacklist: [...s.promptBlacklist, ...additions.promptBlacklist],
              apiKey: () => s.apiKey ?? additions.apiKey,
              customPresets: s.customPresets.copyWith(
                novelAiQuality: [...s.customPresets.novelAiQuality, ...additions.customPresets.novelAiQuality],
                novelAiUc: [...s.customPresets.novelAiUc, ...additions.customPresets.novelAiUc],
                comfyQuality: [...s.customPresets.comfyQuality, ...additions.customPresets.comfyQuality],
                comfyUc: [...s.customPresets.comfyUc, ...additions.customPresets.comfyUc],
              ),
            ));
      }

      if (additions.loraAliases.isNotEmpty || (withChanges && additions.changedLoraAliases.isNotEmpty)) {
        final genNotifier = ref.read(generationSettingsProvider.notifier);
        for (final e in additions.loraAliases.entries) {
          genNotifier.setLoraAlias(e.key, e.value);
        }
        if (withChanges) {
          for (final e in additions.changedLoraAliases.entries) {
            genNotifier.setLoraAlias(e.key, e.value);
          }
        }
      }
    } catch (_) {}
  }
}

// --- Updates ---

class UpdateState {
  final AvailableUpdate? available;
  final bool checking;
  final bool installing;
  final String? result;

  const UpdateState({
    this.available,
    this.checking = false,
    this.installing = false,
    this.result,
  });

  UpdateState copyWith({
    AvailableUpdate? Function()? available,
    bool? checking,
    bool? installing,
    String? Function()? result,
  }) =>
      UpdateState(
        available: available != null ? available() : this.available,
        checking: checking ?? this.checking,
        installing: installing ?? this.installing,
        result: result != null ? result() : this.result,
      );
}

final updateProvider = NotifierProvider<UpdateNotifier, UpdateState>(UpdateNotifier.new);

class UpdateNotifier extends Notifier<UpdateState> {
  DateTime? _lastChecked;

  @override
  UpdateState build() => const UpdateState();

  Future<void> check({bool onlyIfStale = false}) async {
    if (state.checking || state.installing) return;
    if (onlyIfStale &&
        _lastChecked != null &&
        DateTime.now().difference(_lastChecked!) < const Duration(minutes: 15)) {
      return;
    }
    _lastChecked = DateTime.now();
    state = state.copyWith(checking: true);
    try {
      final found = await ref.read(updateServiceProvider).checkForUpdate();
      state = state.copyWith(
        available: () => found,
        checking: false,
        result: () => found != null ? '${found.tag} is available' : 'Up to date',
      );
    } catch (e) {
      state = state.copyWith(checking: false, result: () => "Couldn't check: $e");
    }
  }

  Future<void> install() async {
    final update = state.available;
    if (update == null || state.installing) return;
    state = state.copyWith(installing: true);
    try {
      await ref.read(updateServiceProvider).downloadAndInstall(update);
      state = state.copyWith(installing: false, available: () => null);
    } catch (e) {
      state = state.copyWith(installing: false, result: () => 'Update failed: $e');
    }
  }

  void dismiss() => state = state.copyWith(available: () => null);
}
