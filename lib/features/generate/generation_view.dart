import 'dart:convert';
import 'dart:typed_data';
import 'dart:ui' as ui;

import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/platform/platform_media.dart';
import '../../core/theme/app_theme.dart';
import '../../core/widgets/compact_widgets.dart';
import '../../data/models/app_models.dart';
import '../../domain/comfy_models.dart';
import '../../domain/presets.dart';
import '../shared/app_providers.dart';

class GenerationView extends ConsumerWidget {
  const GenerationView({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final theme = Theme.of(context);
    final tokens = context.tokens;
    final jobs = ref.watch(generationJobsProvider);
    final history = ref.watch(historyProvider);
    final appSettings = ref.watch(settingsProvider);
    final repo = ref.watch(repositoryProvider);

    HistoryEntryItem? selectedEntry;
    if (history.selectedEntryId != null) {
      for (final e in history.entries) {
        if (e.id == history.selectedEntryId) {
          selectedEntry = e;
          break;
        }
      }
    }
    selectedEntry ??= history.entries.firstOrNull;

    if (jobs.isEmpty && selectedEntry == null) {
      return Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(Icons.auto_awesome_outlined, size: 42, color: theme.colorScheme.onSurfaceVariant),
            SizedBox(height: tokens.spaceSm),
            Text(
              'Ready to generate',
              style: theme.textTheme.titleMedium?.copyWith(color: theme.colorScheme.onSurfaceVariant),
            ),
            SizedBox(height: tokens.spaceXs),
            Text(
              'Write a prompt on the left and press Generate.',
              style: theme.textTheme.bodySmall?.copyWith(color: theme.colorScheme.onSurfaceVariant),
            ),
          ],
        ),
      );
    }

    return LayoutBuilder(
      builder: (context, constraints) {
        final cards = <Widget>[];

        for (final job in jobs.reversed) {
          for (var i = 0; i < job.previews.length; i++) {
            cards.add(
              _ActivePreviewTile(
                job: job,
                previewBytes: job.previews[i],
                blur: appSettings.blurStreamed,
                maxWidth: constraints.maxWidth,
                maxHeight: constraints.maxHeight,
              ),
            );
          }
        }

        if (selectedEntry != null) {
          for (final img in selectedEntry.images) {
            cards.add(
              _HistoryImageTile(
                entry: selectedEntry,
                image: img,
                provider: imageProviderForPath(repo, img.relativePath),
                maxWidth: constraints.maxWidth,
                maxHeight: constraints.maxHeight,
              ),
            );
          }
        }

        if (cards.length == 1) {
          return Center(
            child: Padding(
              padding: EdgeInsets.all(tokens.spaceSm),
              child: cards.first,
            ),
          );
        }

        return SingleChildScrollView(
          padding: EdgeInsets.all(tokens.spaceSm),
          child: Center(
            child: Wrap(
              spacing: tokens.spaceSm,
              runSpacing: tokens.spaceSm,
              alignment: WrapAlignment.center,
              children: [
                for (final card in cards)
                  SizedBox(
                    width: (constraints.maxWidth / 2 - 20).clamp(240.0, 520.0),
                    height: (constraints.maxHeight * 0.72).clamp(260.0, 620.0),
                    child: card,
                  ),
              ],
            ),
          ),
        );
      },
    );
  }
}

class _ActivePreviewTile extends StatelessWidget {
  final ActiveJobState job;
  final Uint8List? previewBytes;
  final bool blur;
  final double maxWidth;
  final double maxHeight;

