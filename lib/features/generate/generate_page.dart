import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/theme/app_theme.dart';
import '../../core/widgets/adaptive_split_layout.dart';
import '../../core/widgets/app_select.dart';
import '../../core/widgets/compact_widgets.dart';
import '../../domain/comfy_models.dart';
import '../../domain/overlay_engine.dart';
import '../../domain/presets.dart';
import '../../domain/prompt_parser.dart';
import '../../domain/resolution.dart';
import '../../domain/tags.dart';
import '../shared/app_providers.dart';
import 'generation_settings_panel.dart';
import 'generation_view.dart';
import 'history_panel.dart';
import 'model_bar.dart';
import 'overlay_box.dart';
import 'overlay_form_dialog.dart';
import 'prompt_editor.dart';
import 'resolution_picker.dart';

class GeneratePage extends ConsumerStatefulWidget {
  const GeneratePage({super.key});

  @override
  ConsumerState<GeneratePage> createState() => _GeneratePageState();
}

class _GeneratePageState extends ConsumerState<GeneratePage> {
  @override
  void initState() {
    super.initState();
    Future.microtask(() {
      if (comfyModel(ref.read(generationSettingsProvider).model) != null) {
        ref.read(comfyOptionsProvider.notifier).refresh();
      }
    });
  }

  void _stepHistory(int delta) {
    final history = ref.read(historyProvider);
    if (history.entries.isEmpty) return;
    final idx = history.entries.indexWhere((e) => e.id == history.selectedEntryId);
    final nextIdx = idx == -1 ? 0 : (idx + delta).clamp(0, history.entries.length - 1);
    ref.read(historyProvider.notifier).select(history.entries[nextIdx].id);
  }

