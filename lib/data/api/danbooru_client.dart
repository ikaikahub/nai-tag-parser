import 'dart:convert';

import 'package:http/http.dart' as http;

import '../../domain/prompt_parser.dart';
import '../../domain/tags.dart';
import '../storage/app_repository.dart';

const int _cacheMaxAgeSeconds = 30 * 24 * 60 * 60;
const int _categoryBatchSize = 100;
const int _relatedPageSize = 50;

class TagSuggestionItem {
  final String value;
  final String label;
  final int postCount;
  final TagCategory category;
  final String? antecedent;
  final bool fromModel;

  const TagSuggestionItem({
    required this.value,
    required this.label,
    required this.postCount,
    required this.category,
    this.antecedent,
    this.fromModel = false,
  });

  factory TagSuggestionItem.fromJson(Map<String, dynamic> json) => TagSuggestionItem(
        value: json['value'] as String,
        label: json['label'] as String,
        postCount: (json['postCount'] as num?)?.toInt() ?? 0,
        category: TagCategory.values.byName(json['category'] as String? ?? 'tag'),
        antecedent: json['antecedent'] as String?,
        fromModel: json['fromModel'] as bool? ?? false,
      );

  Map<String, dynamic> toJson() => {
        'value': value,
        'label': label,
        'postCount': postCount,
        'category': category.name,
        'antecedent': antecedent,
        'fromModel': fromModel,
      };
}

enum RelatedTagType { general, character, copyright, artist, meta }

extension RelatedTagTypeExt on RelatedTagType {
  TagCategory get category => this == RelatedTagType.general
      ? TagCategory.tag
      : TagCategory.values.byName(name);
}

class RelatedTagItem {
  final TagSuggestionItem suggestion;
  final int sharedPosts;
  final Map<String, double> scores;

  const RelatedTagItem({
    required this.suggestion,
    required this.sharedPosts,
    required this.scores,
  });

  factory RelatedTagItem.fromJson(Map<String, dynamic> json) => RelatedTagItem(
        suggestion: TagSuggestionItem.fromJson(json['suggestion'] as Map<String, dynamic>),
        sharedPosts: (json['sharedPosts'] as num?)?.toInt() ?? 0,
        scores: (json['scores'] as Map<String, dynamic>? ?? const {})
            .map((k, v) => MapEntry(k, (v as num).toDouble())),
      );

  Map<String, dynamic> toJson() => {
        'suggestion': suggestion.toJson(),
        'sharedPosts': sharedPosts,
        'scores': scores,
      };
}

class RelatedTagsPage {
  final List<RelatedTagItem> items;
  final bool hasMore;

  const RelatedTagsPage({required this.items, required this.hasMore});
}

const List<String> _ratingTags = [
  'rating:general',
  'rating:sensitive',
  'rating:questionable',
  'rating:explicit',
  'safe',
  'sensitive',
  'nsfw',
  'explicit',
];

class DanbooruClient {
  final AppRepository _repo;
  final http.Client _client;
  final Map<String, dynamic> _memoryCache = {};

  DanbooruClient(this._repo, {http.Client? client}) : _client = client ?? http.Client();

  String _toApiTag(String tag) => tag.trim().replaceAll(RegExp(r'\s+'), '_');

  TagCategory _danbooruCategory(int category) {
    switch (category) {
      case 1:
        return TagCategory.artist;
      case 3:
        return TagCategory.copyright;
      case 4:
        return TagCategory.character;
      case 5:
        return TagCategory.meta;
      default:
        return TagCategory.tag;
    }
  }

  TagCategory _dbTaggerCategory(String? type) {
    switch (type) {
      case 'artist':
        return TagCategory.artist;
      case 'copyright':
        return TagCategory.copyright;
      case 'character':
        return TagCategory.character;
      case 'meta':
        return TagCategory.meta;
      default:
        return TagCategory.tag;
    }
  }

