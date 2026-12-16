import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/platform/platform_media.dart';
import '../../core/theme/app_theme.dart';
import '../../core/widgets/app_select.dart';
import '../../core/widgets/compact_widgets.dart';
import '../../data/backup/backup_service.dart';
import '../../data/models/app_models.dart';
import '../../domain/comfy_models.dart';
import '../shared/app_providers.dart';

Future<void> showSettingsDialog(BuildContext context) {
  return showDialog<void>(
    context: context,
    builder: (_) => const _SettingsDialog(),
  );
}

class _SettingsDialog extends ConsumerStatefulWidget {
  const _SettingsDialog();

  @override
  ConsumerState<_SettingsDialog> createState() => _SettingsDialogState();
}

class _SettingsDialogState extends ConsumerState<_SettingsDialog> {
  late final TextEditingController _apiKeyController;
  final TextEditingController _serverController = TextEditingController();
  final TextEditingController _presetController = TextEditingController();
  String _presetTarget = 'novelai:quality';
  StorageUsageInfo? _usage;
  String? _backupMsg;
  String? _version;

  @override
  void initState() {
    super.initState();
    _apiKeyController = TextEditingController(text: ref.read(settingsProvider).apiKey ?? '');
    _loadInfo();
  }

  Future<void> _loadInfo() async {
    final usage = await ref.read(repositoryProvider).storageUsage();
    final ver = await ref.read(updateServiceProvider).currentVersion();
    if (mounted) {
      setState(() {
        _usage = usage;
        _version = ver;
      });
    }
  }

  @override
  void dispose() {
    _apiKeyController.dispose();
    _serverController.dispose();
    _presetController.dispose();
    super.dispose();
  }

  String _formatBytes(int bytes) {
    if (bytes < 1024) return '$bytes B';
    if (bytes < 1024 * 1024) return '${(bytes / 1024).toStringAsFixed(1)} KB';
    if (bytes < 1024 * 1024 * 1024) return '${(bytes / (1024 * 1024)).toStringAsFixed(1)} MB';
    return '${(bytes / (1024 * 1024 * 1024)).toStringAsFixed(2)} GB';
  }

  void _addServer() {
    final normalized = normalizeServerAddress(_serverController.text);
    if (normalized.isEmpty) return;
    final current = ref.read(settingsProvider).comfyAddresses;
    if (!current.contains(normalized)) {
      ref.read(settingsProvider.notifier).update(
            (s) => s.copyWith(comfyAddresses: [...s.comfyAddresses, normalized]),
          );
      ref.read(comfyOptionsProvider.notifier).refresh();
    }
    _serverController.clear();
  }

  void _addCustomPreset() {
    final text = _presetController.text.trim();
    if (text.isEmpty) return;
    ref.read(settingsProvider.notifier).update((s) {
      final cp = s.customPresets;
      return switch (_presetTarget) {
        'novelai:quality' => s.copyWith(
            customPresets: cp.copyWith(novelAiQuality: [...cp.novelAiQuality, text]),
          ),
        'novelai:uc' => s.copyWith(
            customPresets: cp.copyWith(novelAiUc: [...cp.novelAiUc, text]),
          ),
        'comfyui:quality' => s.copyWith(
            customPresets: cp.copyWith(comfyQuality: [...cp.comfyQuality, text]),
          ),
        _ => s.copyWith(
            customPresets: cp.copyWith(comfyUc: [...cp.comfyUc, text]),
          ),
      };
    });
    _presetController.clear();
  }

  Future<void> _exportBackup() async {
    setState(() => _backupMsg = null);
    final json = encodeBackupJson(
      overlays: ref.read(overlaysProvider).overlays,
      promptText: ref.read(promptProvider),
      generationSettings: ref.read(generationSettingsProvider),
      apiKey: ref.read(settingsProvider).apiKey,
    );
    final name = 'nai-ats-backup-${DateTime.now().toIso8601String().substring(0, 10)}.json';
    final ok = await saveTextFileToUserLocation(json, name);
    if (mounted) {
      setState(() => _backupMsg = ok ? 'Backup saved' : 'Cancelled');
    }
  }

  Future<void> _importBackup() async {
    setState(() => _backupMsg = 'Choose a backup file…');
    try {
      final raw = await pickJsonFileContent();
      if (raw == null) {
        if (mounted) setState(() => _backupMsg = null);
        return;
      }
      final currentOverlays = ref.read(overlaysProvider);
      final merged = parseAndMergeBackup(
        rawJson: raw,
        existingOverlays: currentOverlays.overlays,
        currentApiKey: ref.read(settingsProvider).apiKey,
      );
      ref.read(overlaysProvider.notifier).replaceAll(
            OverlayStoreState(overlays: merged.overlays, removedIds: currentOverlays.removedIds),
          );
      ref.read(promptProvider.notifier).setText(merged.promptText);
      ref.read(generationSettingsProvider.notifier).update((_) => merged.generationSettings);
      if (merged.apiKey != null) {
        _apiKeyController.text = merged.apiKey!;
        ref.read(settingsProvider.notifier).update((s) => s.copyWith(apiKey: () => merged.apiKey));
        ref.read(accountProvider.notifier).refresh();
      }
      if (mounted) setState(() => _backupMsg = 'Imported ${merged.addedOverlays} overlays');
    } catch (e) {
      if (mounted) setState(() => _backupMsg = 'Error: $e');
    }
  }

