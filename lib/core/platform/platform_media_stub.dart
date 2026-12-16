import 'dart:typed_data';

import 'package:flutter/widgets.dart';

import '../../data/storage/app_repository.dart';

ImageProvider? imageProviderForPathImpl(AppRepository repo, String relativePath, {int? cacheWidth}) => null;
Future<bool> copyImageBytesToClipboardImpl(Uint8List bytes, String extension) async => false;
Future<bool> saveImageBytesToUserLocationImpl(Uint8List bytes, String defaultFileName) async => false;
Future<bool> saveTextFileToUserLocationImpl(String content, String defaultFileName) async => false;
Future<String?> pickJsonFileContentImpl() async => null;
bool get isMobilePlatformImpl => false;
