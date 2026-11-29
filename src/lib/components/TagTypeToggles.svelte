<script lang="ts">
  import { RELATED_TAG_TYPES, TAG_COLOURS, typeCategory, type RelatedTagType } from '$lib/tagSuggestions';

  let { types = $bindable() }: { types: RelatedTagType[] } = $props();

  const TYPE_LABELS: Record<RelatedTagType, string> = {
    general: 'General',
    character: 'Character',
    copyright: 'Copyright',
    artist: 'Artist',
    meta: 'Meta',
  };

  function toggle(type: RelatedTagType) {
    types = types.includes(type) ? types.filter((selected) => selected !== type) : [...types, type];
  }
</script>

<div class="flex flex-wrap gap-1">
  {#each RELATED_TAG_TYPES as type (type)}
    {@const selected = types.includes(type)}
    {@const colour = TAG_COLOURS[typeCategory(type)]}
    <!-- a picked type is tinted with its Danbooru colour -->
    <button
      class="btn btn-xs"
      style:color={selected ? colour : undefined}
      style:background-color={selected ? `color-mix(in oklab, ${colour} 15%, transparent)` : undefined}
      style:border-color={selected ? `color-mix(in oklab, ${colour} 40%, transparent)` : undefined}
      aria-pressed={selected}
      onclick={() => toggle(type)}
    >
      {selected ? '✓ ' : ''}{TYPE_LABELS[type]}
    </button>
  {/each}
</div>
