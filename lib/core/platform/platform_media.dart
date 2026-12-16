import 'dart:typed_data';

import 'package:flutter/widgets.dart';

import '../../data/storage/app_repository.dart';
import 'platform_media_stub.dart'
    if (dart.library.io) 'platform_media_io.dart'
    if (dart.library.js_interop) 'platform_media_web.dart' as impl;

ImageProvider? imageProviderForPath(
  AppRepository repo,
  String relativePath, {
  int? cacheWidth,
}) =>
    impl.imageProviderForPathImpl(repo, relativePath, cacheWidth: cacheWidth);

Future<bool> copyImageBytesToClipboard(Uint8List bytes, String extension) =>
    impl.copyImageBytesToClipboardImpl(bytes, extension);

Future<bool> saveImageBytesToUserLocation(Uint8List bytes, String defaultFileName) =>
    impl.saveImageBytesToUserLocationImpl(bytes, defaultFileName);

Future<bool> saveTextFileToUserLocation(String content, String defaultFileName) =>
    impl.saveTextFileToUserLocationImpl(content, defaultFileName);

Future<String?> pickJsonFileContent() => impl.pickJsonFileContentImpl();

bool get isMobilePlatform => impl.isMobilePlatformImpl;
