import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:path/path.dart' as p;
import 'package:path_provider/path_provider.dart';
import 'package:sqlite3/sqlite3.dart';
import 'package:uuid/uuid.dart';

import '../../domain/overlay_engine.dart';
import '../../domain/prompt_parser.dart';
import '../../domain/resolution.dart';
import '../../domain/tags.dart';
import '../models/app_models.dart';
import 'app_repository.dart';

const String _tauriAppIdentifier = 'com.j.nai-advanced-tag-manager';
const String _dbFileName = 'nai_ats.db';
const _uuid = Uuid();

AppRepository createPlatformRepository() => IoAppRepository();

class IoAppRepository implements AppRepository {
  late final Directory _dataDir;
  late final Database _db;
  bool _staleCacheCleared = false;

  Future<Directory> _resolveDataDirectory() async {
    if (Platform.isWindows) {
      final appData = Platform.environment['APPDATA'];
      if (appData != null && appData.isNotEmpty) {
        return Directory(p.join(appData, _tauriAppIdentifier));
      }
    } else if (Platform.isLinux) {
      final xdg = Platform.environment['XDG_DATA_HOME'];
      final home = Platform.environment['HOME'];
      final base = (xdg != null && xdg.isNotEmpty)
          ? xdg
          : (home != null && home.isNotEmpty ? p.join(home, '.local', 'share') : null);
      if (base != null) {
        return Directory(p.join(base, _tauriAppIdentifier));
      }
    }
    return getApplicationSupportDirectory();
  }

  Future<void> _migrateAndroidLegacyDbIfNeeded() async {
    if (!Platform.isAndroid) return;
    final targetDb = File(p.join(_dataDir.path, _dbFileName));
    if (await targetDb.exists()) return;
    // Tauri's Android SQL plugin could place sqlite DB under ../databases/
    final legacyDb = File(p.join(_dataDir.parent.path, 'databases', _dbFileName));
    if (await legacyDb.exists()) {
      await legacyDb.copy(targetDb.path);
      for (final suffix in ['-wal', '-shm']) {
        final aux = File('${legacyDb.path}$suffix');
        if (await aux.exists()) await aux.copy('${targetDb.path}$suffix');
      }
    }
  }

  void _ensureSchema() {
    _db.execute('PRAGMA foreign_keys = ON;');
    _db.execute('PRAGMA journal_mode = WAL;');
    _db.execute('''
      CREATE TABLE IF NOT EXISTS tags (
        id INTEGER PRIMARY KEY,
        value TEXT NOT NULL UNIQUE
      );

      CREATE TABLE IF NOT EXISTS images (
        id INTEGER PRIMARY KEY,
        relative_path TEXT NOT NULL,
        seed INTEGER NOT NULL,
        favourite INTEGER NOT NULL DEFAULT 0 CHECK (favourite IN (0, 1))
      );

      CREATE TABLE IF NOT EXISTS generations (
        id INTEGER PRIMARY KEY,
        parameters_json TEXT NOT NULL CHECK (json_valid(parameters_json)),
        prompt_text TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        width INTEGER NOT NULL,
        height INTEGER NOT NULL,
        group_id INTEGER NULL,
        seconds REAL NULL
      );

      CREATE TABLE IF NOT EXISTS generation_image (
        generation_id INTEGER NOT NULL,
        image_id INTEGER NOT NULL,
        PRIMARY KEY (generation_id, image_id),
        FOREIGN KEY (generation_id) REFERENCES generations(id) ON DELETE CASCADE,
        FOREIGN KEY (image_id) REFERENCES images(id) ON DELETE RESTRICT
      );

      CREATE TABLE IF NOT EXISTS generation_tag (
        generation_id INTEGER NOT NULL,
        tag_id INTEGER NOT NULL,
        PRIMARY KEY (generation_id, tag_id),
        FOREIGN KEY (generation_id) REFERENCES generations(id) ON DELETE CASCADE,
        FOREIGN KEY (tag_id) REFERENCES tags(id) ON DELETE RESTRICT
      );

      CREATE TABLE IF NOT EXISTS suggestion_cache (
        key TEXT PRIMARY KEY,
        value_json TEXT NOT NULL CHECK (json_valid(value_json)),
        fetched_at INTEGER NOT NULL
      );

      CREATE INDEX IF NOT EXISTS generation_tag_by_tag ON generation_tag (tag_id);
      CREATE INDEX IF NOT EXISTS generation_image_by_image ON generation_image (image_id);

      CREATE TRIGGER IF NOT EXISTS delete_orphan_images
      AFTER DELETE ON generation_image
      BEGIN
        DELETE FROM images
        WHERE id = OLD.image_id
          AND NOT EXISTS (SELECT 1 FROM generation_image WHERE image_id = OLD.image_id);
      END;
    ''');
  }

