import 'dart:convert';
import 'dart:typed_data';

import 'package:uuid/uuid.dart';

import '../../domain/resolution.dart';
import '../../domain/tags.dart';
import '../models/app_models.dart';
import 'app_repository.dart';

const _uuid = Uuid();

AppRepository createPlatformRepository() => WebMemoryAppRepository();

class _MemoryGeneration {
  final int id;
  final Map<String, dynamic> record;
  final String promptText;
  final ImageSize size;
  final String createdAt;
  final int? groupId;
  final double? seconds;
  final Set<String> tagKeys;
  final List<int> imageIds = [];

  _MemoryGeneration({
    required this.id,
    required this.record,
    required this.promptText,
    required this.size,
    required this.createdAt,
    required this.groupId,
    required this.seconds,
    required this.tagKeys,
  });
}

class _MemoryImage {
  final int id;
  final int generationId;
  final String relativePath;
  final int seed;
  bool favourite;
  final Uint8List bytes;

  _MemoryImage({
    required this.id,
    required this.generationId,
    required this.relativePath,
    required this.seed,
    required this.favourite,
    required this.bytes,
  });
}

/// Pure in-memory repository for Web preview/UI testing.
class WebMemoryAppRepository implements AppRepository {
  AppSettings _settings = const AppSettings();
  OverlayStoreState _overlays = const OverlayStoreState();
  GenerationSettingsState _generationSettings = GenerationSettingsState.initial();
  ModelSettingsStore _modelSettings = const ModelSettingsStore();
  String _promptText = '';
  Map<String, List<double>> _generationTimes = const {};
  String? _syncDeviceId;

  int _nextGenId = 1;
  int _nextImgId = 1;
  final List<_MemoryGeneration> _generations = [];
  final Map<int, _MemoryImage> _images = {};
  final Map<String, Uint8List> _imageBytesByPath = {};
  final Map<String, ({String valueJson, int fetchedAt})> _cache = {};

  Uint8List? bytesForPath(String relativePath) => _imageBytesByPath[relativePath];

  @override
  Future<PersistedBootstrap> init() async => PersistedBootstrap(
        settings: _settings,
        overlayStore: _overlays,
        generationSettings: _generationSettings,
        modelSettings: _modelSettings,
        promptText: _promptText,
        generationTimes: _generationTimes,
        syncDeviceId: _syncDeviceId,
      );

  @override
  Future<void> saveSettings(AppSettings value) async => _settings = value;

  @override
  Future<void> saveOverlays(OverlayStoreState value) async => _overlays = value;

  @override
  Future<void> saveGenerationSettings(GenerationSettingsState value) async =>
      _generationSettings = value;

  @override
  Future<void> saveModelSettings(ModelSettingsStore value) async => _modelSettings = value;

  @override
  Future<void> savePromptText(String text) async => _promptText = text;

  @override
  Future<void> saveGenerationTimes(Map<String, List<double>> recentByModel) async =>
      _generationTimes = recentByModel;

  @override
  Future<void> saveSyncDeviceId(String id) async => _syncDeviceId = id;

