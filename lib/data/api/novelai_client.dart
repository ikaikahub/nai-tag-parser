import 'dart:async';
import 'dart:convert';
import 'dart:typed_data';

import 'package:http/http.dart' as http;

import '../../domain/prompt_parser.dart';
import '../../domain/resolution.dart';

const String _novelAiBaseUrl = 'https://image.novelai.net';
const Duration _accountTimeout = Duration(seconds: 15);
const Duration _silentGenerationTimeout = Duration(seconds: 180);
const Duration _streamStallTimeout = Duration(seconds: 30);

class NovelAiException implements Exception {
  final String message;

  const NovelAiException(this.message);

  @override
  String toString() => message;
}

class CancellationToken {
  bool _cancelled = false;
  final List<void Function()> _listeners = [];

  bool get isCancelled => _cancelled;

  void addListener(void Function() listener) {
    if (_cancelled) {
      listener();
    } else {
      _listeners.add(listener);
    }
  }

  void cancel() {
    if (_cancelled) return;
    _cancelled = true;
    for (final listener in List<void Function()>.of(_listeners)) {
      listener();
    }
    _listeners.clear();
  }
}

class GeneratedNovelAiImage {
  final Uint8List bytes;
  final String extension;
  final int index;
  final int seed;

  const GeneratedNovelAiImage({
    required this.bytes,
    required this.extension,
    required this.index,
    required this.seed,
  });
}

String detectImageExtension(Uint8List bytes) {
  if (bytes.length >= 2 && bytes[0] == 0x89 && bytes[1] == 0x50) return 'png';
  if (bytes.length >= 2 && bytes[0] == 0xFF && bytes[1] == 0xD8) return 'jpg';
  return 'webp';
}

Map<String, dynamic> buildNovelAiRequest({
  required String model,
  required String prompt,
  required String undesired,
  required List<BuiltCharacterPrompt> characters,
  required int width,
  required int height,
  required int samples,
  required int steps,
  required double scale,
  required int seed,
  required String sampler,
  required double cfgRescale,
}) {
  const centers = [
    {'x': 0.5, 'y': 0.5},
  ];
  return {
    'input': prompt,
    'model': model,
    'action': 'generate',
    'parameters': {
      'params_version': 4,
      'width': width,
      'height': height,
      'scale': scale,
      'sampler': sampler,
      'steps': steps,
      'n_samples': samples,
      'seed': seed,
      'cfg_rescale': cfgRescale,
      'noise_schedule': 'karras',
      'dynamic_thresholding': false,
      'controlnet_strength': 1,
      'legacy': false,
      'legacy_v3_extend': false,
      'add_original_image': true,
      'normalize_reference_strength_multiple': true,
      'use_coords': false,
      'legacy_uc': false,
      'deliberate_euler_ancestral_bug': false,
      'prefer_brownian': true,
      'image_format': 'webp',
      'characterPrompts': [
        for (final c in characters)
          {'prompt': c.prompt, 'uc': c.undesired, 'center': centers.first, 'enabled': true},
      ],
      'v4_prompt': {
        'caption': {
          'base_caption': prompt,
          'char_captions': [
            for (final c in characters) {'char_caption': c.prompt, 'centers': centers},
          ],
        },
        'use_coords': false,
        'use_order': true,
      },
      'v4_negative_prompt': {
        'caption': {
          'base_caption': undesired,
          'char_captions': [
            for (final c in characters) {'char_caption': c.undesired, 'centers': centers},
          ],
        },
        'legacy_uc': false,
      },
      'negative_prompt': undesired,
    },
  };
}

class NovelAiClient {
  final http.Client _client;

  NovelAiClient({http.Client? client}) : _client = client ?? http.Client();

  Future<AccountUsage> getAnlas(String apiKey) async {
    final res = await _client
        .get(
          Uri.parse('$_novelAiBaseUrl/user/subscription'),
          headers: {'Authorization': 'Bearer $apiKey'},
        )
        .timeout(_accountTimeout);

    if (res.statusCode == 401) throw const NovelAiException('Invalid API key');
    if (res.statusCode < 200 || res.statusCode >= 300) {
      throw NovelAiException('NovelAI error ${res.statusCode}');
    }
    return AccountUsage.fromNovelAiJson(jsonDecode(res.body) as Map<String, dynamic>);
  }