  Future<Map<String, dynamic>> _readJsonMap(String filename) async {
    final file = File(p.join(_dataDir.path, filename));
    if (!await file.exists()) return <String, dynamic>{};
    try {
      final raw = await file.readAsString();
      if (raw.trim().isEmpty) return <String, dynamic>{};
      final decoded = jsonDecode(raw);
      return decoded is Map<String, dynamic> ? decoded : <String, dynamic>{};
    } catch (_) {
      return <String, dynamic>{};
    }
  }

  Future<void> _writeJsonMap(String filename, Map<String, dynamic> data) async {
    final target = File(p.join(_dataDir.path, filename));
    final temp = File('${target.path}.tmp');
    await temp.writeAsString(jsonEncode(data), flush: true);
    await temp.rename(target.path);
  }

  @override
  Future<PersistedBootstrap> init() async {
    _dataDir = await _resolveDataDirectory();
    await _dataDir.create(recursive: true);
    await Directory(p.join(_dataDir.path, 'images')).create(recursive: true);
    await _migrateAndroidLegacyDbIfNeeded();

    _db = sqlite3.open(p.join(_dataDir.path, _dbFileName));
    _ensureSchema();

    final settingsJson = await _readJsonMap('settings.json');
    final overlaysJson = await _readJsonMap('overlays.json');
    final generationJson = await _readJsonMap('generation.json');
    final modelSettingsJson = await _readJsonMap('model-settings.json');
    final promptJson = await _readJsonMap('prompt.json');
    final timesJson = await _readJsonMap('generation-times.json');
    final syncJson = await _readJsonMap('sync.json');

    final settings = AppSettings.fromJson(settingsJson);
    var overlayStore = OverlayStoreState.fromJson(overlaysJson);

    // Ensure every migrated overlay has a stable non-empty id.
    var overlaysChanged = false;
    final normalizedOverlays = overlayStore.overlays.map((overlay) {
      if (overlay.id.isNotEmpty) return overlay;
      overlaysChanged = true;
      return overlay.copyWith(id: _uuid.v4());
    }).toList();
    if (overlaysChanged) {
      overlayStore = OverlayStoreState(overlays: normalizedOverlays, removedIds: overlayStore.removedIds);
      await saveOverlays(overlayStore);
    }

    var generationSettings = GenerationSettingsState.fromJson(generationJson);
    final modelSettings = ModelSettingsStore.fromJson(modelSettingsJson);

    var promptText = fromOldSyntax(promptJson['text'] as String? ?? '');
    promptText = withSavedCharacterTags(promptText, overlayStore.overlays);

    // One-time migration: strip legacy `<lora:...>` tags from prompt and preserve them in generationSettings.
    final stripped = stripLegacyLoraTags(promptText);
    if (stripped.loras.isNotEmpty) {
      promptText = stripped.text;
      final existingKeys = generationSettings.loras.map((l) => l.file.toLowerCase()).toSet();
      final merged = [...generationSettings.loras];
      for (final legacy in stripped.loras) {
        if (!existingKeys.any((k) => k.contains(legacy.name.toLowerCase()))) {
          merged.add(LoraChoice(file: legacy.name, strength: legacy.strength));
        }
      }
      generationSettings = generationSettings.copyWith(loras: merged);
      await savePromptText(promptText);
      await saveGenerationSettings(generationSettings);
    }

    final rawRecent = timesJson['recentByModel'] as Map<String, dynamic>? ?? const {};
    final generationTimes = <String, List<double>>{
      for (final entry in rawRecent.entries)
        if (entry.value is List)
          entry.key: (entry.value as List<dynamic>).map((v) => (v as num).toDouble()).toList(),
    };

    return PersistedBootstrap(
      settings: settings,
      overlayStore: overlayStore,
      generationSettings: generationSettings,
      modelSettings: modelSettings,
      promptText: promptText,
      generationTimes: generationTimes,
      syncDeviceId: syncJson['device_id'] as String?,
    );
  }

  @override
  Future<void> saveSettings(AppSettings value) => _writeJsonMap('settings.json', value.toJson());

  @override
  Future<void> saveOverlays(OverlayStoreState value) => _writeJsonMap('overlays.json', value.toJson());

