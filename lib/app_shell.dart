import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'core/theme/app_theme.dart';
import 'core/widgets/compact_widgets.dart';
import 'domain/comfy_models.dart';
import 'features/gallery/gallery_page.dart';
import 'features/generate/generate_page.dart';
import 'features/settings/help_dialog.dart';
import 'features/settings/settings_dialog.dart';
import 'features/shared/app_providers.dart';
import 'features/suggest/suggest_page.dart';

class AppShell extends ConsumerStatefulWidget {
  const AppShell({super.key});

  @override
  ConsumerState<AppShell> createState() => _AppShellState();
}

class _AppShellState extends ConsumerState<AppShell> with WidgetsBindingObserver {
  bool _promptedKey = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    Future.microtask(_bootstrapRuntime);
  }

  Future<void> _bootstrapRuntime() async {
    ref.read(accountProvider.notifier).refresh();
    ref.read(syncProvider.notifier).initAndBind();
    if (ref.read(settingsProvider).checkForUpdates) {
      ref.read(updateProvider.notifier).check();
    }
    if (!_promptedKey) {
      _promptedKey = true;
      final settings = ref.read(settingsProvider);
      final model = ref.read(generationSettingsProvider).model;
      if ((settings.apiKey == null || settings.apiKey!.isEmpty) && comfyModel(model) == null) {
        if (mounted) _showApiKeyOnboarding();
      }
    }
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed && ref.read(settingsProvider).checkForUpdates) {
      ref.read(updateProvider.notifier).check(onlyIfStale: true);
    }
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  Future<void> _showApiKeyOnboarding() async {
    final controller = TextEditingController();
    final key = await showDialog<String>(
      context: context,
      builder: (ctx) => AppDialog(
        title: 'NovelAI API Key',
        actions: [
          TextButton(onPressed: () => Navigator.of(ctx).pop(), child: const Text('Later')),
          FilledButton(
            onPressed: () => Navigator.of(ctx).pop(controller.text.trim()),
            child: const Text('Save'),
          ),
        ],
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            const Text('Enter your NovelAI API key to generate, or switch to a ComfyUI model.'),
            const SizedBox(height: 10),
            TextField(
              controller: controller,
              obscureText: true,
              autofocus: true,
              decoration: const InputDecoration(labelText: 'API Key'),
              onSubmitted: (v) => Navigator.of(ctx).pop(v.trim()),
            ),
          ],
        ),
      ),
    );
    controller.dispose();
    if (key != null && key.isNotEmpty) {
      ref.read(settingsProvider.notifier).update((s) => s.copyWith(apiKey: () => key));
      ref.read(accountProvider.notifier).refresh();
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final tokens = context.tokens;
    final activeTab = ref.watch(activeTabIndexProvider);
    final account = ref.watch(accountProvider);
    final updateState = ref.watch(updateProvider);
    final isDesktop = MediaQuery.sizeOf(context).width >= 768;

    const destinations = [
      (label: 'Generate', icon: Icons.brush_outlined, activeIcon: Icons.brush),
      (label: 'Gallery', icon: Icons.photo_library_outlined, activeIcon: Icons.photo_library),
      (label: 'Suggest', icon: Icons.manage_search_outlined, activeIcon: Icons.manage_search),
    ];

    return Scaffold(
      appBar: PreferredSize(
        preferredSize: const Size.fromHeight(44),
        child: Container(
          decoration: BoxDecoration(
            color: theme.colorScheme.surfaceContainerLow,
            border: Border(bottom: BorderSide(color: theme.colorScheme.outlineVariant)),
          ),
          padding: const EdgeInsets.symmetric(horizontal: 10),
          child: SafeArea(
            bottom: false,
            child: Row(
              children: [
                ClipRRect(
                  borderRadius: BorderRadius.circular(tokens.radiusSm),
                  child: Image.asset('assets/icon.png', width: 22, height: 22),
                ),
                if (isDesktop) ...[
                  SizedBox(width: tokens.spaceSm),
                  Text(
                    'Bocchi Tagger',
                    style: theme.textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w600),
                  ),
                  SizedBox(width: tokens.spaceMd),
                  Expanded(
                    child: SingleChildScrollView(
                      scrollDirection: Axis.horizontal,
                      child: Row(
                        children: [
                          for (var i = 0; i < destinations.length; i++)
                            _TopTabButton(
                              label: destinations[i].label,
                              icon: activeTab == i ? destinations[i].activeIcon : destinations[i].icon,
                              active: activeTab == i,
                              onTap: () => ref.read(activeTabIndexProvider.notifier).setTab(i),
                            ),
                        ],
                      ),
                    ),
                  ),
                ] else
                  const Spacer(),
                if (account != null && isDesktop) ...[
                  Tooltip(
                    message: 'Opus generations left',
                    child: Text(
                      '${account.opusPercentage.round()}%',
                      style: theme.textTheme.bodySmall?.copyWith(color: theme.colorScheme.onSurfaceVariant),
                    ),
                  ),
                  SizedBox(width: tokens.spaceMd),
                  Text(
                    '${account.totalAnlas} Anlas',
                    style: theme.textTheme.bodySmall?.copyWith(fontWeight: FontWeight.w600),
                  ),
                  SizedBox(width: tokens.spaceSm),
                ],
                IconButton(
                  tooltip: 'Help',
                  icon: const Icon(Icons.help_outline, size: 18),
                  onPressed: () => showHelpDialog(context),
                ),
                IconButton(
                  tooltip: 'Settings',
                  icon: const Icon(Icons.settings_outlined, size: 18),
                  onPressed: () => showSettingsDialog(context),
                ),
              ],
            ),
          ),
        ),
      ),
      body: Stack(
        children: [
          IndexedStack(
            index: activeTab,
            children: const [
              GeneratePage(),
              GalleryPage(),
              SuggestPage(),
            ],
          ),
          if (updateState.available != null)
            Positioned(
              left: 0,
              right: 0,
              bottom: 12,
              child: Center(
                child: Material(
                  elevation: 6,
                  color: theme.colorScheme.surfaceContainerHigh,
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(tokens.radiusLg),
                    side: BorderSide(color: theme.colorScheme.outlineVariant),
                  ),
                  child: Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Text(
                          updateState.installing
                              ? 'Updating to ${updateState.available!.tag}…'
                              : '${updateState.available!.tag} is available',
                          style: theme.textTheme.bodySmall,
                        ),
                        SizedBox(width: tokens.spaceSm),
                        FilledButton(
                          onPressed: updateState.installing
                              ? null
                              : () => ref.read(updateProvider.notifier).install(),
                          child: const Text('Update'),
                        ),
                        IconButton(
                          tooltip: 'Dismiss',
                          icon: const Icon(Icons.close, size: 16),
                          onPressed: updateState.installing
                              ? null
                              : () => ref.read(updateProvider.notifier).dismiss(),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ),
        ],
      ),
      bottomNavigationBar: isDesktop
          ? null
          : NavigationBar(
              selectedIndex: activeTab,
              onDestinationSelected: (idx) => ref.read(activeTabIndexProvider.notifier).setTab(idx),
              destinations: [
                for (final d in destinations)
                  NavigationDestination(
                    icon: Icon(d.icon, size: 20),
                    selectedIcon: Icon(d.activeIcon, size: 20),
                    label: d.label,
                  ),
              ],
            ),
    );
  }
}

class _TopTabButton extends StatelessWidget {
  final String label;
  final IconData icon;
  final bool active;
  final VoidCallback onTap;

  const _TopTabButton({
    required this.label,
    required this.icon,
    required this.active,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return InkWell(
      onTap: onTap,
      child: Container(
        height: 44,
        padding: const EdgeInsets.symmetric(horizontal: 12),
        decoration: BoxDecoration(
          border: Border(
            bottom: BorderSide(
              color: active ? theme.colorScheme.primary : Colors.transparent,
              width: 2,
            ),
          ),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(
              icon,
              size: 16,
              color: active ? theme.colorScheme.primary : theme.colorScheme.onSurfaceVariant,
            ),
            const SizedBox(width: 6),
            Text(
              label,
              style: theme.textTheme.labelLarge?.copyWith(
                color: active ? theme.colorScheme.primary : theme.colorScheme.onSurfaceVariant,
                fontWeight: active ? FontWeight.w600 : FontWeight.w500,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