  Future<List<GeneratedNovelAiImage>> generateImages({
    required String apiKey,
    required Map<String, dynamic> request,
    void Function(Uint8List bytes, int index)? onPreview,
    void Function(int step, int steps)? onProgress,
    CancellationToken? cancelToken,
  }) async {
    if (cancelToken?.isCancelled ?? false) {
      throw const NovelAiException('Cancelled');
    }

    final params = request['parameters'] as Map<String, dynamic>;
    final baseSeed = (params['seed'] as num).toInt();
    final totalSteps = (params['steps'] as num).toInt();

    if (onPreview == null) {
      final res = await _client
          .post(
            Uri.parse('$_novelAiBaseUrl/ai/generate-image'),
            headers: {
              'Authorization': 'Bearer $apiKey',
              'Content-Type': 'application/json',
              'Accept': 'application/json',
            },
            body: jsonEncode(request),
          )
          .timeout(_silentGenerationTimeout);

      if (res.statusCode == 401) throw const NovelAiException('Invalid API key');
      if (res.statusCode < 200 || res.statusCode >= 300) {
        String? message;
        try {
          message = (jsonDecode(res.body) as Map<String, dynamic>)['message'] as String?;
        } catch (_) {}
        throw NovelAiException(message ?? 'NovelAI error ${res.statusCode}');
      }

      final data = jsonDecode(res.body) as Map<String, dynamic>;
      final rawImages = (data['images'] as List<dynamic>? ?? const []).cast<Map<String, dynamic>>();
      return rawImages.map((img) {
        final bytes = base64Decode(img['image'] as String);
        final index = (img['index'] as num?)?.toInt() ?? 0;
        final seed = (img['seed'] as num?)?.toInt() ?? (baseSeed + index);
        return GeneratedNovelAiImage(
          bytes: bytes,
          extension: detectImageExtension(bytes),
          index: index,
          seed: seed,
        );
      }).toList();
    }

    final streamedBody = {
      ...request,
      'parameters': {...params, 'stream': 'sse'},
    };
    final httpReq = http.Request('POST', Uri.parse('$_novelAiBaseUrl/ai/generate-image-stream'));
    httpReq.headers.addAll({
      'Authorization': 'Bearer $apiKey',
      'Content-Type': 'application/json',
      'Accept': 'text/event-stream',
    });
    httpReq.body = jsonEncode(streamedBody);

    final streamedRes = await _client.send(httpReq).timeout(_streamStallTimeout);
    if (streamedRes.statusCode == 401) throw const NovelAiException('Invalid API key');
    if (streamedRes.statusCode < 200 || streamedRes.statusCode >= 300) {
      final body = await streamedRes.stream.bytesToString();
      String? message;
      try {
        message = (jsonDecode(body) as Map<String, dynamic>)['message'] as String?;
      } catch (_) {}
      throw NovelAiException(message ?? 'NovelAI error ${streamedRes.statusCode}');
    }

    final images = <GeneratedNovelAiImage>[];
    final completer = Completer<List<GeneratedNovelAiImage>>();
    var buffer = '';
    Timer? stallTimer;

    late StreamSubscription<String> sub;
    void fail(Object err) {
      stallTimer?.cancel();
      sub.cancel();
      if (!completer.isCompleted) completer.completeError(err);
    }

    void resetStall() {
      stallTimer?.cancel();
      stallTimer = Timer(_streamStallTimeout, () {
        fail(const NovelAiException('Lost the connection to NovelAI, check your network'));
      });
    }

    cancelToken?.addListener(() => fail(const NovelAiException('Cancelled')));
    resetStall();

    sub = streamedRes.stream.transform(utf8.decoder).listen(
      (chunk) {
        resetStall();
        buffer += chunk;
        while (true) {
          final match = RegExp(r'\r?\n\r?\n').firstMatch(buffer);
          if (match == null) break;
          final block = buffer.substring(0, match.start);
          buffer = buffer.substring(match.end);

          final dataLines = block
              .split(RegExp(r'\r?\n'))
              .where((line) => line.startsWith('data:'))
              .map((line) => line.substring(5).trimLeft())
              .toList();
          if (dataLines.isEmpty) continue;
          final data = dataLines.join('\n');
          if (data.isEmpty) continue;

          final event = jsonDecode(data) as Map<String, dynamic>;
          final type = event['event_type'] as String?;
          if (type == 'error') {
            fail(NovelAiException(event['message'] as String? ?? 'Generation failed'));
            return;
          }
          final rawB64 = event['image'] as String?;
          if (rawB64 == null || rawB64.isEmpty) continue;
          final bytes = base64Decode(rawB64);
          final sampIx = (event['samp_ix'] as num?)?.toInt() ?? 0;
          if (type == 'intermediate') {
            onPreview(bytes, sampIx);
            final stepIx = (event['step_ix'] as num?)?.toInt();
            if (stepIx != null) onProgress?.call(stepIx + 1, totalSteps);
          } else {
            final seed = (event['seed'] as num?)?.toInt() ?? (baseSeed + sampIx);
            images.add(GeneratedNovelAiImage(
              bytes: bytes,
              extension: detectImageExtension(bytes),
              index: sampIx,
              seed: seed,
            ));
          }
        }
      },
      onError: (Object error) => fail(error),
      onDone: () {
        stallTimer?.cancel();
        if (!completer.isCompleted) completer.complete(images);
      },
      cancelOnError: true,
    );

    return completer.future;
  }
}
