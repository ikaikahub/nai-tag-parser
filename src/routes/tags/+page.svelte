<script lang="ts">
  import { page } from '$app/state';
  import ImageTagger from '$lib/components/ImageTagger.svelte';
</script>

<ImageTagger visible={page.route.id === '/tags'} />
