import 'update_service_stub.dart'
    if (dart.library.io) 'update_service_io.dart'
    if (dart.library.js_interop) 'update_service_web.dart' as impl;

class AvailableUpdate {
  final String tag;
  final String url;
  final String? sha256;
  final bool isApk;
  final bool isWindowsInstaller;
  final bool isAppImage;

  const AvailableUpdate({
    required this.tag,
    required this.url,
    this.sha256,
    this.isApk = false,
    this.isWindowsInstaller = false,
    this.isAppImage = false,
  });
}

abstract class UpdateService {
  Future<AvailableUpdate?> checkForUpdate();
  Future<void> downloadAndInstall(AvailableUpdate update);
  Future<String> currentVersion();
}

UpdateService createUpdateService() => impl.createPlatformUpdateService();
