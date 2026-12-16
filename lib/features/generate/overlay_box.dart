import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/theme/app_theme.dart';
import '../../core/widgets/compact_widgets.dart';
import '../../domain/comfy_models.dart';
import '../../domain/overlay_engine.dart';
import '../../domain/prompt_parser.dart';
import '../shared/app_providers.dart';
import 'overlay_form_dialog.dart';

class OverlayBox extends ConsumerStatefulWidget {
  const OverlayBox({super.key});

  @override
  ConsumerState<OverlayBox> createState() => _OverlayBoxState();
}

class _OverlayBoxState extends ConsumerState<OverlayBox> {
  double? _dragHeight;

  void _toggleOverlay(PreparedOverlayItem item) {
    final promptText = ref.read(promptProvider);
    final overlays = ref.read(overlaysProvider).overlays;
    final overlay = item.overlay;
    final turnOn = !item.on;

    ref.read(overlaysProvider.notifier).touchOverlay(overlay.id);
    final nextText = switch (overlay.kind) {
      OverlayKind.character => toggleCharacterOverlay(promptText, overlay, overlays, turnOn),
      OverlayKind.tags => toggleTagsOverlay(promptText, overlay, overlays, turnOn),
      OverlayKind.template => pickTemplateOverlay(promptText, turnOn ? overlay : null, overlays),
    };
    ref.read(promptProvider.notifier).setText(nextText);
  }

  Future<void> _confirmDelete(OverlayItem overlay) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AppDialog(
        title: 'Delete overlay',
        actions: [
          TextButton(onPressed: () => Navigator.of(ctx).pop(false), child: const Text('Cancel')),
          FilledButton(
            style: FilledButton.styleFrom(
              backgroundColor: Theme.of(ctx).colorScheme.error,
              foregroundColor: Theme.of(ctx).colorScheme.onError,
            ),
            onPressed: () => Navigator.of(ctx).pop(true),
            child: const Text('Delete'),
          ),
        ],
        child: Text('Delete "${overlay.name}"? Any copies in the prompt stay as plain text.'),
      ),
    );
    if (confirmed == true) {
      ref.read(overlaysProvider.notifier).removeOverlay(overlay);
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final tokens = context.tokens;
    final items = ref.watch(preparedOverlaysProvider);
    final double savedHeight = ref.watch(settingsProvider.select((s) => s.overlayListHeight));
    final double listHeight = _dragHeight ?? savedHeight;
    final promptText = ref.watch(promptProvider);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (items.isNotEmpty) ...[
          ConstrainedBox(
            constraints: BoxConstraints(
              minHeight: 36,
              maxHeight: listHeight.clamp(48.0, 420.0),
            ),
            child: SingleChildScrollView(
              child: Wrap(
                spacing: tokens.spaceXs,
                runSpacing: tokens.spaceXs,
                children: [
                  for (final item in items)
                    _OverlayChip(
                      item: item,
                      onToggle: () => _toggleOverlay(item),
                      onEdit: () => showOverlayFormDialog(context, editing: item.overlay),
                      onUpdateFromPrompt: item.changes != null &&
                              (item.changes!.added > 0 || item.changes!.removed > 0)
                          ? () => ref
                              .read(overlaysProvider.notifier)
                              .updateFromPrompt(item.overlay, promptText)
                          : null,
                      onDelete: () => _confirmDelete(item.overlay),
                    ),
                ],
              ),
            ),
          ),
          MouseRegion(
            cursor: SystemMouseCursors.resizeUpDown,
            child: GestureDetector(
              behavior: HitTestBehavior.opaque,
              onVerticalDragUpdate: (details) {
                setState(() {
                  _dragHeight = ((_dragHeight ?? listHeight) + details.delta.dy).clamp(48.0, 420.0);
                });
              },
              onVerticalDragEnd: (_) {
                if (_dragHeight != null) {
                  final next = _dragHeight!;
                  setState(() => _dragHeight = null);
                  ref.read(settingsProvider.notifier).update((s) => s.copyWith(overlayListHeight: next));
                }
              },
              child: SizedBox(
                height: 10,
                child: Center(
                  child: Container(
                    width: 36,
                    height: 3,
                    decoration: BoxDecoration(
                      color: theme.colorScheme.outlineVariant,
                      borderRadius: BorderRadius.circular(2),
                    ),
                  ),
                ),
              ),
            ),
          ),
          SizedBox(height: tokens.spaceXs),
        ],
        Align(
          alignment: Alignment.centerLeft,
          child: OutlinedButton.icon(
            style: OutlinedButton.styleFrom(
              minimumSize: const Size(0, 28),
              maximumSize: const Size(double.infinity, 28),
              padding: const EdgeInsets.symmetric(horizontal: 10),
              textStyle: const TextStyle(fontSize: 12, fontWeight: FontWeight.w500),
            ),
            onPressed: () => showOverlayFormDialog(context),
            icon: const Icon(Icons.add, size: 14),
            label: const Text('Add overlay'),
          ),
        ),
      ],
    );
  }
}

