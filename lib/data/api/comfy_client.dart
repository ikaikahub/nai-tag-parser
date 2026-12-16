import 'dart:async';
import 'dart:convert';
import 'dart:typed_data';

import 'package:http/http.dart' as http;
import 'package:uuid/uuid.dart';
import 'package:web_socket_channel/web_socket_channel.dart';

import '../../domain/comfy_models.dart';
import 'novelai_client.dart';

const Duration _comfyReachTimeout = Duration(seconds: 3);
const Duration _comfyRequestTimeout = Duration(seconds: 30);
const Duration _fallbackPollInterval = Duration(milliseconds: 2500);
const Duration _finishPollInterval = Duration(milliseconds: 150);
const _uuid = Uuid();

class ComfyException implements Exception {
  final String message;

  const ComfyException(this.message);

  @override
  String toString() => message;
}

class ComfyUnreachableException extends ComfyException {
  const ComfyUnreachableException(super.message);
}

class ComfyOptions {
  final List<String> models;
  final List<String> samplers;
  final List<String> schedulers;
  final List<String> loras;

  const ComfyOptions({
    this.models = const [],
    this.samplers = const [],
    this.schedulers = const [],
    this.loras = const [],
  });
}

class ComfyGeneratedImage {
  final Uint8List bytes;
  final String extension;

  const ComfyGeneratedImage({required this.bytes, required this.extension});
}

const Map<String, String> _comfyStages = {
  'UNETLoader': 'Loading model',
  'CheckpointLoaderSimple': 'Loading model',
  'CLIPLoader': 'Loading text encoder',
  'VAELoader': 'Loading VAE',
  'CLIPTextEncode': 'Encoding prompt',
  'EmptyLatentImage': 'Preparing',
  'LoraLoaderModelOnly': 'Loading LoRA',
  'EasyCache': 'Preparing cache',
  'KSampler': 'Sampling',
  'VAEDecode': 'Decoding',
  'SaveImageWebsocket': 'Saving',
  'SaveImage': 'Saving',
};

const String _websocketOutputClass = 'SaveImageWebsocket';

class ComfyClient {
  final http.Client _client;

  ComfyClient({http.Client? client}) : _client = client ?? http.Client();

  Uri _buildUri(String address, String path, [Map<String, String>? query]) {
    final trimmed = address.trim();
    final parsed = Uri.tryParse(trimmed);
    if (parsed == null || !parsed.hasScheme || parsed.host.isEmpty) {
      throw ComfyException('"$address" isn\'t a valid ComfyUI address');
    }
    final normalizedPath = parsed.path.endsWith('/') ? parsed.path : '${parsed.path}/';
    return parsed.replace(path: '$normalizedPath$path', queryParameters: query);
  }

  Future<bool> reachable(String address) async {
    try {
      final uri = _buildUri(address, 'system_stats');
      final res = await _client.get(uri).timeout(_comfyReachTimeout);
      return res.statusCode >= 200 && res.statusCode < 300;
    } catch (_) {
      return false;
    }
  }

  Future<Map<String, dynamic>> _getJson(String address, String path) async {
    final uri = _buildUri(address, path);
    try {
      final res = await _client.get(uri).timeout(_comfyRequestTimeout);
      if (res.statusCode < 200 || res.statusCode >= 300) {
        throw ComfyException('ComfyUI error ${res.statusCode}');
      }
      return jsonDecode(res.body) as Map<String, dynamic>;
    } on ComfyException {
      rethrow;
    } catch (_) {
      throw ComfyUnreachableException("Couldn't reach ComfyUI at ${uri.origin}");
    }
  }