  Future<void> _confirmResetDb() async {
    final confirm = await showDialog<bool>(
      context: context,
      builder: (ctx) => AppDialog(
        title: 'Reset database',
        actions: [
          TextButton(onPressed: () => Navigator.of(ctx).pop(false), child: const Text('Cancel')),
          FilledButton(
            style: FilledButton.styleFrom(
              backgroundColor: Theme.of(ctx).colorScheme.error,
              foregroundColor: Theme.of(ctx).colorScheme.onError,
            ),
            onPressed: () => Navigator.of(ctx).pop(true),
            child: const Text('Delete database'),
          ),
        ],
        child: const Text('This clears all saved generation records in the database. Continue?'),
      ),
    );
    if (confirm == true) {
      await ref.read(repositoryProvider).deleteDatabaseAndReset();
      ref.read(historyProvider.notifier).reload();
      ref.read(galleryProvider.notifier).reload();
      await _loadInfo();
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final tokens = context.tokens;
    final appSettings = ref.watch(settingsProvider);
    final settingsNotifier = ref.read(settingsProvider.notifier);
    final comfyOptions = ref.watch(comfyOptionsProvider);
    final syncState = ref.watch(syncProvider);
    final updateState = ref.watch(updateProvider);

    return AppDialog(
      title: 'Settings',
      maxWidth: 560,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text('NovelAI', style: theme.textTheme.labelLarge?.copyWith(fontWeight: FontWeight.w600)),
          SizedBox(height: tokens.spaceXs),
          Row(
            children: [
              Expanded(
                child: TextField(
                  controller: _apiKeyController,
                  obscureText: true,
                  decoration: const InputDecoration(labelText: 'API Key'),
                  onChanged: (v) {
                    final trimmed = v.trim();
                    settingsNotifier.update((s) => s.copyWith(apiKey: () => trimmed.isEmpty ? null : trimmed));
                  },
                ),
              ),
              SizedBox(width: tokens.spaceSm),
              OutlinedButton(
                onPressed: () => ref.read(accountProvider.notifier).refresh(),
                child: const Text('Verify'),
              ),
            ],
          ),
          SizedBox(height: tokens.spaceSm),
          SwitchListTile.adaptive(
            dense: true,
            contentPadding: EdgeInsets.zero,
            title: const Text('Stream previews'),
            value: appSettings.streamGeneration,
            onChanged: (v) => settingsNotifier.update((s) => s.copyWith(streamGeneration: v)),
          ),
          SwitchListTile.adaptive(
            dense: true,
            contentPadding: EdgeInsets.zero,
            title: const Text('Blur streamed previews'),
            value: appSettings.blurStreamed,
            onChanged: (v) => settingsNotifier.update((s) => s.copyWith(blurStreamed: v)),
          ),
          const Divider(height: 20),

          Text('ComfyUI Servers', style: theme.textTheme.labelLarge?.copyWith(fontWeight: FontWeight.w600)),
          SizedBox(height: tokens.spaceXs),
          Row(
            children: [
              Expanded(
                child: TextField(
                  controller: _serverController,
                  decoration: const InputDecoration(hintText: 'http://127.0.0.1:8188'),
                  onSubmitted: (_) => _addServer(),
                ),
              ),
              SizedBox(width: tokens.spaceSm),
              OutlinedButton(onPressed: _addServer, child: const Text('Add')),
            ],
          ),
          for (final addr in appSettings.comfyAddresses)
            ListTile(
              dense: true,
              contentPadding: EdgeInsets.zero,
              leading: Icon(
                Icons.circle,
                size: 10,
                color: switch (comfyOptions.status[addr]) {
                  ServerStatus.online => Colors.green,
                  ServerStatus.offline => theme.colorScheme.error,
                  _ => theme.colorScheme.onSurfaceVariant,
                },
              ),
              title: Text(addr, style: theme.textTheme.bodySmall),
              trailing: IconButton(
                icon: const Icon(Icons.close, size: 16),
                onPressed: () {
                  settingsNotifier.update(
                    (s) => s.copyWith(
                      comfyAddresses: s.comfyAddresses.where((a) => a != addr).toList(),
                    ),
                  );
                },
              ),
            ),
          const Divider(height: 20),

          Text('Custom Presets', style: theme.textTheme.labelLarge?.copyWith(fontWeight: FontWeight.w600)),
          SizedBox(height: tokens.spaceXs),
          Row(
            children: [
              SizedBox(
                width: 150,
                child: AppSelect<String>(
                  value: _presetTarget,
                  options: const [
                    AppSelectOption(value: 'novelai:quality', label: 'NAI Quality'),
                    AppSelectOption(value: 'novelai:uc', label: 'NAI UC'),
                    AppSelectOption(value: 'comfyui:quality', label: 'Anima Quality'),
                    AppSelectOption(value: 'comfyui:uc', label: 'Anima UC'),
                  ],
                  onChanged: (v) => setState(() => _presetTarget = v),
                ),
              ),
              SizedBox(width: tokens.spaceSm),
              Expanded(
                child: TextField(
                  controller: _presetController,
                  decoration: const InputDecoration(hintText: 'Preset tags…'),
                  onSubmitted: (_) => _addCustomPreset(),
                ),
              ),
              SizedBox(width: tokens.spaceSm),
              OutlinedButton(onPressed: _addCustomPreset, child: const Text('Add')),
            ],
          ),
          const Divider(height: 20),

          Text('LAN Sync', style: theme.textTheme.labelLarge?.copyWith(fontWeight: FontWeight.w600)),
          SwitchListTile.adaptive(
            dense: true,
            contentPadding: EdgeInsets.zero,
            title: const Text('Share & discover devices on local network'),
            value: appSettings.syncEnabled,
            onChanged: (v) {
              settingsNotifier.update((s) => s.copyWith(syncEnabled: v));
              if (v) {
                ref.read(syncProvider.notifier).start();
              } else {
                ref.read(syncProvider.notifier).stop();
              }
            },
          ),
          if (appSettings.syncEnabled) ...[
            SwitchListTile.adaptive(
              dense: true,
              contentPadding: EdgeInsets.zero,
              title: const Text('Auto-import new items from peers'),
              value: appSettings.syncAutoImport,
              onChanged: (v) => settingsNotifier.update((s) => s.copyWith(syncAutoImport: v)),
            ),
            if (syncState.error != null)
              Text(syncState.error!, style: TextStyle(color: theme.colorScheme.error, fontSize: 12)),
            for (final peer in syncState.peers)
              ListTile(
                dense: true,
                contentPadding: EdgeInsets.zero,
                title: Text(peer.name),
                subtitle: Text('${peer.host}:${peer.port}', style: theme.textTheme.labelSmall),
                trailing: OutlinedButton(
                  onPressed: () async {
                    await ref.read(syncProvider.notifier).importFromPeer(peer.id, withChanges: true);
                    if (context.mounted) showAppSnackBar(context, 'Imported updates from ${peer.name}');
                  },
                  child: const Text('Import'),
                ),
              ),
          ],
          const Divider(height: 20),

          Text('Backup & Storage', style: theme.textTheme.labelLarge?.copyWith(fontWeight: FontWeight.w600)),
          SizedBox(height: tokens.spaceXs),
          Wrap(
            spacing: tokens.spaceSm,
            runSpacing: tokens.spaceSm,
            children: [
              OutlinedButton.icon(
                onPressed: _exportBackup,
                icon: const Icon(Icons.upload_file, size: 15),
                label: const Text('Export backup'),
              ),
              OutlinedButton.icon(
                onPressed: _importBackup,
                icon: const Icon(Icons.download, size: 15),
                label: const Text('Import backup'),
              ),
              OutlinedButton.icon(
                onPressed: _confirmResetDb,
                icon: Icon(Icons.delete_forever, size: 15, color: theme.colorScheme.error),
                label: Text('Reset DB', style: TextStyle(color: theme.colorScheme.error)),
              ),
            ],
          ),
          if (_backupMsg != null)
            Padding(
              padding: EdgeInsets.only(top: tokens.spaceXs),
              child: Text(_backupMsg!, style: theme.textTheme.bodySmall),
            ),
          if (_usage != null)
            Padding(
              padding: EdgeInsets.only(top: tokens.spaceXs),
              child: Text(
                'DB: ${_formatBytes(_usage!.database.bytes)} · Settings: ${_formatBytes(_usage!.stores.bytes)} · Images (${_usage!.images.files}): ${_formatBytes(_usage!.images.bytes)}',
                style: theme.textTheme.labelSmall?.copyWith(color: theme.colorScheme.onSurfaceVariant),
              ),
            ),
          const Divider(height: 20),

          Text('Updates', style: theme.textTheme.labelLarge?.copyWith(fontWeight: FontWeight.w600)),
          SwitchListTile.adaptive(
            dense: true,
            contentPadding: EdgeInsets.zero,
            title: const Text('Check for updates automatically'),
            value: appSettings.checkForUpdates,
            onChanged: (v) => settingsNotifier.update((s) => s.copyWith(checkForUpdates: v)),
          ),
          Row(
            children: [
              OutlinedButton(
                onPressed: updateState.checking ? null : () => ref.read(updateProvider.notifier).check(),
                child: Text(updateState.checking ? 'Checking…' : 'Check now'),
              ),
              SizedBox(width: tokens.spaceSm),
              Expanded(
                child: Text(
                  updateState.result ?? (_version != null ? 'Version $_version' : ''),
                  style: theme.textTheme.bodySmall?.copyWith(color: theme.colorScheme.onSurfaceVariant),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