  Future<T> _cached<T>(
    String key,
    T Function(dynamic json) decode,
    dynamic Function(T value) encode,
    Future<T> Function() fetcher,
  ) async {
    final mem = _memoryCache[key];
    if (mem is T) return mem;

    final now = DateTime.now().millisecondsSinceEpoch ~/ 1000;
    final oldest = now - _cacheMaxAgeSeconds;
    try {
      final raw = await _repo.getCachedSuggestion(key, oldest);
      if (raw != null) {
        final decoded = decode(jsonDecode(raw));
        _memoryCache[key] = decoded;
        return decoded;
      }
    } catch (_) {}

    final value = await fetcher();
    _memoryCache[key] = value;
    _repo.putCachedSuggestion(key, jsonEncode(encode(value)), now).catchError((_) {});
    return value;
  }

  List<TagSuggestionItem> _ratingSuggestions(String query) {
    final typed = query.trim().toLowerCase();
    return _ratingTags
        .where((tag) {
          if (tag.startsWith(typed)) return true;
          final parts = tag.split(':');
          return parts.length > 1 && parts[1].startsWith(typed);
        })
        .map((tag) => TagSuggestionItem(
              value: tag,
              label: tag,
              postCount: 0,
              category: TagCategory.rating,
            ))
        .toList();
  }

  List<TagSuggestionItem> _modelTagSuggestions(String query, List<String> modelTags) {
    final typed = query.trim().toLowerCase().replaceFirst(RegExp(r'^@'), '');
    return modelTags
        .where((tag) => tag.toLowerCase().replaceFirst(RegExp(r'^@'), '').startsWith(typed))
        .map((tag) => TagSuggestionItem(
              value: tag,
              label: tag,
              postCount: 0,
              category: TagCategory.meta,
              fromModel: true,
            ))
        .toList();
  }

  Future<List<TagSuggestionItem>> suggestTags(
    String query, {
    List<String> modelTags = const [],
  }) async {
    final local = [..._modelTagSuggestions(query, modelTags), ..._ratingSuggestions(query)];
    if (query.trim().startsWith('@')) return local;
    try {
      final remote = await _suggestFromDanbooru(query);
      final localValues = local.map((e) => e.value).toSet();
      return [...local, ...remote.where((item) => !localValues.contains(item.value))];
    } catch (_) {
      if (local.isNotEmpty) return local;
      rethrow;
    }
  }

  Future<List<TagSuggestionItem>> _suggestFromDanbooru(String query) {
    final key = 'danbooru|${query.trim().toLowerCase()}';
    return _cached<List<TagSuggestionItem>>(
      key,
      (json) => (json as List<dynamic>).cast<Map<String, dynamic>>().map(TagSuggestionItem.fromJson).toList(),
      (items) => items.map((e) => e.toJson()).toList(),
      () async {
        final uri = Uri.https('danbooru.donmai.us', '/autocomplete.json', {
          'search[query]': _toApiTag(query),
          'search[type]': 'tag_query',
          'limit': '10',
        });
        final res = await _client.get(uri).timeout(const Duration(seconds: 10));
        if (res.statusCode < 200 || res.statusCode >= 300) {
          throw Exception('Danbooru ${res.statusCode}');
        }
        final data = (jsonDecode(res.body) as List<dynamic>).cast<Map<String, dynamic>>();
        return data
            .where((item) {
              final type = item['type'] as String?;
              return type == 'tag-word' || type == 'tag' || type == 'tag-alias';
            })
            .map((item) => TagSuggestionItem(
                  value: item['value'] as String,
                  label: item['label'] as String,
                  postCount: (item['post_count'] as num?)?.toInt() ?? 0,
                  category: _danbooruCategory((item['category'] as num?)?.toInt() ?? 0),
                  antecedent: item['antecedent'] as String?,
                ))
            .toList();
      },
    );
  }

