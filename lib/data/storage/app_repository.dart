import 'dart:typed_data';

import '../../domain/resolution.dart';
import '../models/app_models.dart';
import 'app_repository_stub.dart'
    if (dart.library.io) 'app_repository_io.dart'
    if (dart.library.js_interop) 'app_repository_web.dart' as impl;

abstract class AppRepository {
  Future<PersistedBootstrap> init();

  Future<void> saveSettings(AppSettings value);
  Future<void> saveOverlays(OverlayStoreState value);
  Future<void> saveGenerationSettings(GenerationSettingsState value);
  Future<void> saveModelSettings(ModelSettingsStore value);
  Future<void> savePromptText(String text);
  Future<void> saveGenerationTimes(Map<String, List<double>> recentByModel);
  Future<void> saveSyncDeviceId(String id);

  Future<List<HistoryEntryItem>> listGenerations({int offset = 0, int limit = 20});
  Future<({int generationId, List<({int id, String relativePath, int seed})> images})> saveGeneration({
    required Map<String, dynamic> record,
    required String promptText,
    required ImageSize size,
    required List<String> tags,
    required List<SavedImageInput> images,
    int? groupId,
    double? seconds,
  });
  Future<GenerationDetails?> getGenerationDetails(int generationId);

  Future<List<GalleryImageItem>> listImages({
    required ImageFilter filter,
    required GallerySort sort,
    required bool descending,
    required int offset,
    required int limit,
  });
  Future<int> countImages(ImageFilter filter);
  Future<List<({int id, String relativePath})>> selectedImages({
    required bool allSelected,
    required List<int> ids,
    required ImageFilter filter,
  });
  Future<void> setFavourite(int imageId, bool favourite);
  Future<void> deleteImages(List<int> imageIds);

  Future<String?> getCachedSuggestion(String key, int oldestUnixSeconds);
  Future<void> putCachedSuggestion(String key, String valueJson, int nowUnixSeconds);
  Future<Map<String, String>> getCachedSuggestionsBatch(List<String> keys, int oldestUnixSeconds);
  Future<void> putCachedSuggestionsBatch(Map<String, String> entries, int nowUnixSeconds);

  Future<StorageUsageInfo> storageUsage();
  Future<void> deleteDatabaseAndReset();

  String? resolveImagePath(String relativePath);
  Future<Uint8List?> readImageBytes(String relativePath);
}

AppRepository createAppRepository() => impl.createPlatformRepository();