  const _ActivePreviewTile({
    required this.job,
    required this.previewBytes,
    required this.blur,
    required this.maxWidth,
    required this.maxHeight,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final tokens = context.tokens;
    final aspect = job.size.width / job.size.height;
    final progressValue =
        job.step != null && job.totalSteps > 0 ? (job.step! / job.totalSteps).clamp(0.0, 1.0) : null;

    return AspectRatio(
      aspectRatio: aspect,
      child: Container(
        decoration: BoxDecoration(
          color: theme.colorScheme.surfaceContainer,
          borderRadius: BorderRadius.circular(tokens.radiusLg),
          border: Border.all(color: theme.colorScheme.outlineVariant),
        ),
        clipBehavior: Clip.antiAlias,
        child: Stack(
          fit: StackFit.expand,
          children: [
            if (previewBytes != null)
              ImageFiltered(
                imageFilter: blur
                    ? ui.ImageFilter.blur(sigmaX: 10, sigmaY: 10)
                    : ui.ImageFilter.blur(sigmaX: 0, sigmaY: 0),
                child: Image.memory(previewBytes!, fit: BoxFit.contain, gaplessPlayback: true),
              ),
            Center(
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                decoration: BoxDecoration(
                  color: theme.colorScheme.surface.withValues(alpha: 0.85),
                  borderRadius: BorderRadius.circular(tokens.radiusMd),
                  border: Border.all(color: theme.colorScheme.outlineVariant),
                ),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(
                      job.step != null ? '${job.stage} (${job.step}/${job.totalSteps})' : job.stage,
                      style: theme.textTheme.labelMedium,
                    ),
                    const SizedBox(height: 6),
                    SizedBox(
                      width: 140,
                      child: LinearProgressIndicator(value: progressValue),
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _HistoryImageTile extends ConsumerStatefulWidget {
  final HistoryEntryItem entry;
  final GenerationImageItem image;
  final ImageProvider? provider;
  final double maxWidth;
  final double maxHeight;

  const _HistoryImageTile({
    required this.entry,
    required this.image,
    required this.provider,
    required this.maxWidth,
    required this.maxHeight,
  });

  @override
  ConsumerState<_HistoryImageTile> createState() => _HistoryImageTileState();
}

class _HistoryImageTileState extends ConsumerState<_HistoryImageTile> {
  final TransformationController _transform = TransformationController();
  bool _hovered = false;

  @override
  void didUpdateWidget(covariant _HistoryImageTile oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.image.id != widget.image.id) {
      _transform.value = Matrix4.identity();
    }
  }

  @override
  void dispose() {
    _transform.dispose();
    super.dispose();
  }

  Future<void> _copy() async {
    final bytes = await ref.read(repositoryProvider).readImageBytes(widget.image.relativePath);
    if (bytes == null || !mounted) return;
    final ext = widget.image.relativePath.split('.').last;
    final ok = await copyImageBytesToClipboard(bytes, ext);
    if (mounted) {
      showAppSnackBar(context, ok ? 'Copied image to clipboard' : 'Clipboard copy not supported here');
    }
  }

  Future<void> _save() async {
    final bytes = await ref.read(repositoryProvider).readImageBytes(widget.image.relativePath);
    if (bytes == null || !mounted) return;
    final fileName = widget.image.relativePath.split('/').last;
    final ok = await saveImageBytesToUserLocation(bytes, fileName);
    if (mounted && ok) showAppSnackBar(context, 'Saved $fileName');
  }

  Future<void> _showDetails() async {
    final details = await ref.read(repositoryProvider).getGenerationDetails(widget.entry.id);
    if (!mounted || details == null) return;
    final record = details.record;
    final isComfy = record['backend'] == 'comfyui';
    final infoSummary = _formatRecordInfo(record, widget.image.seed);
    final texts = isComfy
        ? [
            (label: 'Prompt', text: record['prompt'] as String? ?? ''),
            (label: 'Negative prompt', text: record['negative'] as String? ?? ''),
          ]
        : [
            (label: 'Prompt', text: record['input'] as String? ?? ''),
            (
              label: 'Negative prompt',
              text: ((record['parameters'] as Map<String, dynamic>?)?['negative_prompt'] as String?) ?? '',
            ),
          ];

    await showDialog<void>(
      context: context,
      builder: (ctx) => AppDialog(
        title: 'Generation details',
        maxWidth: 520,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(infoSummary, style: Theme.of(ctx).textTheme.bodySmall),
            if (details.seconds != null)
              Padding(
                padding: const EdgeInsets.only(top: 4),
                child: Text(
                  'Took ${details.seconds!.toStringAsFixed(1)}s',
                  style: Theme.of(ctx).textTheme.labelSmall,
                ),
              ),
            const SizedBox(height: 10),
            for (final block in texts)
              if (block.text.isNotEmpty) ...[
                Text(block.label, style: Theme.of(ctx).textTheme.labelMedium),
                const SizedBox(height: 4),
                SelectableText(block.text, style: Theme.of(ctx).textTheme.bodySmall),
                const SizedBox(height: 10),
              ],
            ExpansionTile(
              dense: true,
              title: const Text('Raw JSON'),
              children: [
                SelectableText(
                  const JsonEncoder.withIndent('  ').convert(record),
                  style: Theme.of(ctx).textTheme.bodySmall?.copyWith(fontFamily: 'monospace', fontSize: 11),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  String _formatRecordInfo(Map<String, dynamic> record, int seed) {
    if (record['backend'] == 'comfyui') {
      final wf = record['workflow'] as Map<String, dynamic>? ?? const {};
      final sampler = wf.values
              .whereType<Map<String, dynamic>>()
              .firstWhere((n) => n['class_type'] == 'KSampler', orElse: () => const {})['inputs']
          as Map<String, dynamic>?;
      final latent = wf.values
              .whereType<Map<String, dynamic>>()
              .firstWhere((n) => n['class_type'] == 'EmptyLatentImage', orElse: () => const {})['inputs']
          as Map<String, dynamic>?;
      final file = workflowModelFile(wf);
      final label = file != null ? (comfyModel(file)?.label ?? fileBaseName(file)) : 'ComfyUI';
      return '$label · ${latent?['width']}×${latent?['height']} · ${sampler?['steps']} steps · CFG ${sampler?['cfg']} · ${sampler?['sampler_name']} · seed $seed';
    }
    final p = record['parameters'] as Map<String, dynamic>? ?? const {};
    final label = novelAiLabel(record['model'] as String? ?? '');
    return '$label · ${p['width']}×${p['height']} · ${p['steps']} steps · CFG ${p['scale']} · ${p['sampler']} · seed $seed';
  }

  Future<void> _restore({required bool withSettings, required bool withSeed}) async {
    ref.read(promptProvider.notifier).setText(widget.entry.promptText);
    if (withSettings) {
      final details = await ref.read(repositoryProvider).getGenerationDetails(widget.entry.id);
      if (details != null) {
        ref.read(generationSettingsProvider.notifier).restoreFromRecord(
              details.record,
              withSeed: withSeed,
              imageSeed: widget.image.seed,
            );
      }
    }
    if (mounted) {
      showAppSnackBar(
        context,
        withSeed ? 'Restored prompt, settings, and seed' : (withSettings ? 'Restored prompt & settings' : 'Restored prompt'),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final tokens = context.tokens;

    return MouseRegion(
      onEnter: (_) => setState(() => _hovered = true),
      onExit: (_) => setState(() => _hovered = false),
      child: ContextActionRegion(
        actions: [
          ContextActionItem(
            icon: widget.image.favourite ? Icons.favorite : Icons.favorite_border,
            label: widget.image.favourite ? 'Unfavourite' : 'Favourite',
            onSelected: () =>
                ref.read(historyProvider.notifier).setFavourite(widget.image.id, !widget.image.favourite),
          ),
          ContextActionItem(icon: Icons.copy, label: 'Copy image', onSelected: _copy),
          ContextActionItem(icon: Icons.save_alt, label: 'Save image', onSelected: _save),
          ContextActionItem(
            icon: Icons.text_fields,
            label: 'Use prompt',
            onSelected: () => _restore(withSettings: false, withSeed: false),
          ),
          ContextActionItem(
            icon: Icons.tune,
            label: 'Use prompt + settings',
            onSelected: () => _restore(withSettings: true, withSeed: false),
          ),
          ContextActionItem(
            icon: Icons.casino_outlined,
            label: 'Use prompt + seed',
            onSelected: () => _restore(withSettings: true, withSeed: true),
          ),
          ContextActionItem(icon: Icons.info_outline, label: 'Details', onSelected: _showDetails),
        ],
        child: Container(
          decoration: BoxDecoration(
            color: theme.colorScheme.surfaceContainerLowest,
            borderRadius: BorderRadius.circular(tokens.radiusLg),
            border: Border.all(color: theme.colorScheme.outlineVariant),
          ),
          clipBehavior: Clip.antiAlias,
          child: Stack(
            fit: StackFit.expand,
            children: [
              InteractiveViewer(
                transformationController: _transform,
                minScale: 1,
                maxScale: 8,
                child: widget.provider != null
                    ? Image(image: widget.provider!, fit: BoxFit.contain)
                    : const Center(child: Icon(Icons.broken_image_outlined)),
              ),
              if (_hovered || widget.image.favourite || isMobilePlatform)
                Positioned(
                  top: 6,
                  right: 6,
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      _OverlayIconBtn(
                        icon: widget.image.favourite ? Icons.favorite : Icons.favorite_border,
                        color: widget.image.favourite ? theme.colorScheme.primary : Colors.white,
                        tooltip: 'Toggle favourite',
                        onPressed: () => ref
                            .read(historyProvider.notifier)
                            .setFavourite(widget.image.id, !widget.image.favourite),
                      ),
                      const SizedBox(width: 4),
                      _OverlayIconBtn(
                        icon: Icons.info_outline,
                        color: Colors.white,
                        tooltip: 'Details',
                        onPressed: _showDetails,
                      ),
                    ],
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}

class _OverlayIconBtn extends StatelessWidget {
  final IconData icon;
  final Color color;
  final String tooltip;
  final VoidCallback onPressed;

  const _OverlayIconBtn({
    required this.icon,
    required this.color,
    required this.tooltip,
    required this.onPressed,
  });

  @override
  Widget build(BuildContext context) {
    return Material(
      color: Colors.black54,
      borderRadius: BorderRadius.circular(6),
      child: IconButton(
        tooltip: tooltip,
        icon: Icon(icon, size: 17, color: color),
        onPressed: onPressed,
      ),
    );
  }
}