  Future<Map<String, TagCategory>> tagCategories(List<String> tags) async {
    final categories = <String, TagCategory>{};
    String cacheKey(String key) => 'category|$key';

    final uniqueKeys = tags.map(tagKey).where((k) => k.isNotEmpty).toSet().toList();
    var missing = <String>[];
    for (final key in uniqueKeys) {
      final cached = _memoryCache[cacheKey(key)];
      if (cached is TagCategory) {
        categories[key] = cached;
      } else {
        missing.add(key);
      }
    }
    if (missing.isEmpty) return categories;

    final now = DateTime.now().millisecondsSinceEpoch ~/ 1000;
    try {
      final rows = await _repo.getCachedSuggestionsBatch(
        missing.map(cacheKey).toList(),
        now - _cacheMaxAgeSeconds,
      );
      for (final entry in rows.entries) {
        final key = entry.key.substring('category|'.length);
        final catName = jsonDecode(entry.value) as String;
        final cat = TagCategory.values.byName(catName);
        categories[key] = cat;
        _memoryCache[entry.key] = cat;
      }
      missing = missing.where((k) => !categories.containsKey(k)).toList();
    } catch (_) {}

    for (var start = 0; start < missing.length; start += _categoryBatchSize) {
      final batch = missing.sublist(start, (start + _categoryBatchSize).clamp(0, missing.length));
      final uri = Uri.https('danbooru.donmai.us', '/tags.json', {
        'search[name_comma]': batch.map(_toApiTag).join(','),
        'only': 'name,category',
        'limit': '$_categoryBatchSize',
      });
      try {
        final res = await _client.get(uri).timeout(const Duration(seconds: 10));
        if (res.statusCode < 200 || res.statusCode >= 300) break;
        final list = (jsonDecode(res.body) as List<dynamic>).cast<Map<String, dynamic>>();
        final found = {
          for (final item in list)
            tagKey(item['name'] as String): _danbooruCategory((item['category'] as num?)?.toInt() ?? 0),
        };
        final toWrite = <String, String>{};
        for (final key in batch) {
          final cat = found[key] ?? TagCategory.tag;
          categories[key] = cat;
          _memoryCache[cacheKey(key)] = cat;
          toWrite[cacheKey(key)] = jsonEncode(cat.name);
        }
        _repo.putCachedSuggestionsBatch(toWrite, now).catchError((_) {});
      } catch (_) {
        break;
      }
    }

    return categories;
  }

  Future<RelatedTagsPage> suggestRelatedTags({
    required String tag,
    required List<RelatedTagType> types,
    required String sort,
    required int offset,
  }) {
    final apiTag = _toApiTag(tag);
    final include = (types.map((t) => t.name).toList()..sort()).join(',');
    final key = 'related|$apiTag|$include|$sort|$offset';
    return _cached<RelatedTagsPage>(
      key,
      (json) {
        final map = json as Map<String, dynamic>;
        return RelatedTagsPage(
          items: (map['items'] as List<dynamic>).cast<Map<String, dynamic>>().map(RelatedTagItem.fromJson).toList(),
          hasMore: map['hasMore'] as bool? ?? false,
        );
      },
      (page) => {
        'items': page.items.map((e) => e.toJson()).toList(),
        'hasMore': page.hasMore,
      },
      () async {
        final uri = Uri.https('dbtagger.com', '/api/related', {
          'tag': apiTag,
          'include': include,
          'sort': sort,
          'limit': '$_relatedPageSize',
          'offset': '$offset',
        });
        final res = await _client.get(uri).timeout(const Duration(seconds: 15));
        if (res.statusCode < 200 || res.statusCode >= 300) {
          throw Exception('dbtagger related ${res.statusCode}');
        }
        final data = jsonDecode(res.body) as Map<String, dynamic>;
        final results = (data['results'] as List<dynamic>? ?? const []).cast<Map<String, dynamic>>();
        return RelatedTagsPage(
          items: results.map((result) {
            final name = result['name'] as String;
            final display = result['display_name'] as String? ?? name;
            return RelatedTagItem(
              suggestion: TagSuggestionItem(
                value: name,
                label: display.replaceAll('_', ' '),
                postCount: (result['post_count'] as num?)?.toInt() ?? 0,
                category: _dbTaggerCategory(result['type'] as String?),
              ),
              sharedPosts: (result['common_count'] as num?)?.toInt() ?? 0,
              scores: (result['scores'] as Map<String, dynamic>? ?? const {})
                  .map((k, v) => MapEntry(k, (v as num).toDouble())),
            );
          }).toList(),
          hasMore: data['has_more'] as bool? ?? false,
        );
      },
    );
  }
}
