import 'dart:io';
import 'dart:typed_data';

import 'package:file_picker/file_picker.dart';
import 'package:flutter/widgets.dart';
import 'package:pasteboard/pasteboard.dart';
import 'package:path/path.dart' as p;
import 'package:path_provider/path_provider.dart';
import 'package:share_plus/share_plus.dart';

import '../../data/storage/app_repository.dart';

bool get isMobilePlatformImpl => Platform.isAndroid || Platform.isIOS;

ImageProvider? imageProviderForPathImpl(
  AppRepository repo,
  String relativePath, {
  int? cacheWidth,
}) {
  final abs = repo.resolveImagePath(relativePath);
  if (abs == null) return null;
  final fileImage = FileImage(File(abs));
  return cacheWidth != null ? ResizeImage(fileImage, width: cacheWidth) : fileImage;
}

Future<bool> copyImageBytesToClipboardImpl(Uint8List bytes, String extension) async {
  try {
    if (Platform.isLinux) {
      final tempDir = await getTemporaryDirectory();
      final tempFile = File(p.join(tempDir.path, 'bocchi_copy.$extension'));
      await tempFile.writeAsBytes(bytes, flush: true);
      return await Pasteboard.writeFiles([tempFile.path]);
    }
    await Pasteboard.writeImage(bytes);
    return true;
  } catch (_) {
    return false;
  }
}

Future<bool> saveImageBytesToUserLocationImpl(Uint8List bytes, String defaultFileName) async {
  if (Platform.isAndroid) {
    final tempDir = await getTemporaryDirectory();
    final tempFile = File(p.join(tempDir.path, defaultFileName));
    await tempFile.writeAsBytes(bytes, flush: true);
    await Share.shareXFiles([XFile(tempFile.path)]);
    return true;
  }

  final output = await FilePicker.platform.saveFile(
    dialogTitle: 'Save image',
    fileName: defaultFileName,
  );
  if (output == null || output.isEmpty) return false;
  await File(output).writeAsBytes(bytes, flush: true);
  return true;
}

Future<bool> saveTextFileToUserLocationImpl(String content, String defaultFileName) async {
  if (Platform.isAndroid) {
    final tempDir = await getTemporaryDirectory();
    final tempFile = File(p.join(tempDir.path, defaultFileName));
    await tempFile.writeAsString(content, flush: true);
    await Share.shareXFiles([XFile(tempFile.path)]);
    return true;
  }

  final output = await FilePicker.platform.saveFile(
    dialogTitle: 'Save backup',
    fileName: defaultFileName,
    type: FileType.custom,
    allowedExtensions: ['json'],
  );
  if (output == null || output.isEmpty) return false;
  await File(output).writeAsString(content, flush: true);
  return true;
}

Future<String?> pickJsonFileContentImpl() async {
  final res = await FilePicker.platform.pickFiles(
    type: FileType.custom,
    allowedExtensions: ['json'],
    withData: true,
  );
  final file = res?.files.singleOrNull;
  if (file == null) return null;
  if (file.bytes != null) return String.fromCharCodes(file.bytes!);
  if (file.path != null) return File(file.path!).readAsString();
  return null;
}