  @override
  Future<void> saveGenerationSettings(GenerationSettingsState value) =>
      _writeJsonMap('generation.json', value.toJson());

  @override
  Future<void> saveModelSettings(ModelSettingsStore value) =>
      _writeJsonMap('model-settings.json', value.toJson());

  @override
  Future<void> savePromptText(String text) => _writeJsonMap('prompt.json', {'text': text});

  @override
  Future<void> saveGenerationTimes(Map<String, List<double>> recentByModel) =>
      _writeJsonMap('generation-times.json', {'recentByModel': recentByModel});

  @override
  Future<void> saveSyncDeviceId(String id) => _writeJsonMap('sync.json', {'device_id': id});

  List<int> _ensureTags(List<String> tags) {
    final normalized = <String>{};
    for (final raw in tags) {
      final key = tagKey(raw);
      if (key.isNotEmpty) normalized.add(key);
    }
    if (normalized.isEmpty) return const [];

    final list = normalized.toList();
    final insertStmt = _db.prepare('INSERT OR IGNORE INTO tags (value) VALUES (?)');
    try {
      for (final tag in list) {
        insertStmt.execute([tag]);
      }
    } finally {
      insertStmt.dispose();
    }

    final selectStmt = _db.prepare(
      'SELECT id FROM tags WHERE value IN (SELECT value FROM json_each(?))',
    );
    try {
      final rows = selectStmt.select([jsonEncode(list)]);
      return rows.map((row) => row['id'] as int).toList();
    } finally {
      selectStmt.dispose();
    }
  }

  @override
  Future<List<HistoryEntryItem>> listGenerations({int offset = 0, int limit = 20}) async {
    final rows = _db.select('''
      SELECT COALESCE(g.group_id, g.id) AS id,
             MIN(g.width) AS width,
             MIN(g.height) AS height,
             COALESCE(MAX(CASE WHEN g.group_id IS NULL THEN g.prompt_text END), MIN(g.prompt_text)) AS prompt_text,
             json_group_array(json_object(
               'id', i.id,
               'relative_path', i.relative_path,
               'seed', i.seed,
               'favourite', i.favourite
             )) AS images
      FROM generations g
      JOIN generation_image gi ON gi.generation_id = g.id
      JOIN images i ON i.id = gi.image_id
      WHERE i.relative_path <> ''
      GROUP BY COALESCE(g.group_id, g.id)
      ORDER BY COALESCE(g.group_id, g.id) DESC
      LIMIT ? OFFSET ?
    ''', [limit, offset]);

    return rows.map((row) {
      final rawImages = jsonDecode(row['images'] as String) as List<dynamic>;
      final images = rawImages
          .cast<Map<String, dynamic>>()
          .map(
            (img) => GenerationImageItem(
              id: (img['id'] as num).toInt(),
              relativePath: img['relative_path'] as String,
              seed: (img['seed'] as num).toInt(),
              favourite: (img['favourite'] as num).toInt() == 1,
            ),
          )
          .toList()
        ..sort((a, b) => a.id.compareTo(b.id));
      return HistoryEntryItem(
        id: (row['id'] as num).toInt(),
        width: (row['width'] as num).toInt(),
        height: (row['height'] as num).toInt(),
        promptText: row['prompt_text'] as String,
        images: images,
      );
    }).toList();
  }