class _OverlayChip extends StatelessWidget {
  final PreparedOverlayItem item;
  final VoidCallback onToggle;
  final VoidCallback onEdit;
  final VoidCallback? onUpdateFromPrompt;
  final VoidCallback onDelete;

  const _OverlayChip({
    required this.item,
    required this.onToggle,
    required this.onEdit,
    this.onUpdateFromPrompt,
    required this.onDelete,
  });

  IconData _iconFor(OverlayItem overlay) {
    switch (overlay.kind) {
      case OverlayKind.template:
        return Icons.dashboard_outlined;
      case OverlayKind.tags:
        return Icons.sell_outlined;
      case OverlayKind.character:
        return switch (overlay.gender) {
          Gender.female => Icons.female,
          Gender.male => Icons.male,
          _ => Icons.transgender,
        };
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final tokens = context.tokens;
    final overlay = item.overlay;
    final changes = item.changes;
    final hasDiff = changes != null && (changes.added > 0 || changes.removed > 0);

    return ContextActionRegion(
      onTap: onToggle,
      actions: [
        ContextActionItem(icon: Icons.edit_outlined, label: 'Edit', onSelected: onEdit),
        if (onUpdateFromPrompt != null)
          ContextActionItem(
            icon: Icons.sync,
            label: 'Update from prompt',
            onSelected: onUpdateFromPrompt!,
          ),
        ContextActionItem(
          icon: Icons.delete_outline,
          label: 'Delete',
          destructive: true,
          onSelected: onDelete,
        ),
      ],
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 120),
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
        decoration: BoxDecoration(
          color: item.on ? theme.colorScheme.primaryContainer : theme.colorScheme.surfaceContainer,
          borderRadius: BorderRadius.circular(tokens.radiusMd),
          border: Border.all(
            color: item.on ? theme.colorScheme.primary : theme.colorScheme.outlineVariant,
          ),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(
              _iconFor(overlay),
              size: 13,
              color: item.on ? theme.colorScheme.onPrimaryContainer : theme.colorScheme.onSurfaceVariant,
            ),
            const SizedBox(width: 5),
            Text(
              overlay.name,
              style: TextStyle(
                fontSize: 12,
                color: item.on ? theme.colorScheme.onPrimaryContainer : theme.colorScheme.onSurface,
                fontWeight: item.on ? FontWeight.w600 : FontWeight.w500,
              ),
            ),
            if (overlay.lora != null) ...[
              const SizedBox(width: 4),
              Tooltip(
                message: 'LoRA: ${loraName(fileBaseName(overlay.lora!.file))} (${overlay.lora!.strength})',
                child: Icon(
                  Icons.auto_awesome,
                  size: 12,
                  color: item.on ? theme.colorScheme.primary : theme.colorScheme.onSurfaceVariant,
                ),
              ),
            ],
            if (hasDiff) ...[
              const SizedBox(width: 6),
              InkWell(
                onTap: onUpdateFromPrompt,
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 1),
                  decoration: BoxDecoration(
                    color: theme.colorScheme.tertiaryContainer,
                    borderRadius: BorderRadius.circular(tokens.radiusSm),
                  ),
                  child: Text(
                    [
                      if (changes.added > 0) '+${changes.added}',
                      if (changes.removed > 0) '-${changes.removed}',
                    ].join('/'),
                    style: TextStyle(
                      color: theme.colorScheme.onTertiaryContainer,
                      fontSize: 10,
                    ),
                  ),
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}