  @override
  Future<List<HistoryEntryItem>> listGenerations({int offset = 0, int limit = 20}) async {
    final ordered = _generations.reversed.skip(offset).take(limit).toList();
    return ordered.map((g) {
      final imgs = g.imageIds
          .map((id) => _images[id])
          .whereType<_MemoryImage>()
          .map(
            (img) => GenerationImageItem(
              id: img.id,
              relativePath: img.relativePath,
              seed: img.seed,
              favourite: img.favourite,
            ),
          )
          .toList();
      return HistoryEntryItem(
        id: g.id,
        width: g.size.width,
        height: g.size.height,
        promptText: g.promptText,
        images: imgs,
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
    final genId = _nextGenId++;
    final gen = _MemoryGeneration(
      id: genId,
      record: record,
      promptText: promptText,
      size: size,
      createdAt: DateTime.now().toUtc().toIso8601String(),
      groupId: groupId,
      seconds: seconds,
      tagKeys: tags.map(tagKey).where((t) => t.isNotEmpty).toSet(),
    );
    final saved = <({int id, String relativePath, int seed})>[];
    for (final img in images) {
      final id = _nextImgId++;
      final relPath = 'memory/${_uuid.v4()}.${img.extension}';
      _imageBytesByPath[relPath] = img.bytes;
      _images[id] = _MemoryImage(
        id: id,
        generationId: genId,
        relativePath: relPath,
        seed: img.seed,
        favourite: false,
        bytes: img.bytes,
      );
      gen.imageIds.add(id);
      saved.add((id: id, relativePath: relPath, seed: img.seed));
    }
    _generations.add(gen);
    return (generationId: genId, images: saved);
  }

  @override
  Future<GenerationDetails?> getGenerationDetails(int generationId) async {
    for (final gen in _generations) {
      if (gen.id == generationId) {
        return GenerationDetails(
          record: gen.record,
          promptText: gen.promptText,
          size: gen.size,
          createdAt: gen.createdAt,
          seconds: gen.seconds,
        );
      }
    }
    return null;
  }

  Iterable<_MemoryImage> _filtered(ImageFilter filter) {
    final gensById = {for (final g in _generations) g.id: g};
    return _images.values.where((img) {
      if (filter.favourites && !img.favourite) return false;
      final gen = gensById[img.generationId];
      if (gen == null) return false;
      if (filter.size != null && gen.size != filter.size) return false;
      for (final term in filter.include) {
        if (!gen.tagKeys.any((t) => t.contains(term))) return false;
      }
      for (final term in filter.exclude) {
        if (gen.tagKeys.any((t) => t.contains(term))) return false;
      }
      return true;
    });
  }

  @override
  Future<List<GalleryImageItem>> listImages({
    required ImageFilter filter,
    required GallerySort sort,
    required bool descending,
    required int offset,
    required int limit,
  }) async {
    final gensById = {for (final g in _generations) g.id: g};
    final list = _filtered(filter).map((img) {
      final gen = gensById[img.generationId]!;
      return GalleryImageItem(
        id: img.id,
        generationId: img.generationId,
        relativePath: img.relativePath,
        seed: img.seed,
        favourite: img.favourite,
        width: gen.size.width,
        height: gen.size.height,
        promptText: gen.promptText,
        entryId: gen.groupId ?? gen.id,
        createdAt: gen.createdAt,
        parametersJson: jsonEncode(gen.record),
        promptCount: 1,
        tagCount: gen.tagKeys.length,
      );
    }).toList();

    list.sort((a, b) {
      final cmp = switch (sort) {
        GallerySort.date => a.createdAt.compareTo(b.createdAt),
        GallerySort.tags => a.tagCount.compareTo(b.tagCount),
        GallerySort.size => (a.width * a.height).compareTo(b.width * b.height),
        _ => a.id.compareTo(b.id),
      };
      return descending ? -cmp : cmp;
    });
    return list.skip(offset).take(limit).toList();
  }

  @override
  Future<int> countImages(ImageFilter filter) async => _filtered(filter).length;

  @override
  Future<List<({int id, String relativePath})>> selectedImages({
    required bool allSelected,
    required List<int> ids,
    required ImageFilter filter,
  }) async {
    final set = ids.toSet();
    final source = allSelected ? _filtered(filter).where((i) => !set.contains(i.id)) : _images.values.where((i) => set.contains(i.id));
    return source.map((i) => (id: i.id, relativePath: i.relativePath)).toList();
  }

  @override
  Future<void> setFavourite(int imageId, bool favourite) async {
    _images[imageId]?.favourite = favourite;
  }

  @override
  Future<void> deleteImages(List<int> imageIds) async {
    for (final id in imageIds) {
      final img = _images.remove(id);
      if (img != null) _imageBytesByPath.remove(img.relativePath);
    }
  }

  @override
  Future<String?> getCachedSuggestion(String key, int oldestUnixSeconds) async {
    final entry = _cache[key];
    return entry != null && entry.fetchedAt >= oldestUnixSeconds ? entry.valueJson : null;
  }

  @override
  Future<void> putCachedSuggestion(String key, String valueJson, int nowUnixSeconds) async {
    _cache[key] = (valueJson: valueJson, fetchedAt: nowUnixSeconds);
  }

  @override
  Future<Map<String, String>> getCachedSuggestionsBatch(List<String> keys, int oldestUnixSeconds) async => {
        for (final key in keys)
          if (_cache[key] != null && _cache[key]!.fetchedAt >= oldestUnixSeconds) key: _cache[key]!.valueJson,
      };

  @override
  Future<void> putCachedSuggestionsBatch(Map<String, String> entries, int nowUnixSeconds) async {
    for (final entry in entries.entries) {
      _cache[entry.key] = (valueJson: entry.value, fetchedAt: nowUnixSeconds);
    }
  }

  @override
  Future<StorageUsageInfo> storageUsage() async {
    final bytes = _imageBytesByPath.values.fold<int>(0, (sum, data) => sum + data.length);
    return StorageUsageInfo(
      database: const StorageBucketUsage(files: 0, bytes: 0),
      stores: const StorageBucketUsage(files: 0, bytes: 0),
      images: StorageBucketUsage(files: _imageBytesByPath.length, bytes: bytes),
    );
  }

  @override
  Future<void> deleteDatabaseAndReset() async {
    _generations.clear();
    _images.clear();
    _imageBytesByPath.clear();
  }

  @override
  String? resolveImagePath(String relativePath) => null;

  @override
  Future<Uint8List?> readImageBytes(String relativePath) async => _imageBytesByPath[relativePath];
}