  List<String> _comboOptions(Map<String, dynamic> info, String nodeClass, String input) {
    final node = info[nodeClass] as Map<String, dynamic>?;
    final inputMap = node?['input'] as Map<String, dynamic>?;
    final requiredMap = inputMap?['required'] as Map<String, dynamic>?;
    final spec = requiredMap?[input];
    if (spec is List && spec.isNotEmpty) {
      if (spec[0] is List) {
        return (spec[0] as List<dynamic>).cast<String>();
      }
      if (spec[0] == 'COMBO' && spec.length > 1 && spec[1] is Map<String, dynamic>) {
        final cfg = spec[1] as Map<String, dynamic>;
        if (cfg['options'] is List) return (cfg['options'] as List<dynamic>).cast<String>();
      }
    }
    throw ComfyException("ComfyUI didn't list the options for $nodeClass $input");
  }

  Future<ComfyOptions> getOptions(String address) async {
    final results = await Future.wait([
      _getJson(address, 'object_info/KSampler'),
      _getJson(address, 'object_info/UNETLoader'),
      _getJson(address, 'object_info/LoraLoaderModelOnly'),
    ]);
    return ComfyOptions(
      samplers: _comboOptions(results[0], 'KSampler', 'sampler_name'),
      schedulers: _comboOptions(results[0], 'KSampler', 'scheduler'),
      models: _comboOptions(results[1], 'UNETLoader', 'unet_name'),
      loras: _comboOptions(results[2], 'LoraLoaderModelOnly', 'lora_name'),
    );
  }

  Map<String, dynamic> _withWebsocketOutput(Map<String, dynamic> workflow) {
    return {
      for (final entry in workflow.entries)
        entry.key: (entry.value is Map<String, dynamic> && entry.value['class_type'] == 'PreviewImage')
            ? {
                'class_type': _websocketOutputClass,
                'inputs': {'images': (entry.value['inputs'] as Map<String, dynamic>)['images']},
              }
            : entry.value,
    };
  }

  Uint8List? _imageFromBinaryFrame(Uint8List bytes) {
    if (bytes.length < 8) return null;
    final view = ByteData.sublistView(bytes);
    final event = view.getUint32(0);
    if (event != 1 && event != 4) return null;
    final headerLen = event == 1 ? 8 : 8 + view.getUint32(4);
    if (bytes.length <= headerLen) return null;
    return Uint8List.fromList(bytes.sublist(headerLen));
  }

  Future<void> _cancelJob(String address, String promptId) async {
    Future<void> post(String path, Map<String, dynamic> body) async {
      try {
        await _client
            .post(
              _buildUri(address, path),
              headers: {'Content-Type': 'application/json'},
              body: jsonEncode(body),
            )
            .timeout(_comfyReachTimeout);
      } catch (_) {}
    }

    await Future.wait([
      post('queue', {
        'delete': [promptId],
      }),
      post('interrupt', {'prompt_id': promptId}),
    ]);
  }