  @override
  Future<({int generationId, List<({int id, String relativePath, int seed})> images})> saveGeneration({
    required Map<String, dynamic> record,
    required String promptText,
    required ImageSize size,
    required List<String> tags,
    required List<SavedImageInput> images,
    int? groupId,
    double? seconds,
  }) async {
    final dateFolder = DateTime.now().toUtc().toIso8601String().substring(0, 10);
    final relDir = p.posix.join('images', dateFolder);
    await Directory(p.join(_dataDir.path, 'images', dateFolder)).create(recursive: true);

    final savedFiles = <({String relativePath, int seed})>[];
    for (final image in images) {
      final relPath = p.posix.join(relDir, '${_uuid.v4()}.${image.extension}');
      final absPath = p.join(_dataDir.path, relPath.replaceAll('/', Platform.pathSeparator));
      await File(absPath).writeAsBytes(image.bytes, flush: true);
      savedFiles.add((relativePath: relPath, seed: image.seed));
    }

    _db.execute('BEGIN TRANSACTION');
    try {
      _db.execute(
        'INSERT INTO generations (parameters_json, prompt_text, width, height, group_id, seconds) VALUES (?, ?, ?, ?, ?, ?)',
        [jsonEncode(record), promptText, size.width, size.height, groupId, seconds],
      );
      final generationId = _db.lastInsertRowId;

      final tagIds = _ensureTags(tags);
      if (tagIds.isNotEmpty) {
        final tagStmt = _db.prepare('INSERT INTO generation_tag (generation_id, tag_id) VALUES (?, ?)');
        try {
          for (final tagId in tagIds) {
            tagStmt.execute([generationId, tagId]);
          }
        } finally {
          tagStmt.dispose();
        }
      }

      final insertedImages = <({int id, String relativePath, int seed})>[];
      final imgStmt = _db.prepare('INSERT INTO images (relative_path, seed) VALUES (?, ?)');
      final linkStmt = _db.prepare('INSERT INTO generation_image (generation_id, image_id) VALUES (?, ?)');
      try {
        for (final file in savedFiles) {
          imgStmt.execute([file.relativePath, file.seed]);
          final imageId = _db.lastInsertRowId;
          linkStmt.execute([generationId, imageId]);
          insertedImages.add((id: imageId, relativePath: file.relativePath, seed: file.seed));
        }
      } finally {
        imgStmt.dispose();
        linkStmt.dispose();
      }

      _db.execute('COMMIT');
      return (generationId: generationId, images: insertedImages);
    } catch (error) {
      _db.execute('ROLLBACK');
      for (final file in savedFiles) {
        final absPath = p.join(_dataDir.path, file.relativePath.replaceAll('/', Platform.pathSeparator));
        final f = File(absPath);
        if (await f.exists()) await f.delete().catchError((_) => f);
      }
      rethrow;
    }
  }

  @override
  Future<GenerationDetails?> getGenerationDetails(int generationId) async {
    final rows = _db.select(
      'SELECT parameters_json, prompt_text, width, height, created_at, seconds FROM generations WHERE id = ?',
      [generationId],
    );
    if (rows.isEmpty) return null;
    final row = rows.first;
    return GenerationDetails(
      record: jsonDecode(row['parameters_json'] as String) as Map<String, dynamic>,
      promptText: row['prompt_text'] as String,
      size: ImageSize(width: (row['width'] as num).toInt(), height: (row['height'] as num).toInt()),
      createdAt: row['created_at'] as String,
      seconds: (row['seconds'] as num?)?.toDouble(),
    );
  }

  String _escapeLike(String term) =>
      term.replaceAll('\\', '\\\\').replaceAll('%', '\\%').replaceAll('_', '\\_');

  static const String _filteredImagesSql = '''
    FROM images i
    JOIN generation_image gi ON gi.image_id = i.id
    JOIN generations g ON g.id = gi.generation_id
    WHERE i.relative_path <> ''
      AND (? = 0 OR i.favourite = 1)
      AND NOT EXISTS (
        SELECT 1 FROM json_each(?) term
        WHERE NOT EXISTS (
          SELECT 1 FROM generation_tag gt JOIN tags t ON t.id = gt.tag_id
          WHERE gt.generation_id = g.id AND t.value LIKE '%' || term.value || '%' ESCAPE '\\'
        )
      )
      AND NOT EXISTS (
        SELECT 1 FROM json_each(?) term
        JOIN generation_tag gt ON gt.generation_id = g.id
        JOIN tags t ON t.id = gt.tag_id
        WHERE t.value LIKE '%' || term.value || '%' ESCAPE '\\'
      )
      AND (? IS NULL OR (g.width = ? AND g.height = ?))
  ''';

  List<Object?> _filterParams(ImageFilter filter) => [
        filter.favourites ? 1 : 0,
        jsonEncode(filter.include.map(_escapeLike).toList()),
        jsonEncode(filter.exclude.map(_escapeLike).toList()),
        filter.size?.width,
        filter.size?.width,
        filter.size?.height,
      ];

