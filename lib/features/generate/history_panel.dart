import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/platform/platform_media.dart';
import '../../core/theme/app_theme.dart';
import '../shared/app_providers.dart';

class HistoryPanel extends ConsumerWidget {
  const HistoryPanel({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final theme = Theme.of(context);
    final tokens = context.tokens;
    final history = ref.watch(historyProvider);
    final repo = ref.watch(repositoryProvider);
    final isOpen = ref.watch(settingsProvider.select((s) => s.historyOpen));

    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        Container(
          height: 30,
          decoration: BoxDecoration(
            border: Border(top: BorderSide(color: theme.colorScheme.outlineVariant)),
            color: theme.colorScheme.surfaceContainerLow,
          ),
          padding: const EdgeInsets.symmetric(horizontal: 10),
          child: Row(
            children: [
              Text(
                'History',
                style: theme.textTheme.labelMedium?.copyWith(fontWeight: FontWeight.w600),
              ),
              const Spacer(),
              IconButton(
                tooltip: isOpen ? 'Hide history' : 'Show history',
                icon: Icon(
                  isOpen ? Icons.keyboard_arrow_down : Icons.keyboard_arrow_up,
                  size: 16,
                ),
                padding: EdgeInsets.zero,
                constraints: const BoxConstraints(minWidth: 28, minHeight: 28),
                onPressed: () => ref
                    .read(settingsProvider.notifier)
                    .update((s) => s.copyWith(historyOpen: !isOpen)),
              ),
            ],
          ),
        ),
        if (isOpen)
          Container(
            height: 86,
            color: theme.colorScheme.surfaceContainerLow,
            child: history.entries.isEmpty
                ? Center(
                    child: Text(
                      history.loading ? 'Loading…' : 'No generations yet',
                      style: theme.textTheme.bodySmall?.copyWith(color: theme.colorScheme.onSurfaceVariant),
                    ),
                  )
                : NotificationListener<ScrollNotification>(
                    onNotification: (notification) {
                      if (notification.metrics.pixels >= notification.metrics.maxScrollExtent - 160) {
                        ref.read(historyProvider.notifier).loadMore();
                      }
                      return false;
                    },
                    child: ListView.separated(
                      scrollDirection: Axis.horizontal,
                      padding: const EdgeInsets.fromLTRB(8, 4, 8, 8),
                      itemCount: history.entries.length,
                      separatorBuilder: (_, _) => SizedBox(width: tokens.spaceXs),
                      itemBuilder: (_, index) {
                        final entry = history.entries[index];
                        final firstImage = entry.images.firstOrNull;
                        final selected = entry.id == history.selectedEntryId;
                        final provider = firstImage != null
                            ? imageProviderForPath(repo, firstImage.relativePath, cacheWidth: 160)
                            : null;

                        return InkWell(
                          onTap: () => ref.read(historyProvider.notifier).select(entry.id),
                          borderRadius: BorderRadius.circular(tokens.radiusMd),
                          child: Container(
                            width: 72,
                            decoration: BoxDecoration(
                              borderRadius: BorderRadius.circular(tokens.radiusMd),
                              border: Border.all(
                                color: selected
                                    ? theme.colorScheme.primary
                                    : theme.colorScheme.outlineVariant,
                                width: selected ? 2 : 1,
                              ),
                              color: theme.colorScheme.surfaceContainer,
                            ),
                            clipBehavior: Clip.antiAlias,
                            child: Stack(
                              fit: StackFit.expand,
                              children: [
                                if (provider != null)
                                  Image(image: provider, fit: BoxFit.cover)
                                else
                                  const Center(child: Icon(Icons.image_outlined, size: 18)),
                                if (entry.images.length > 1)
                                  Positioned(
                                    right: 3,
                                    bottom: 3,
                                    child: Container(
                                      padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 1),
                                      decoration: BoxDecoration(
                                        color: Colors.black87,
                                        borderRadius: BorderRadius.circular(4),
                                      ),
                                      child: Text(
                                        '${entry.images.length}',
                                        style: const TextStyle(fontSize: 10, color: Colors.white),
                                      ),
                                    ),
                                  ),
                              ],
                            ),
                          ),
                        );
                      },
                    ),
                  ),
          ),
      ],
    );
  }
}
