import 'update_service.dart';

UpdateService createPlatformUpdateService() => WebUpdateService();

class WebUpdateService implements UpdateService {
  @override
  Future<String> currentVersion() async => '0.0.30';

  @override
  Future<AvailableUpdate?> checkForUpdate() async => null;

  @override
  Future<void> downloadAndInstall(AvailableUpdate update) async {}
}
