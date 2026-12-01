<script lang="ts">
  import { page } from '$app/state';
  import TagSuggester from '$lib/components/TagSuggester.svelte';
  import { promptPage } from '$lib/state/promptGenerator.svelte';
  import { parseTags } from '$lib/tags';

  // starts from the last tag in the Prompts tab's Input
  const lastInputTag = parseTags(promptPage.tags).at(-1) ?? '';
</script>

<TagSuggester visible={page.route.id === '/suggest'} initialQuery={lastInputTag} />