  @override
  Future<List<GalleryImageItem>> listImages({
    required ImageFilter filter,
    required GallerySort sort,
    required bool descending,
    required int offset,
    required int limit,
  }) async {
    final direction = descending ? 'DESC' : 'ASC';
    final bySettings = sort == GallerySort.settings;
    const modelNameSql =
        "(SELECT value FROM json_tree(g.parameters_json) WHERE key IN ('model', 'unet_name') AND type = 'text' LIMIT 1)";
    const stepsSql =
        "(SELECT value FROM json_tree(g.parameters_json) WHERE key = 'steps' AND type = 'integer' LIMIT 1)";
    const promptSetSql =
        "(SELECT group_concat(tag_id, ',') FROM (SELECT gt.tag_id FROM generation_tag gt WHERE gt.generation_id = g.id ORDER BY gt.tag_id))";

    final sortCols = switch (sort) {
      GallerySort.date => ['created_at', 'id'],
      GallerySort.settings => ['model_name', 'steps'],
      GallerySort.tags => ['tag_count'],
      GallerySort.size => ['width * height'],
      GallerySort.prompts => ['prompt_count'],
    };

    final order = '${sortCols.map((c) => '$c $direction').join(', ')}, prompt_set, id DESC';
    final rows = _db.select('''
      SELECT *, COUNT(*) OVER (PARTITION BY prompt_set) AS prompt_count FROM (
        SELECT i.id,
               gi.generation_id,
               i.relative_path,
               i.seed,
               i.favourite,
               g.width,
               g.height,
               g.prompt_text,
               COALESCE(g.group_id, g.id) AS entry_id,
               g.created_at,
               g.parameters_json,
               (SELECT COUNT(*) FROM generation_tag gt WHERE gt.generation_id = g.id) AS tag_count,
               $promptSetSql AS prompt_set,
               ${bySettings ? modelNameSql : 'NULL'} AS model_name,
               ${bySettings ? stepsSql : 'NULL'} AS steps
        $_filteredImagesSql
      )
      ORDER BY $order
      LIMIT ? OFFSET ?
    ''', [..._filterParams(filter), limit, offset]);

    return rows.map((row) {
      return GalleryImageItem(
        id: (row['id'] as num).toInt(),
        generationId: (row['generation_id'] as num).toInt(),
        relativePath: row['relative_path'] as String,
        seed: (row['seed'] as num).toInt(),
        favourite: (row['favourite'] as num).toInt() == 1,
        width: (row['width'] as num).toInt(),
        height: (row['height'] as num).toInt(),
        promptText: row['prompt_text'] as String,
        entryId: (row['entry_id'] as num).toInt(),
        createdAt: row['created_at'] as String,
        parametersJson: row['parameters_json'] as String,
        promptCount: (row['prompt_count'] as num).toInt(),
        tagCount: (row['tag_count'] as num).toInt(),
      );
    }).toList();
  }

  @override
  Future<int> countImages(ImageFilter filter) async {
    final rows = _db.select('SELECT COUNT(*) AS count $_filteredImagesSql', _filterParams(filter));
    return (rows.first['count'] as num).toInt();
  }

  @override
  Future<List<({int id, String relativePath})>> selectedImages({
    required bool allSelected,
    required List<int> ids,
    required ImageFilter filter,
  }) async {
    final rows = !allSelected
        ? _db.select(
            'SELECT id, relative_path FROM images WHERE id IN (SELECT value FROM json_each(?))',
            [jsonEncode(ids)],
          )
        : _db.select(
            'SELECT i.id, i.relative_path $_filteredImagesSql AND i.id NOT IN (SELECT value FROM json_each(?))',
            [..._filterParams(filter), jsonEncode(ids)],
          );
    return rows
        .map((r) => (id: (r['id'] as num).toInt(), relativePath: r['relative_path'] as String))
        .toList();
  }

  @override
  Future<void> setFavourite(int imageId, bool favourite) async {
    _db.execute('UPDATE images SET favourite = ? WHERE id = ?', [favourite ? 1 : 0, imageId]);
  }

  @override
  Future<void> deleteImages(List<int> imageIds) async {
    if (imageIds.isEmpty) return;
    final listJson = jsonEncode(imageIds);
    final paths = _db
        .select('SELECT relative_path FROM images WHERE id IN (SELECT value FROM json_each(?))', [listJson])
        .map((r) => r['relative_path'] as String)
        .toList();

    _db.execute('''
      DELETE FROM generations
      WHERE id IN (SELECT generation_id FROM generation_image WHERE image_id IN (SELECT value FROM json_each(?)))
        AND NOT EXISTS (
          SELECT 1 FROM generation_image gi
          WHERE gi.generation_id = generations.id
            AND gi.image_id NOT IN (SELECT value FROM json_each(?))
        )
    ''', [listJson, listJson]);
    _db.execute(
      'DELETE FROM generation_image WHERE image_id IN (SELECT value FROM json_each(?))',
      [listJson],
    );

    for (final relPath in paths) {
      if (relPath.isEmpty) continue;
      final file = File(p.join(_dataDir.path, relPath.replaceAll('/', Platform.pathSeparator)));
      if (await file.exists()) await file.delete().catchError((_) => file);
    }
  }

