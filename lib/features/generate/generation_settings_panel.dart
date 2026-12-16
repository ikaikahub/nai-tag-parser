import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/theme/app_theme.dart';
import '../../core/widgets/app_select.dart';
import '../../core/widgets/compact_widgets.dart';
import '../../domain/comfy_models.dart';
import '../../domain/presets.dart';
import '../shared/app_providers.dart';

class GenerationSettingsPanel extends ConsumerWidget {
  const GenerationSettingsPanel({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final theme = Theme.of(context);
    final tokens = context.tokens;
    final gen = ref.watch(generationSettingsProvider);
    final genNotifier = ref.read(generationSettingsProvider.notifier);
    final comfyOptions = ref.watch(comfyOptionsProvider);
    final history = ref.watch(historyProvider);

    final isComfy = comfyModel(gen.model) != null;
    final medium = !isComfy && resolveNovelAiModel(gen.model, gen.effort) != gen.model;
    final lastSeed = history.entries.firstOrNull?.images.firstOrNull?.seed;

    final samplerOptions = isComfy
        ? comfyDropdownChoices(comfyOptions.samplers, gen.params.sampler, animaSamplerGuide)
            .map((c) => AppSelectOption(value: c.value, label: c.label, hint: c.hint))
            .toList()
        : novelAiSamplers
            .map((s) => AppSelectOption(value: s.value, label: s.label))
            .toList();

    final schedulerOptions = comfyDropdownChoices(
      comfyOptions.schedulers,
      gen.params.scheduler,
      animaSchedulerGuide,
    ).map((c) => AppSelectOption(value: c.value, label: c.label, hint: c.hint)).toList();

    final resetButton = InkWell(
      onTap: genNotifier.resetModelSettings,
      borderRadius: BorderRadius.circular(tokens.radiusSm),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(Icons.restart_alt, size: 14, color: theme.colorScheme.onSurfaceVariant),
            const SizedBox(width: 4),
            Text(
              'Reset',
              style: TextStyle(fontSize: 12, color: theme.colorScheme.onSurfaceVariant),
            ),
          ],
        ),
      ),
    );

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (!medium) ...[
          SliderField(
            label: 'Steps',
            value: gen.params.steps.toDouble(),
            min: 1,
            max: 50,
            step: 1,
            trailing: resetButton,
            onChanged: (v) => genNotifier.updateParams((p) => p.copyWith(steps: v.round())),
          ),
          SizedBox(height: tokens.spaceSm),
        ],
        SliderField(
          label: isComfy ? 'CFG' : 'Prompt Guidance',
          value: gen.params.scale,
          min: 0,
          max: 10,
          step: 0.1,
          trailing: medium ? resetButton : null,
          onChanged: (v) => genNotifier.updateParams((p) => p.copyWith(scale: v)),
        ),
        SizedBox(height: tokens.spaceSm),
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  const FieldLabel('Seed'),
                  SizedBox(height: tokens.spaceXs),
                  _SeedField(
                    seed: gen.params.seed,
                    lastSeed: lastSeed,
                    onChanged: (seed) => genNotifier.updateParams((p) => p.copyWith(seed: () => seed)),
                  ),
                ],
              ),
            ),
            if (!medium) ...[
              SizedBox(width: tokens.spaceSm),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    const FieldLabel('Sampler'),
                    SizedBox(height: tokens.spaceXs),
                    AppSelect<String>(
                      value: gen.params.sampler,
                      options: samplerOptions,
                      onChanged: (v) => genNotifier.updateParams((p) => p.copyWith(sampler: v)),
                    ),
                  ],
                ),
              ),
            ],
          ],
        ),
        if (isComfy) ...[
          SizedBox(height: tokens.spaceSm),
          const FieldLabel('Scheduler'),
          SizedBox(height: tokens.spaceXs),
          AppSelect<String>(
            value: gen.params.scheduler,
            options: schedulerOptions,
            onChanged: (v) => genNotifier.updateParams((p) => p.copyWith(scheduler: v)),
          ),
          if (comfyOptions.error.isNotEmpty)
            Padding(
              padding: EdgeInsets.only(top: tokens.spaceXs),
              child: Text(
                comfyOptions.error,
                style: TextStyle(fontSize: 12, color: theme.colorScheme.error),
              ),
            ),
          SizedBox(height: tokens.spaceSm),
          Card(
            child: ExpansionTile(
              tilePadding: const EdgeInsets.symmetric(horizontal: 10, vertical: 0),
              childrenPadding: const EdgeInsets.fromLTRB(10, 0, 10, 8),
              dense: true,
              title: Text(
                'EasyCache${gen.params.easyCache.enabled ? ' · on' : ''}',
                style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600),
              ),
              children: [
                Row(
                  children: [
                    Expanded(
                      child: Text(
                        'Skip steps that barely change (20+ steps)',
                        style: theme.textTheme.bodySmall,
                      ),
                    ),
                    Switch(
                      value: gen.params.easyCache.enabled,
                      onChanged: (v) => genNotifier.updateParams(
                        (p) => p.copyWith(easyCache: p.easyCache.copyWith(enabled: v)),
                      ),
                    ),
                  ],
                ),
                SizedBox(height: tokens.spaceXs),
                SliderField(
                  label: 'Reuse threshold',
                  value: gen.params.easyCache.reuseThreshold,
                  min: 0,
                  max: 1,
                  step: 0.01,
                  onChanged: (v) => genNotifier.updateParams(
                    (p) => p.copyWith(easyCache: p.easyCache.copyWith(reuseThreshold: v)),
                  ),
                ),
                SizedBox(height: tokens.spaceXs),
                SliderField(
                  label: 'Start',
                  value: gen.params.easyCache.startPercent,
                  min: 0,
                  max: 1,
                  step: 0.01,
                  onChanged: (v) => genNotifier.updateParams(
                    (p) => p.copyWith(easyCache: p.easyCache.copyWith(startPercent: v)),
                  ),
                ),
                SizedBox(height: tokens.spaceXs),
                SliderField(
                  label: 'End',
                  value: gen.params.easyCache.endPercent,
                  min: 0,
                  max: 1,
                  step: 0.01,
                  onChanged: (v) => genNotifier.updateParams(
                    (p) => p.copyWith(easyCache: p.easyCache.copyWith(endPercent: v)),
                  ),
                ),
              ],
            ),
          ),
        ] else if (!medium) ...[
          SizedBox(height: tokens.spaceSm),
          SliderField(
            label: 'Prompt Guidance Rescale',
            value: gen.params.cfgRescale,
            min: 0,
            max: 1,
            step: 0.02,
            onChanged: (v) => genNotifier.updateParams((p) => p.copyWith(cfgRescale: v)),
          ),
        ],
      ],
    );
  }
}

