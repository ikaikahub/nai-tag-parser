import 'dart:convert';
import 'dart:io';

import 'package:crypto/crypto.dart';
import 'package:http/http.dart' as http;
import 'package:open_filex/open_filex.dart';
import 'package:package_info_plus/package_info_plus.dart';
import 'package:path/path.dart' as p;
import 'package:path_provider/path_provider.dart';
import 'package:url_launcher/url_launcher.dart';

import 'update_service.dart';

const String _latestManifestUrl =
    'https://github.com/ikaikahub/nai-tag-parser/releases/latest/download/latest.json';
const String _latestReleaseApiUrl =
    'https://api.github.com/repos/ikaikahub/nai-tag-parser/releases/latest';

UpdateService createPlatformUpdateService() => IoUpdateService();

class IoUpdateService implements UpdateService {
  final http.Client _http = http.Client();

  @override
  Future<String> currentVersion() async {
    final info = await PackageInfo.fromPlatform();
    return info.version;
  }

  int _releaseNumber(String version) => int.tryParse(version.split('.').last) ?? 0;

  @override
  Future<AvailableUpdate?> checkForUpdate() async {
    final current = _releaseNumber(await currentVersion());

    if (Platform.isAndroid) {
      final res = await _http.get(Uri.parse(_latestReleaseApiUrl)).timeout(const Duration(seconds: 15));
      if (res.statusCode < 200 || res.statusCode >= 300) return null;
      final json = jsonDecode(res.body) as Map<String, dynamic>;
      final tag = json['tag_name'] as String? ?? '';
      final remoteNum = int.tryParse(tag.replaceFirst(RegExp(r'^v'), '')) ?? 0;
      if (remoteNum <= current) return null;
      final assets = (json['assets'] as List<dynamic>? ?? const []).cast<Map<String, dynamic>>();
      for (final asset in assets) {
        final name = asset['name'] as String? ?? '';
        if (name.endsWith('-android.apk')) {
          return AvailableUpdate(
            tag: tag,
            url: asset['browser_download_url'] as String,
            isApk: true,
          );
        }
      }
      return null;
    }

    final res = await _http.get(Uri.parse(_latestManifestUrl)).timeout(const Duration(seconds: 15));
    if (res.statusCode < 200 || res.statusCode >= 300) return null;
    final manifest = jsonDecode(res.body) as Map<String, dynamic>;
    final version = manifest['version'] as String? ?? '';
    final remoteNum = _releaseNumber(version);
    if (remoteNum <= current) return null;

    final platforms = manifest['platforms'] as Map<String, dynamic>? ?? const {};
    String? platformKey;
    if (Platform.isWindows) {
      platformKey = 'windows-x86_64';
    } else if (Platform.isLinux) {
      platformKey = Platform.environment.containsKey('APPIMAGE') ? 'linux-x86_64-appimage' : 'linux-x86_64-deb';
    }
    if (platformKey == null) return null;
    final entry = platforms[platformKey] as Map<String, dynamic>?;
    if (entry == null) return null;

    return AvailableUpdate(
      tag: 'v$remoteNum',
      url: entry['url'] as String,
      sha256: entry['sha256'] as String?,
      isWindowsInstaller: Platform.isWindows,
      isAppImage: Platform.isLinux && Platform.environment.containsKey('APPIMAGE'),
    );
  }

  @override
  Future<void> downloadAndInstall(AvailableUpdate update) async {
    if (Platform.isLinux && !update.isAppImage) {
      await launchUrl(Uri.parse(update.url), mode: LaunchMode.externalApplication);
      return;
    }

    final res = await _http.get(Uri.parse(update.url)).timeout(const Duration(minutes: 5));
    if (res.statusCode < 200 || res.statusCode >= 300) {
      throw HttpException('Download failed (${res.statusCode})');
    }

    if (update.sha256 != null && update.sha256!.isNotEmpty) {
      final digest = sha256.convert(res.bodyBytes).toString().toLowerCase();
      if (digest != update.sha256!.toLowerCase()) {
        throw Exception('Update checksum verification failed');
      }
    }

    final tempDir = await getTemporaryDirectory();
    if (update.isWindowsInstaller) {
      final installer = File(p.join(tempDir.path, 'bocchi-tagger-${update.tag}-setup.exe'));
      await installer.writeAsBytes(res.bodyBytes, flush: true);
      await Process.start(installer.path, const [], mode: ProcessStartMode.detached);
      exit(0);
    }

    if (update.isAppImage) {
      final appImagePath = Platform.environment['APPIMAGE']!;
      final nextFile = File('$appImagePath.new');
      await nextFile.writeAsBytes(res.bodyBytes, flush: true);
      await Process.run('chmod', ['+x', nextFile.path]);
      await nextFile.rename(appImagePath);
      await Process.start(appImagePath, const [], mode: ProcessStartMode.detached);
      exit(0);
    }

    if (update.isApk) {
      final apkFile = File(p.join(tempDir.path, 'bocchi-tagger-${update.tag}-android.apk'));
      await apkFile.writeAsBytes(res.bodyBytes, flush: true);
      final result = await OpenFilex.open(apkFile.path);
      if (result.type != ResultType.done) {
        throw Exception(result.message);
      }
    }
  }
}
