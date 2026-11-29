<script lang="ts">
  import { page } from '$app/state';
  import PromptGenerator from '$lib/components/PromptGenerator.svelte';
</script>

<PromptGenerator visible={page.route.id === '/prompts'} />