  Future<void> _showPromptPreview() async {
    final gen = ref.read(generationSettingsProvider);
    final appSettings = ref.read(settingsProvider);
    final overlays = ref.read(overlaysProvider).overlays;
    final expanded = expandOverlays(ref.read(promptProvider), overlays);
    final quality = findPreset(
          qualityPresetsForModel(gen.model, appSettings.customPresets),
          gen.quality,
        )?.tags ??
        '';
    final uc = findPreset(
          ucPresetsForModel(gen.model, appSettings.customPresets),
          gen.ucPreset,
        )?.tags ??
        '';
    final comfy = comfyModel(gen.model);

    final Widget content;
    if (comfy != null) {
      final cats = comfy.asTyped
          ? <String, TagCategory>{}
          : await ref.read(danbooruClientProvider).tagCategories(animaLookupTags(expanded));
      final compiled = comfy.asTyped
          ? buildTypedPrompt(expanded, quality, uc)
          : buildAnimaPrompt(expanded, quality, uc, categories: cats);
      content = Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          const Text('Positive', style: TextStyle(fontWeight: FontWeight.w600)),
          const SizedBox(height: 4),
          SelectableText(compiled.positive.isEmpty ? '(empty)' : compiled.positive),
          const SizedBox(height: 12),
          const Text('Negative', style: TextStyle(fontWeight: FontWeight.w600)),
          const SizedBox(height: 4),
          SelectableText(compiled.negative.isEmpty ? '(empty)' : compiled.negative),
        ],
      );
    } else {
      final artistFixed = expanded.replaceAllMapped(
        RegExp(r'(^|,\s*|\n\s*)@(?=[\p{L}\p{N}])', unicode: true),
        (m) => '${m.group(1)}artist:',
      );
      final built = buildPrompt(artistFixed);
      final modePrefix = generationModes[gen.mode]?.prefix ?? '';
      content = Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          const Text('Base prompt', style: TextStyle(fontWeight: FontWeight.w600)),
          const SizedBox(height: 4),
          SelectableText(joinTags([modePrefix, built.base, quality])),
          const SizedBox(height: 12),
          const Text('Undesired', style: TextStyle(fontWeight: FontWeight.w600)),
          const SizedBox(height: 4),
          SelectableText(joinTags([uc, built.undesired])),
          for (var i = 0; i < built.characters.length; i++) ...[
            const SizedBox(height: 12),
            Text('Character ${i + 1}', style: const TextStyle(fontWeight: FontWeight.w600)),
            const SizedBox(height: 4),
            SelectableText(built.characters[i].prompt),
            if (built.characters[i].undesired.isNotEmpty)
              Padding(
                padding: const EdgeInsets.only(top: 4),
                child: SelectableText('UC: ${built.characters[i].undesired}'),
              ),
          ],
        ],
      );
    }

    if (!mounted) return;
    await showDialog<void>(
      context: context,
      builder: (_) => AppDialog(title: 'Sent prompt preview', maxWidth: 520, child: content),
    );
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final tokens = context.tokens;
    final appSettings = ref.watch(settingsProvider);
    final promptText = ref.watch(promptProvider);
    final countTags = ref.watch(characterCountPrefixProvider);
    final gen = ref.watch(generationSettingsProvider);
    final genNotifier = ref.read(generationSettingsProvider.notifier);
    final account = ref.watch(accountProvider);
    final jobs = ref.watch(generationJobsProvider);
    final genError = ref.watch(generationErrorProvider);
    final comfyOptions = ref.watch(comfyOptionsProvider);

    final isComfy = comfyModel(gen.model) != null;
    final resolvedModel = resolveNovelAiModel(gen.model, gen.effort);
    final medium = !isComfy && resolvedModel != gen.model;
    final cost = isComfy
        ? null
        : anlasCost(
            model: resolvedModel,
            width: gen.size.width,
            height: gen.size.height,
            steps: medium ? novelAiMediumParams['steps'] as int : gen.params.steps,
            samples: gen.samples,
            account: account,
          );

    final hasApiKey = appSettings.apiKey?.trim().isNotEmpty ?? false;
    final canGenerate = isComfy ? appSettings.comfyAddresses.isNotEmpty : (cost != null && hasApiKey);

    final estimateSec = ref.watch(generationTimesProvider.notifier).estimate(
          model: gen.model,
          effort: gen.effort,
          steps: medium ? novelAiMediumParams['steps'] as int : gen.params.steps,
          width: gen.size.width,
          height: gen.size.height,
          samples: gen.samples,
          comfyServer: comfyOptions.server,
        );

    final estimateLabel = estimateSec == null
        ? ''
        : ' · ~${estimateSec < 60 ? '${estimateSec.toStringAsFixed(1)}s' : '${estimateSec ~/ 60}m ${(estimateSec % 60).toStringAsFixed(0)}s'}';

    final newestJob = jobs.lastOrNull;
    final canCancel = newestJob != null && (newestJob.isComfy || !newestJob.running);

    final qualityOptions = qualityPresetsForModel(gen.model, appSettings.customPresets);
    final ucOptions = ucPresetsForModel(gen.model, appSettings.customPresets);
    final currentQuality = findPreset(qualityOptions, gen.quality);
    final currentUc = findPreset(ucOptions, gen.ucPreset);

    void triggerGenerate() {
      if (canGenerate) ref.read(generationJobsProvider.notifier).generate();
    }

    final sidebar = Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        const OverlayBox(),
        SizedBox(height: tokens.spaceSm),
        PromptEditor(
          value: promptText,
          placeholder: 'Tags',
          countTags: countTags,
          onChanged: (next) => ref.read(promptProvider.notifier).setText(next),
          onSubmitShortcut: triggerGenerate,
          onCreateOverlayFromSelection: (selected) =>
              showOverlayFormDialog(context, selectedText: selected),
        ),
        SizedBox(height: tokens.spaceXs),
        // Compact inline Quality / UC presets + "show full prompt" matching the old layout.
        Row(
          children: [
            Flexible(
              child: AppSelect<String>(
                minimal: true,
                expand: false,
                value: currentQuality?.id ?? gen.quality,
                selectedLabelOverride: 'Quality: ${currentQuality?.label ?? gen.quality}',
                tooltip: currentQuality?.tags.isNotEmpty == true ? currentQuality!.tags : 'No quality tags',
                options: [
                  for (final q in qualityOptions) AppSelectOption(value: q.id, label: q.label),
                ],
                onChanged: (id) => genNotifier.update((s) => s.copyWith(quality: id)),
              ),
            ),
            SizedBox(width: tokens.spaceXs),
            Flexible(
              child: AppSelect<String>(
                minimal: true,
                expand: false,
                value: currentUc?.id ?? gen.ucPreset,
                selectedLabelOverride: 'UC: ${currentUc?.label ?? gen.ucPreset}',
                tooltip: currentUc?.tags.isNotEmpty == true ? currentUc!.tags : 'No UC preset tags',
                options: [
                  for (final u in ucOptions) AppSelectOption(value: u.id, label: u.label),
                ],
                onChanged: (id) => genNotifier.update((s) => s.copyWith(ucPreset: id)),
              ),
            ),
            const Spacer(),
            InkWell(
              onTap: _showPromptPreview,
              borderRadius: BorderRadius.circular(tokens.radiusSm),
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 3),
                child: Text(
                  'show full prompt',
                  style: TextStyle(
                    fontSize: 12,
                    color: theme.colorScheme.onSurfaceVariant,
                    decoration: TextDecoration.underline,
                    decorationColor: theme.colorScheme.onSurfaceVariant,
                  ),
                ),
              ),
            ),
          ],
        ),
        SizedBox(height: tokens.spaceSm),
        const ModelBar(),
        SizedBox(height: tokens.spaceMd),
        const ResolutionPicker(),
        SizedBox(height: tokens.spaceSm),
        const GenerationSettingsPanel(),
      ],
    );

    final footer = Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      mainAxisSize: MainAxisSize.min,
      children: [
        if (genError != null)
          Padding(
            padding: EdgeInsets.only(bottom: tokens.spaceXs),
            child: Text(
              genError,
              style: TextStyle(fontSize: 12, color: theme.colorScheme.error),
            ),
          ),
        Row(
          children: [
            Tooltip(
              message: gen.shuffleTags ? 'Shuffle general tags: On' : 'Shuffle general tags: Off',
              child: SizedBox(
                width: tokens.controlHeight,
                height: tokens.controlHeight,
                child: IconButton(
                  onPressed: () => genNotifier.update((s) => s.copyWith(shuffleTags: !s.shuffleTags)),
                  icon: const Icon(Icons.shuffle, size: 16),
                  style: IconButton.styleFrom(
                    backgroundColor: gen.shuffleTags
                        ? theme.colorScheme.primaryContainer
                        : theme.colorScheme.surfaceContainer,
                    foregroundColor: gen.shuffleTags
                        ? theme.colorScheme.onPrimaryContainer
                        : theme.colorScheme.onSurfaceVariant,
                    side: BorderSide(
                      color: gen.shuffleTags
                          ? theme.colorScheme.primary
                          : theme.colorScheme.outlineVariant,
                    ),
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(tokens.radiusMd)),
                  ),
                ),
              ),
            ),
            SizedBox(width: tokens.spaceSm),
            Expanded(
              child: FilledButton(
                onPressed: canGenerate ? triggerGenerate : null,
                child: Text(
                  isComfy
                      ? (appSettings.comfyAddresses.isEmpty
                          ? 'No ComfyUI server set'
                          : (jobs.isNotEmpty
                              ? 'Queue another (${jobs.length})$estimateLabel'
                              : 'Generate$estimateLabel'))
                      : (!hasApiKey
                          ? 'No API key set'
                          : (cost == null
                              ? 'Resolution too high'
                              : 'Generate · $cost Anlas$estimateLabel')),
                  overflow: TextOverflow.ellipsis,
                ),
              ),
            ),
            if (canCancel) ...[
              SizedBox(width: tokens.spaceXs),
              OutlinedButton(
                onPressed: () => ref.read(generationJobsProvider.notifier).cancelLatest(),
                child: const Text('Cancel'),
              ),
            ],
          ],
        ),
      ],
    );

    return CallbackShortcuts(
      bindings: {
        const SingleActivator(LogicalKeyboardKey.arrowLeft): () => _stepHistory(1),
        const SingleActivator(LogicalKeyboardKey.arrowUp): () => _stepHistory(1),
        const SingleActivator(LogicalKeyboardKey.arrowRight): () => _stepHistory(-1),
        const SingleActivator(LogicalKeyboardKey.arrowDown): () => _stepHistory(-1),
      },
      child: AdaptiveSplitLayout(
        sidebar: sidebar,
        sidebarFooter: footer,
        sidebarWidth: appSettings.sidebarWidth,
        collapsed: appSettings.sidebarCollapsed,
        onSidebarWidthChanged: (w) =>
            ref.read(settingsProvider.notifier).update((s) => s.copyWith(sidebarWidth: w)),
        onCollapsedChanged: (c) =>
            ref.read(settingsProvider.notifier).update((s) => s.copyWith(sidebarCollapsed: c)),
        drawerLabel: 'Prompt & Settings',
        body: const Column(
          children: [
            Expanded(child: GenerationView()),
            HistoryPanel(),
          ],
        ),
      ),
    );
  }
}