  Future<List<ComfyGeneratedImage>> generateImages({
    required String address,
    required Map<String, dynamic> workflow,
    void Function(int step, int steps)? onProgress,
    void Function(Uint8List bytes, int index)? onPreview,
    void Function(String stage)? onStage,
    CancellationToken? cancelToken,
  }) async {
    if (cancelToken?.isCancelled ?? false) {
      throw const ComfyException('Cancelled');
    }

    final clientId = _uuid.v4();
    final sentWorkflow = _withWebsocketOutput(workflow);
    onStage?.call('Waiting in queue');

    final wsHttpUri = _buildUri(address, 'ws', {'clientId': clientId});
    final wsUri = wsHttpUri.replace(scheme: wsHttpUri.scheme == 'https' ? 'wss' : 'ws');

    WebSocketChannel? channel;
    try {
      channel = WebSocketChannel.connect(wsUri);
      await channel.ready.timeout(_comfyRequestTimeout);
    } catch (_) {
      final isUp = await reachable(address);
      if (!isUp) throw ComfyUnreachableException("Couldn't reach ComfyUI at ${wsHttpUri.origin}");
      throw const ComfyException("Couldn't connect to ComfyUI's websocket");
    }

    final socketImages = <ComfyGeneratedImage>[];
    final finishedCompleter = Completer<void>();
    var socketClosed = false;
    var skippedStalePreview = false;
    String? runningNode;
    var finishing = false;
    Completer<void>? pollWake;

    void wakePoll() {
      finishing = true;
      final wake = pollWake;
      if (wake != null && !wake.isCompleted) {
        wake.complete();
      }
    }

    final sub = channel.stream.listen(
      (message) {
        if (message is String) {
          final event = jsonDecode(message) as Map<String, dynamic>;
          final type = event['type'] as String?;
          final data = event['data'] as Map<String, dynamic>? ?? const {};
          if (type == 'progress') {
            final value = (data['value'] as num?)?.toInt();
            final maxVal = (data['max'] as num?)?.toInt();
            if (value != null && maxVal != null) onProgress?.call(value, maxVal);
          } else if (type == 'executing') {
            runningNode = data['node'] as String?;
            if (runningNode != null) {
              final nodeMap = sentWorkflow[runningNode] as Map<String, dynamic>?;
              final nodeClass = nodeMap?['class_type'] as String? ?? runningNode!;
              onStage?.call(_comfyStages[nodeClass] ?? nodeClass);
            } else {
              if (!finishedCompleter.isCompleted) finishedCompleter.complete();
              wakePoll();
            }
          } else if (type == 'execution_success' ||
              type == 'execution_error' ||
              type == 'execution_interrupted') {
            if (!finishedCompleter.isCompleted) finishedCompleter.complete();
            wakePoll();
          }
        } else if (message is List<int>) {
          final bytes = _imageFromBinaryFrame(Uint8List.fromList(message));
          if (bytes == null) return;
          final nodeMap = runningNode != null ? sentWorkflow[runningNode] as Map<String, dynamic>? : null;
          if (nodeMap?['class_type'] == _websocketOutputClass) {
            socketImages.add(ComfyGeneratedImage(bytes: bytes, extension: detectImageExtension(bytes)));
          } else if (onPreview != null) {
            if (skippedStalePreview) onPreview(bytes, 0);
            skippedStalePreview = true;
          }
        }
      },
      onDone: () {
        socketClosed = true;
        if (!finishedCompleter.isCompleted) finishedCompleter.complete();
        wakePoll();
      },
      onError: (_) {
        socketClosed = true;
        if (!finishedCompleter.isCompleted) finishedCompleter.complete();
        wakePoll();
      },
    );

    String? promptId;
    cancelToken?.addListener(() {
      if (promptId != null) _cancelJob(address, promptId);
    });

    try {
      final promptRes = await _client
          .post(
            _buildUri(address, 'prompt'),
            headers: {'Content-Type': 'application/json'},
            body: jsonEncode({
              'prompt': sentWorkflow,
              'client_id': clientId,
              'extra_data': onPreview != null ? {'preview_method': 'auto'} : <String, dynamic>{},
            }),
          )
          .timeout(_comfyRequestTimeout);

      if (promptRes.statusCode < 200 || promptRes.statusCode >= 300) {
        final body = jsonDecode(promptRes.body) as Map<String, dynamic>;
        final errorMsg = (body['error'] as Map<String, dynamic>?)?['message'] as String? ??
            'ComfyUI error ${promptRes.statusCode}';
        final nodeErrors = <String>[];
        final rawNodeErrors = body['node_errors'] as Map<String, dynamic>? ?? const {};
        for (final entry in rawNodeErrors.entries) {
          final nodeMap = sentWorkflow[entry.key] as Map<String, dynamic>?;
          final cls = nodeMap?['class_type'] as String? ?? entry.key;
          final errors = (entry.value as Map<String, dynamic>)['errors'] as List<dynamic>? ?? const [];
          for (final err in errors.cast<Map<String, dynamic>>()) {
            final details = err['details'] as String? ?? '';
            nodeErrors.add('$cls: ${err['message']}${details.isNotEmpty ? ' ($details)' : ''}');
          }
        }
        throw ComfyException([errorMsg, ...nodeErrors].join('\n'));
      }

      promptId = (jsonDecode(promptRes.body) as Map<String, dynamic>)['prompt_id'] as String;
      if (cancelToken?.isCancelled ?? false) {
        await _cancelJob(address, promptId);
        throw const ComfyException('The generation was cancelled');
      }

      Map<String, dynamic>? historyEntry;
      while (true) {
        if (cancelToken?.isCancelled ?? false) {
          await _cancelJob(address, promptId);
          throw const ComfyException('The generation was cancelled');
        }
        final queue = await _getJson(address, 'queue');
        final historyMap = await _getJson(address, 'history/$promptId');
        historyEntry = historyMap[promptId] as Map<String, dynamic>?;
        final status = historyEntry?['status'] as Map<String, dynamic>?;
        if (status?['status_str'] == 'error') {
          final messages = (status?['messages'] as List<dynamic>? ?? const []);
          for (final msg in messages.cast<List<dynamic>>()) {
            if (msg[0] == 'execution_error') {
              final d = msg[1] as Map<String, dynamic>;
              throw ComfyException('${d['node_type']}: ${d['exception_message']}');
            }
            if (msg[0] == 'execution_interrupted') {
              throw const ComfyException('The generation was interrupted in ComfyUI');
            }
          }
          throw const ComfyException('ComfyUI failed to run the workflow');
        }
        if (status?['completed'] == true) break;

        final running = (queue['queue_running'] as List<dynamic>? ?? const []);
        final pending = (queue['queue_pending'] as List<dynamic>? ?? const []);
        final queued = [...running, ...pending].any((item) => item is List && item.length > 1 && item[1] == promptId);
        if (historyEntry == null && !queued) {
          throw const ComfyException('ComfyUI dropped the generation, it may have restarted');
        }

        final wake = Completer<void>();
        pollWake = wake;
        await Future.any([
          wake.future,
          Future<void>.delayed(finishing ? _finishPollInterval : _fallbackPollInterval),
        ]);
      }

      await Future.any([
        finishedCompleter.future,
        Future<void>.delayed(_comfyRequestTimeout),
      ]);

      final outputsMap = historyEntry!['outputs'] as Map<String, dynamic>? ?? const {};
      final listedImages = <Map<String, dynamic>>[];
      for (final output in outputsMap.values.whereType<Map<String, dynamic>>()) {
        final imgs = output['images'] as List<dynamic>? ?? const [];
        listedImages.addAll(imgs.whereType<Map<String, dynamic>>());
      }
      final savedOutputs = listedImages.where((img) => img['type'] == 'output').toList();
      if (savedOutputs.isEmpty && socketImages.isNotEmpty) return socketImages;

      final toDownload = savedOutputs.isNotEmpty ? savedOutputs : listedImages;
      if (toDownload.isEmpty) {
        throw ComfyException(
          socketClosed
              ? 'Lost the websocket connection to ComfyUI before the images arrived'
              : 'The workflow finished without making any images',
        );
      }

      return await Future.wait(toDownload.map((img) async {
        final filename = img['filename'] as String;
        final uri = _buildUri(address, 'view', {
          'filename': filename,
          'subfolder': img['subfolder'] as String? ?? '',
          'type': img['type'] as String? ?? 'output',
        });
        final res = await _client.get(uri).timeout(_comfyRequestTimeout);
        if (res.statusCode < 200 || res.statusCode >= 300) {
          throw ComfyException("Couldn't download $filename from ComfyUI (${res.statusCode})");
        }
        final dot = filename.lastIndexOf('.');
        final ext = dot == -1 ? 'png' : filename.substring(dot + 1);
        return ComfyGeneratedImage(bytes: res.bodyBytes, extension: ext);
      }));
    } on ComfyException catch (e) {
      if (e is! ComfyUnreachableException) {
        final prefix = '[${serverLabel(address)}] ';
        if (!e.message.startsWith(prefix)) throw ComfyException('$prefix${e.message}');
      }
      rethrow;
    } finally {
      await sub.cancel();
      await channel.sink.close().catchError((_) {});
    }
  }
}
