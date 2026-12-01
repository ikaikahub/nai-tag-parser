<script lang="ts">
  import { isBlacklisted, toggleBlacklist } from '$lib/state/settings.svelte';
  import type { CandidateTag } from '$lib/state/promptGenerator.svelte';
  import { TAG_COLOURS } from '$lib/tagSuggestions';

  // a TIPO candidate's tags, each in its Danbooru colour. clicking one blacklists it and strikes it out wherever it
  // shows. a caption shows as plain text, after the tags when Append put them in front of it
  let { tags, text, appended }: { tags: readonly CandidateTag[]; text: string | null; appended: boolean } = $props();

  const showsTags = $derived(text === null || (appended && tags.length > 0));
</script>

<!-- a span rather than a button, so a long tag wraps across lines like the rest of the text -->
{#snippet tag(candidateTag: CandidateTag)}
  {@const struck = isBlacklisted(candidateTag.value)}
  {@const toggle = () => toggleBlacklist(candidateTag.value)}
  <span
    role="button"
    tabindex="0"
    class={['cursor-pointer hover:underline', struck && 'line-through opacity-40']}
    style:color={TAG_COLOURS[candidateTag.category]}
    title={struck ? 'Blacklisted, click to allow it again' : 'Click to blacklist'}
    onclick={toggle}
    onkeydown={(event) => (event.key === 'Enter' || event.key === ' ') && (event.preventDefault(), toggle())}
    >{candidateTag.category === 'artist' ? `@${candidateTag.value}` : candidateTag.value}</span
  >
{/snippet}

{#if showsTags}{#each tags as candidateTag, index (candidateTag.value)}{index ? ', ' : ''}{@render tag(candidateTag)}{/each}{/if}{#if text !== null}<span
    class={['whitespace-pre-line', showsTags && 'mt-2 block']}>{text}</span
  >{/if}
