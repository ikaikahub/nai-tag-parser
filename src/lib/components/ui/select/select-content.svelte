<script lang="ts">
	import { Select as SelectPrimitive } from "bits-ui";
	import { cn, type WithoutChild } from "$lib/utils.js";
	import type { WithoutChildrenOrChild } from "$lib/utils.js";
	import SelectPortal from "./select-portal.svelte";
	import SelectScrollDownButton from "./select-scroll-down-button.svelte";
	import SelectScrollUpButton from "./select-scroll-up-button.svelte";
	import type { ComponentProps } from "svelte";

	const VIEWPORT_PADDING = 8;

	let {
		ref = $bindable(null),
		class: className,
		sideOffset = 4,
		portalProps,
		children,
		preventScroll = true,
		...restProps
	}: WithoutChild<SelectPrimitive.ContentProps> & {
		portalProps?: WithoutChildrenOrChild<ComponentProps<typeof SelectPortal>>;
	} = $props();

	// when a long list like Sampler is clipped on a single side of the trigger, expand it across the trigger
	// so it can use the full viewport height, and keep it clamped inside the viewport as Floating UI repositions it
	$effect(() => {
		const element = ref;
		const wrapper = element?.parentElement;
		if (!element || !wrapper) return;

		let expanded = false;
		const clamp = () => {
			if (wrapper.style.transform.includes("-200%")) return;
			const side = element.dataset.side;
			if (side !== "top" && side !== "bottom") return;

			const viewportHeight = document.documentElement.clientHeight || window.innerHeight;
			const maxHeight = viewportHeight - VIEWPORT_PADDING * 2;
			if (!expanded) {
				const viewport = element.querySelector<HTMLElement>("[data-select-viewport]");
				const overflow = Math.max(
					element.scrollHeight - element.clientHeight,
					viewport ? viewport.scrollHeight - viewport.clientHeight : 0
				);
				if (overflow <= 1) return;
				expanded = true;
				element.style.maxHeight = `${maxHeight}px`;
			}

			const wrapperTop = wrapper.getBoundingClientRect().top;
			const height = Math.min(element.offsetHeight || element.getBoundingClientRect().height, maxHeight);
			const minTop = VIEWPORT_PADDING;
			const maxTop = Math.max(VIEWPORT_PADDING, viewportHeight - VIEWPORT_PADDING - height);
			const clampedTop = Math.min(Math.max(wrapperTop, minTop), maxTop);
			const offset = Math.round(clampedTop - wrapperTop);
			element.style.top = offset ? `${offset}px` : "";
		};

		clamp();
		const styleObserver = new MutationObserver(clamp);
		styleObserver.observe(wrapper, { attributes: true, attributeFilter: ["style"] });
		const sizeObserver = new ResizeObserver(clamp);
		sizeObserver.observe(element);
		return () => {
			styleObserver.disconnect();
			sizeObserver.disconnect();
		};
	});
</script>

<SelectPortal {...portalProps}>
	<SelectPrimitive.Content
		bind:ref
		{sideOffset}
		{preventScroll}
		data-slot="select-content"
		class={cn(
			"bg-popover text-popover-foreground data-open:animate-in data-closed:animate-out data-closed:fade-out-0 data-open:fade-in-0 data-closed:zoom-out-95 data-open:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 ring-foreground/10 min-w-36 rounded-md shadow-md ring-1 duration-100 relative z-50 max-h-(--bits-select-content-available-height) origin-(--bits-select-content-transform-origin) overflow-x-hidden overflow-y-auto",
			className
		)}
		{...restProps}
	>
		<SelectScrollUpButton />
		<SelectPrimitive.Viewport
			class={cn(
				"h-(--bits-select-anchor-height) w-full min-w-(--bits-select-anchor-width) scroll-my-1"
			)}
		>
			{@render children?.()}
		</SelectPrimitive.Viewport>
		<SelectScrollDownButton />
	</SelectPrimitive.Content>
</SelectPortal>
