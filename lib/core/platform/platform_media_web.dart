import 'dart:convert';
import 'dart:typed_data';

import 'package:file_picker/file_picker.dart';
import 'package:flutter/widgets.dart';

import '../../data/storage/app_repository.dart';
import '../../data/storage/app_repository_web.dart';

bool get isMobilePlatformImpl => false;

ImageProvider? imageProviderForPathImpl(
  AppRepository repo,
  String relativePath, {
  int? cacheWidth,
}) {
  if (repo is WebMemoryAppRepository) {
    final bytes = repo.bytesForPath(relativePath);
    if (bytes == null) return null;
    final mem = MemoryImage(bytes);
    return cacheWidth != null ? ResizeImage(mem, width: cacheWidth) : mem;
  }
  return null;
}

Future<bool> copyImageBytesToClipboardImpl(Uint8List bytes, String extension) async => false;

Future<bool> saveImageBytesToUserLocationImpl(Uint8List bytes, String defaultFileName) async => false;

Future<bool> saveTextFileToUserLocationImpl(String content, String defaultFileName) async => false;

Future<String?> pickJsonFileContentImpl() async {
  final res = await FilePicker.platform.pickFiles(
    type: FileType.custom,
    allowedExtensions: ['json'],
    withData: true,
  );
  final bytes = res?.files.singleOrNull?.bytes;
  if (bytes == null) return null;
  return utf8.decode(bytes);
}
