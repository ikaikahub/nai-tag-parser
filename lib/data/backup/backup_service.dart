import 'dart:convert';

import 'package:uuid/uuid.dart';

import '../../domain/overlay_engine.dart';
import '../../domain/prompt_parser.dart';
import '../models/app_models.dart';

const _uuid = Uuid();

class BackupImportResult {
  final int addedOverlays;
  final List<OverlayItem> overlays;
  final String promptText;
  final GenerationSettingsState generationSettings;
  final String? apiKey;

  const BackupImportResult({
    required this.addedOverlays,
    required this.overlays,
    required this.promptText,
    required this.generationSettings,
    required this.apiKey,
  });
}

String encodeBackupJson({
  required List<OverlayItem> overlays,
  required String promptText,
  required GenerationSettingsState generationSettings,
  required String? apiKey,
}) {
  final payload = {
    'format': 'nai-ats-web',
    'version': 1,
    'favourites': {'chunks': const <String>[], 'prompts': const <dynamic>[]},
    'overlays': overlays.map((o) => o.toJson()).toList(),
    'prompt': promptText,
    'generationSettings': generationSettings.toJson(),
    'apiKey': apiKey,
  };
  return const JsonEncoder.withIndent('  ').convert(payload);
}

BackupImportResult parseAndMergeBackup({
  required String rawJson,
  required List<OverlayItem> existingOverlays,
  required String? currentApiKey,
}) {
  final decoded = jsonDecode(rawJson);
  if (decoded is! Map<String, dynamic> || decoded['format'] != 'nai-ats-web') {
    throw const FormatException('Not a Bocchi Tagger / NAI ATS backup file');
  }

  var nextOverlays = [...existingOverlays];
  final initialCount = nextOverlays.length;

  final favourites = decoded['favourites'] as Map<String, dynamic>?;
  final rawChunks = (favourites?['chunks'] as List<dynamic>? ?? const []).cast<String>();
  for (final rawChunk in rawChunks) {
    final text = fromOldSyntax(rawChunk).trim().replaceAll(RegExp(r'\n\s*\n'), '\n');
    if (text.isEmpty || nextOverlays.any((o) => o.text == text)) continue;
    nextOverlays.add(OverlayItem(
      id: _uuid.v4(),
      name: uniqueOverlayName(nextOverlays, 'Unnamed'),
      text: text,
      kind: OverlayKind.tags,
      lastUsed: DateTime.now().millisecondsSinceEpoch,
    ));
  }

  final rawOverlays = decoded['overlays'] as List<dynamic>? ?? const [];
  final incoming = rawOverlays.whereType<Map<String, dynamic>>().map(OverlayItem.fromJson).toList();
  final additions = overlayAdditions(incoming, nextOverlays);
  for (final item in additions) {
    nextOverlays.add(item.copyWith(
      id: item.id.isNotEmpty ? item.id : _uuid.v4(),
      name: uniqueOverlayName(nextOverlays, item.name),
    ));
  }

  var promptText = fromOldSyntax(decoded['prompt'] as String? ?? '');
  promptText = withSavedCharacterTags(promptText, nextOverlays);
  final stripped = stripLegacyLoraTags(promptText);
  promptText = stripped.text;

  var genSettings = GenerationSettingsState.fromJson(
    decoded['generationSettings'] as Map<String, dynamic>? ?? const {},
  );
  if (stripped.loras.isNotEmpty) {
    final existingKeys = genSettings.loras.map((l) => l.file.toLowerCase()).toSet();
    final merged = [...genSettings.loras];
    for (final legacy in stripped.loras) {
      if (!existingKeys.any((k) => k.contains(legacy.name.toLowerCase()))) {
        merged.add(LoraChoice(file: legacy.name, strength: legacy.strength));
      }
    }
    genSettings = genSettings.copyWith(loras: merged);
  }

  final incomingKey = decoded['apiKey'] as String?;
  final apiKey = (incomingKey != null && incomingKey.isNotEmpty) ? incomingKey : currentApiKey;

  return BackupImportResult(
    addedOverlays: nextOverlays.length - initialCount,
    overlays: nextOverlays,
    promptText: promptText,
    generationSettings: genSettings,
    apiKey: apiKey,
  );
}
