<script lang="ts">
	import { ContextMenu as ContextMenuPrimitive } from "bits-ui";

	let { open = $bindable(false), children, ...restProps }: ContextMenuPrimitive.RootProps = $props();

	// a shield behind the open menu, so the tap that closes it doesn't also press what's under it. it stays a
	// moment after closing, since the menu closes as the finger goes down and the click comes as it lifts
	const SHIELD_LINGER_MS = 350;
	let shielded = $state(false);
	$effect(() => {
		if (open) {
			shielded = true;
			return;
		}
		const timer = setTimeout(() => (shielded = false), SHIELD_LINGER_MS);
		return () => clearTimeout(timer);
	});
</script>

<ContextMenuPrimitive.Root bind:open {...restProps}>
	{@render children?.()}
	{#if shielded}
		<ContextMenuPrimitive.Portal>
			<!-- under the menu itself, which is z-50 -->
			<div class="pointer-events-auto fixed inset-0 z-45" role="presentation" oncontextmenu={(e) => e.preventDefault()}></div>
		</ContextMenuPrimitive.Portal>
	{/if}
</ContextMenuPrimitive.Root>
