import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../core/theme/app_theme.dart';
import '../../core/widgets/app_select.dart';
import '../../core/widgets/compact_widgets.dart';
import '../../domain/comfy_models.dart';
import '../../domain/overlay_engine.dart';
import '../../domain/presets.dart';
import '../shared/app_providers.dart';

class ModelBar extends ConsumerWidget {
  const ModelBar({super.key});

  void _showGuideDialog(BuildContext context, String label, ModelGuide guide) {
    final theme = Theme.of(context);
    showDialog<void>(
      context: context,
      builder: (_) => AppDialog(
        title: label,
        actions: [
          OutlinedButton.icon(
            onPressed: () => launchUrl(Uri.parse(guide.link), mode: LaunchMode.externalApplication),
            icon: const Icon(Icons.open_in_new, size: 15),
            label: const Text('Model card'),
          ),
        ],
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('Prompting', style: theme.textTheme.labelLarge?.copyWith(fontWeight: FontWeight.w600)),
            const SizedBox(height: 4),
            for (final tip in guide.tips)
              Padding(
                padding: const EdgeInsets.only(bottom: 3),
                child: Text('• $tip', style: theme.textTheme.bodySmall),
              ),
            const SizedBox(height: 10),
            Text('Settings', style: theme.textTheme.labelLarge?.copyWith(fontWeight: FontWeight.w600)),
            const SizedBox(height: 4),
            for (final s in guide.settings)
              Padding(
                padding: const EdgeInsets.only(bottom: 3),
                child: Text('• $s', style: theme.textTheme.bodySmall),
              ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final tokens = context.tokens;
    final gen = ref.watch(generationSettingsProvider);
    final genNotifier = ref.read(generationSettingsProvider.notifier);
    final comfyOptions = ref.watch(comfyOptionsProvider);
    final activeOverlays = ref.watch(activeOverlaysProvider);

    final isComfy = comfyModel(gen.model) != null;
    final hasEffort = novelAiModels.any((m) => m.id == gen.model && m.mediumId != null);
    final guideModel = comfyModel(gen.model);

    final comfyChoices = animaChoices(comfyOptions.models);
    if (guideModel != null && !comfyChoices.any((c) => c.value == gen.model)) {
      comfyChoices.insert(0, (value: gen.model, label: guideModel.label));
    }

    final modelOptions = <AppSelectOption<String>>[
      for (final m in novelAiModels) AppSelectOption(value: m.id, label: m.label),
      for (final c in comfyChoices) AppSelectOption(value: c.value, label: '${c.label} (ComfyUI)'),
    ];

    final overlayLoras = [
      for (final overlay in activeOverlays)
        if (overlay.lora != null && overlay.lora!.file.isNotEmpty)
          (overlayName: overlay.name, lora: overlay.lora!),
    ];

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          children: [
            Expanded(
              child: AppSelect<String>(
                value: gen.model,
                options: modelOptions,
                onChanged: (next) {
                  genNotifier.switchModel(next);
                  if (comfyModel(next) != null) {
                    ref.read(comfyOptionsProvider.notifier).refresh();
                  }
                },
              ),
            ),
            if (guideModel?.guide != null) ...[
              SizedBox(width: tokens.spaceXs),
              IconButton.outlined(
                tooltip: 'About ${guideModel!.label}',
                icon: const Icon(Icons.info_outline, size: 16),
                constraints: BoxConstraints.tightFor(width: tokens.controlHeight, height: tokens.controlHeight),
                onPressed: () => _showGuideDialog(context, guideModel.label, guideModel.guide!),
              ),
            ],
            if (hasEffort) ...[
              SizedBox(width: tokens.spaceXs),
              OutlinedButton(
                onPressed: () => genNotifier.update(
                  (s) => s.copyWith(effort: s.effort == 'high' ? 'medium' : 'high'),
                ),
                child: Text(gen.effort == 'high' ? '🔥 High' : '🌙 Medium'),
              ),
            ],
            if (!isComfy) ...[
              SizedBox(width: tokens.spaceXs),
              OutlinedButton(
                onPressed: () => genNotifier.update(
                  (s) => s.copyWith(mode: s.mode == 'anime' ? 'furry' : 'anime'),
                ),
                child: Text(gen.mode == 'furry' ? '🐾 Furry' : '🌸 Anime'),
              ),
            ],
          ],
        ),
        if (isComfy) ...[
          SizedBox(height: tokens.spaceSm),
          _LoraPickerSection(
            selectedLoras: gen.loras,
            overlayLoras: overlayLoras,
          ),
        ],
      ],
    );
  }
}

class _LoraPickerSection extends ConsumerStatefulWidget {
  final List<LoraChoice> selectedLoras;
  final List<({String overlayName, LoraChoice lora})> overlayLoras;

  const _LoraPickerSection({
    required this.selectedLoras,
    required this.overlayLoras,
  });

  @override
  ConsumerState<_LoraPickerSection> createState() => _LoraPickerSectionState();
}

