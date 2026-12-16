// Pure tag normalization, splitting, and grouping helpers.

List<String> parseTags(String text) {
  final seen = <String>{};
  final tags = <String>[];
  for (final raw in text.split(RegExp(r'[,\n]'))) {
    final trimmed = raw.trim();
    if (trimmed.isNotEmpty && seen.add(trimmed)) {
      tags.add(trimmed);
    }
  }
  return tags;
}

String formatTags(List<String> tags) => tags.join(', ');

String joinTags(List<String> parts) {
  final cleaned = <String>[];
  for (final part in parts) {
    final trimmed = part.trim().replaceFirst(RegExp(r',$'), '');
    if (trimmed.isNotEmpty) cleaned.add(trimmed);
  }
  return cleaned.join(', ');
}

/// Normalizes spaces, underscores, and casing so equivalent tags share one key.
String tagKey(String tag) {
  return tag.trim().toLowerCase().replaceAll('_', ' ').replaceAll(RegExp(r'\s+'), ' ');
}

class GroupedTagItem<T> {
  final T item;
  final bool reordered;

  const GroupedTagItem({required this.item, required this.reordered});
}

/// Groups items that share the exact same set of tag keys in any order.
List<List<GroupedTagItem<T>>> groupSameTags<T>(
  List<T> items,
  List<String> Function(T item) tagsOf,
) {
  final groups = <String, ({String order, List<GroupedTagItem<T>> members})>{};
  for (final item in items) {
    final keys = <String>[];
    final seen = <String>{};
    for (final raw in tagsOf(item)) {
      final key = tagKey(raw);
      if (key.isNotEmpty && seen.add(key)) keys.add(key);
    }
    final order = keys.join(',');
    final sorted = [...keys]..sort();
    final canonical = sorted.join(',');
    final existing = groups[canonical];
    if (existing != null) {
      existing.members.add(GroupedTagItem(item: item, reordered: order != existing.order));
    } else {
      groups[canonical] = (
        order: order,
        members: [GroupedTagItem(item: item, reordered: false)],
      );
    }
  }
  return groups.values.map((group) => group.members).toList();
}