class _SeedField extends StatefulWidget {
  final int? seed;
  final int? lastSeed;
  final ValueChanged<int?> onChanged;

  const _SeedField({required this.seed, this.lastSeed, required this.onChanged});

  @override
  State<_SeedField> createState() => _SeedFieldState();
}

class _SeedFieldState extends State<_SeedField> {
  late final TextEditingController _controller;

  @override
  void initState() {
    super.initState();
    _controller = TextEditingController(text: widget.seed?.toString() ?? '');
  }

  @override
  void didUpdateWidget(covariant _SeedField oldWidget) {
    super.didUpdateWidget(oldWidget);
    final nextText = widget.seed?.toString() ?? '';
    if (_controller.text != nextText) {
      _controller.text = nextText;
    }
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final tokens = context.tokens;
    return SizedBox(
      height: tokens.controlHeight,
      child: TextField(
        controller: _controller,
        keyboardType: TextInputType.number,
        style: const TextStyle(
          fontSize: 13,
          fontFeatures: [FontFeature.tabularFigures()],
        ),
        decoration: InputDecoration(
          hintText: 'Random',
          suffixIcon: widget.seed != null
              ? IconButton(
                  tooltip: 'Randomize seed',
                  icon: const Icon(Icons.casino_outlined, size: 15),
                  onPressed: () => widget.onChanged(null),
                )
              : (widget.lastSeed != null
                  ? IconButton(
                      tooltip: 'Use last seed (${widget.lastSeed})',
                      icon: const Icon(Icons.history, size: 15),
                      onPressed: () => widget.onChanged(widget.lastSeed),
                    )
                  : null),
        ),
        onChanged: (raw) {
          final trimmed = raw.trim();
          if (trimmed.isEmpty) {
            widget.onChanged(null);
          } else {
            final parsed = int.tryParse(trimmed);
            if (parsed != null) widget.onChanged(parsed);
          }
        },
      ),
    );
  }
}