class _LoraPickerSectionState extends ConsumerState<_LoraPickerSection> {
  Future<void> _editAlias(String file) async {
    final genNotifier = ref.read(generationSettingsProvider.notifier);
    final controller = TextEditingController(text: genNotifier.loraAliasFor(file) ?? '');
    final saved = await showDialog<String>(
      context: context,
      builder: (ctx) => AppDialog(
        title: 'Alias for ${loraName(fileBaseName(file))}',
        actions: [
          TextButton(onPressed: () => Navigator.of(ctx).pop(), child: const Text('Cancel')),
          FilledButton(
            onPressed: () => Navigator.of(ctx).pop(controller.text),
            child: const Text('Save'),
          ),
        ],
        child: TextField(
          controller: controller,
          autofocus: true,
          decoration: const InputDecoration(hintText: 'Empty uses file name'),
          onSubmitted: (val) => Navigator.of(ctx).pop(val),
        ),
      ),
    );
    controller.dispose();
    if (saved != null) genNotifier.setLoraAlias(file, saved);
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final tokens = context.tokens;
    final comfyOptions = ref.watch(comfyOptionsProvider);
    final genNotifier = ref.read(generationSettingsProvider.notifier);

    final selectedFiles = widget.selectedLoras.map((l) => l.file).toSet();
    final availableToAdd = comfyOptions.loras.where((file) => !selectedFiles.contains(file)).toList();

    String labelFor(String file) => genNotifier.loraAliasFor(file) ?? loraName(fileBaseName(file));

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        AppSelect<String>(
          value: null,
          placeholder: availableToAdd.isEmpty
              ? (comfyOptions.loras.isEmpty ? 'No LoRA' : 'All LoRAs selected')
              : 'Add LoRA…',
          options: [
            for (final file in availableToAdd) AppSelectOption(value: file, label: labelFor(file)),
          ],
          onChanged: availableToAdd.isEmpty ? null : (file) => genNotifier.addLora(file),
        ),
        for (final lora in widget.selectedLoras) ...[
          SizedBox(height: tokens.spaceXs),
          ContextActionRegion(
            actions: [
              ContextActionItem(
                icon: Icons.edit_outlined,
                label: 'Set alias',
                onSelected: () => _editAlias(lora.file),
              ),
              ContextActionItem(
                icon: Icons.close,
                label: 'Remove',
                destructive: true,
                onSelected: () => genNotifier.removeLora(lora.file),
              ),
            ],
            child: Container(
              height: tokens.controlHeight,
              padding: const EdgeInsets.only(left: 10, right: 4),
              decoration: BoxDecoration(
                color: theme.colorScheme.surfaceContainer,
                borderRadius: BorderRadius.circular(tokens.radiusMd),
                border: Border.all(color: theme.colorScheme.outlineVariant),
              ),
              child: Row(
                children: [
                  Expanded(
                    child: Text(
                      labelFor(lora.file),
                      style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w500),
                      overflow: TextOverflow.ellipsis,
                    ),
                  ),
                  SizedBox(width: tokens.spaceXs),
                  SizedBox(
                    width: 60,
                    height: 26,
                    child: _LoraStrengthField(
                      key: ValueKey('strength-${lora.file}'),
                      value: lora.strength,
                      onChanged: (val) => genNotifier.setLoraStrength(lora.file, val),
                    ),
                  ),
                  IconButton(
                    tooltip: 'Set alias',
                    icon: const Icon(Icons.edit_outlined, size: 14),
                    padding: EdgeInsets.zero,
                    constraints: const BoxConstraints(minWidth: 26, minHeight: 26),
                    onPressed: () => _editAlias(lora.file),
                  ),
                  IconButton(
                    tooltip: 'Remove LoRA',
                    icon: const Icon(Icons.close, size: 14),
                    padding: EdgeInsets.zero,
                    constraints: const BoxConstraints(minWidth: 26, minHeight: 26),
                    onPressed: () => genNotifier.removeLora(lora.file),
                  ),
                ],
              ),
            ),
          ),
        ],
        if (widget.overlayLoras.isNotEmpty) ...[
          SizedBox(height: tokens.spaceXs),
          Wrap(
            spacing: tokens.spaceXs,
            runSpacing: tokens.spaceXs,
            children: [
              for (final entry in widget.overlayLoras)
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 3),
                  decoration: BoxDecoration(
                    color: theme.colorScheme.primaryContainer.withValues(alpha: 0.6),
                    borderRadius: BorderRadius.circular(tokens.radiusSm),
                    border: Border.all(color: theme.colorScheme.primary.withValues(alpha: 0.4)),
                  ),
                  child: Text(
                    '${entry.overlayName}: ${labelFor(entry.lora.file)} (${entry.lora.strength})',
                    style: TextStyle(
                      fontSize: 11,
                      color: theme.colorScheme.onPrimaryContainer,
                    ),
                  ),
                ),
            ],
          ),
        ],
      ],
    );
  }
}

class _LoraStrengthField extends StatefulWidget {
  final double value;
  final ValueChanged<double> onChanged;

  const _LoraStrengthField({super.key, required this.value, required this.onChanged});

  @override
  State<_LoraStrengthField> createState() => _LoraStrengthFieldState();
}

class _LoraStrengthFieldState extends State<_LoraStrengthField> {
  late final TextEditingController _controller;

  @override
  void initState() {
    super.initState();
    _controller = TextEditingController(text: widget.value.toString());
  }

  @override
  void didUpdateWidget(covariant _LoraStrengthField oldWidget) {
    super.didUpdateWidget(oldWidget);
    final parsed = double.tryParse(_controller.text.trim());
    if (parsed != widget.value) {
      _controller.text = widget.value.toString();
    }
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return TextField(
      controller: _controller,
      keyboardType: const TextInputType.numberWithOptions(decimal: true, signed: true),
      textAlign: TextAlign.center,
      style: const TextStyle(
        fontSize: 12,
        fontFeatures: [FontFeature.tabularFigures()],
      ),
      decoration: const InputDecoration(
        constraints: BoxConstraints(minHeight: 26, maxHeight: 26),
        contentPadding: EdgeInsets.symmetric(horizontal: 6, vertical: 4),
        hintText: '1.0',
      ),
      onChanged: (raw) {
        final parsed = double.tryParse(raw.trim());
        if (parsed != null) widget.onChanged(parsed);
      },
    );
  }
}