  @override
  Future<String?> getCachedSuggestion(String key, int oldestUnixSeconds) async {
    if (!_staleCacheCleared) {
      _staleCacheCleared = true;
      _db.execute('DELETE FROM suggestion_cache WHERE fetched_at < ?', [oldestUnixSeconds]);
    }
    final rows = _db.select(
      'SELECT value_json FROM suggestion_cache WHERE key = ? AND fetched_at >= ?',
      [key, oldestUnixSeconds],
    );
    return rows.isEmpty ? null : rows.first['value_json'] as String;
  }

  @override
  Future<void> putCachedSuggestion(String key, String valueJson, int nowUnixSeconds) async {
    _db.execute(
      'INSERT OR REPLACE INTO suggestion_cache (key, value_json, fetched_at) VALUES (?, ?, ?)',
      [key, valueJson, nowUnixSeconds],
    );
  }

  @override
  Future<Map<String, String>> getCachedSuggestionsBatch(List<String> keys, int oldestUnixSeconds) async {
    if (keys.isEmpty) return const {};
    final rows = _db.select(
      'SELECT key, value_json FROM suggestion_cache WHERE key IN (SELECT value FROM json_each(?)) AND fetched_at >= ?',
      [jsonEncode(keys), oldestUnixSeconds],
    );
    return {
      for (final row in rows) row['key'] as String: row['value_json'] as String,
    };
  }

  @override
  Future<void> putCachedSuggestionsBatch(Map<String, String> entries, int nowUnixSeconds) async {
    if (entries.isEmpty) return;
    _db.execute('BEGIN TRANSACTION');
    final stmt = _db.prepare(
      'INSERT OR REPLACE INTO suggestion_cache (key, value_json, fetched_at) VALUES (?, ?, ?)',
    );
    try {
      for (final entry in entries.entries) {
        stmt.execute([entry.key, entry.value, nowUnixSeconds]);
      }
      _db.execute('COMMIT');
    } catch (_) {
      _db.execute('ROLLBACK');
    } finally {
      stmt.dispose();
    }
  }

  Future<StorageBucketUsage> _sumDir(Directory dir) async {
    if (!await dir.exists()) return const StorageBucketUsage(files: 0, bytes: 0);
    var files = 0;
    var bytes = 0;
    await for (final entity in dir.list(recursive: true, followLinks: false)) {
      if (entity is File) {
        files++;
        bytes += await entity.length();
      }
    }
    return StorageBucketUsage(files: files, bytes: bytes);
  }

  @override
  Future<StorageUsageInfo> storageUsage() async {
    var dbFiles = 0;
    var dbBytes = 0;
    for (final name in [_dbFileName, '$_dbFileName-wal', '$_dbFileName-shm']) {
      final f = File(p.join(_dataDir.path, name));
      if (await f.exists()) {
        dbFiles++;
        dbBytes += await f.length();
      }
    }

    var storeFiles = 0;
    var storeBytes = 0;
    await for (final entity in _dataDir.list(followLinks: false)) {
      if (entity is File && entity.path.endsWith('.json')) {
        storeFiles++;
        storeBytes += await entity.length();
      }
    }

    final imagesUsage = await _sumDir(Directory(p.join(_dataDir.path, 'images')));
    return StorageUsageInfo(
      database: StorageBucketUsage(files: dbFiles, bytes: dbBytes),
      stores: StorageBucketUsage(files: storeFiles, bytes: storeBytes),
      images: imagesUsage,
    );
  }

  @override
  Future<void> deleteDatabaseAndReset() async {
    _db.dispose();
    for (final name in [_dbFileName, '$_dbFileName-wal', '$_dbFileName-shm']) {
      final f = File(p.join(_dataDir.path, name));
      if (await f.exists()) await f.delete();
    }
    _db = sqlite3.open(p.join(_dataDir.path, _dbFileName));
    _ensureSchema();
  }

  @override
  String? resolveImagePath(String relativePath) {
    if (relativePath.isEmpty) return null;
    return p.join(_dataDir.path, relativePath.replaceAll('/', Platform.pathSeparator));
  }

  @override
  Future<Uint8List?> readImageBytes(String relativePath) async {
    final path = resolveImagePath(relativePath);
    if (path == null) return null;
    final file = File(path);
    return await file.exists() ? file.readAsBytes() : null;
  }
}
