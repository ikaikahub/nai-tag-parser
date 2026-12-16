import { C as attr, E as escape_html, I as snapshot, f as bind_props, h as ensure_array_like, l as attr_style } from "./internal.js";
import { G as TAG_COLOURS, J as typeCategory, K as suggestRelatedTags, Nt as settings, W as RELATED_TAG_TYPES, an as parseTags, i as Spinner, kt as RELATED_TAG_SORTS, n as BaseSidebar, pn as Button } from "./check.js";
import { n as PromptEditor, t as SelectMenu } from "./SelectMenu.js";
import { t as page } from "./state.js";
import { c as promptPage } from "./promptGenerator.svelte.js";
import { openUrl } from "@tauri-apps/plugin-opener";
// src/lib/components/TagTypeToggles.svelte
function TagTypeToggles($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { types = void 0 } = $$props;
		const TYPE_LABELS = {
			general: "General",
			character: "Character",
			copyright: "Copyright",
			artist: "Artist",
			meta: "Meta"
		};
		function toggle(type) {
			types = types.includes(type) ? types.filter((selected) => selected !== type) : [...types, type];
		}
		$$renderer.push(`<div class="flex flex-wrap gap-1"><!--[-->`);
		const each_array = ensure_array_like(RELATED_TAG_TYPES);
		for (let $$index = 0, $$length = each_array.length; $$index < $$length; $$index++) {
			let type = each_array[$$index];
			const selected = types.includes(type);
			const colour = TAG_COLOURS[typeCategory(type)];
			Button($$renderer, {
				variant: "outline",
				size: "xs",
				style: selected ? `color: ${colour}; background-color: color-mix(in oklab, ${colour} 15%, transparent); border-color: color-mix(in oklab, ${colour} 40%, transparent)` : void 0,
				"aria-pressed": selected,
				onclick: () => toggle(type),
				children: ($$renderer) => {
					$$renderer.push(`<!---->${escape_html(selected ? "✓ " : "")}${escape_html(TYPE_LABELS[type])}`);
				},
				$$slots: { default: true }
			});
		}
		$$renderer.push(`<!--]--></div>`);
		bind_props($$props, { types });
	});
}
// src/lib/components/TagSuggester.svelte
function TagSuggester($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { visible, initialQuery } = $$props;
		const SCORE_LABELS = {
			balance: "Balance",
			focus: "Focus",
			novelty: "Novelty",
			common: "Shared",
			coverage: "Coverage",
			overlap: "Overlap",
			affinity: "Affinity",
			conflict: "Conflict",
			utility: "Utility"
		};
		let query = promptPage.suggestQuery;
		let querySelection = {
			start: 0,
			end: 0
		};
		let types = snapshot(promptPage.suggestTypes);
		let results = [];
		let hasMore = false;
		let loading = false;
		let error = "";
		let copiedKey = null;
		let drawerOpen = false;
		let searchVersion = 0;
		async function load(replace) {
			const version = replace ? ++searchVersion : searchVersion;
			if (!query.trim() || !types.length) {
				results = [];
				hasMore = false;
				return;
			}
			loading = true;
			error = "";
			try {
				const page = await suggestRelatedTags(query, types, settings.relatedTagSort, replace ? 0 : results.length);
				if (version !== searchVersion) return;
				results = replace ? page.items : [...results, ...page.items];
				hasMore = page.hasMore;
			} catch (loadError) {
				if (version !== searchVersion) return;
				error = `Couldn't load related tags: ${loadError instanceof Error ? loadError.message : loadError}`;
			} finally {
				if (version === searchVersion) loading = false;
			}
		}
		function formatScore(sort, value) {
			if (sort === "common") return value.toLocaleString();
			if (sort === "affinity" || sort === "novelty") return `×${value.toFixed(2)}`;
			return `${(value * 100).toFixed(1)}%`;
		}
		const promptTag = (tag) => /[a-z0-9]{2}/i.test(tag.value) ? tag.value.replaceAll("_", " ") : tag.value;
		async function copy(text, copied) {
			await navigator.clipboard.writeText(text);
			copiedKey = copied;
			setTimeout(() => {
				if (copiedKey === copied) copiedKey = null;
			}, 1500);
		}
		function statsTooltip(tag) {
			const scores = RELATED_TAG_SORTS.filter((sort) => sort.value !== "common").map((sort) => `${SCORE_LABELS[sort.value]}: ${formatScore(sort.value, tag.scores[sort.value])}`);
			return [
				`Copy ${tag.label}`,
				"",
				`Shared posts: ${tag.sharedPosts.toLocaleString()}`,
				...scores
			].join("\n");
		}
		let $$settled = true;
		let $$inner_renderer;
		function $$render_inner($$renderer) {
			$$renderer.push(`<div class="flex h-full">`);
			BaseSidebar($$renderer, {
				icon: "🔎",
				title: "tag search",
				get open() {
					return drawerOpen;
				},
				set open($$value) {
					drawerOpen = $$value;
					$$settled = false;
				},
				children: ($$renderer) => {
					$$renderer.push(`<div class="flex flex-col gap-1"><span class="text-sm">Tag</span> `);
					PromptEditor($$renderer, {
						placeholder: "1girl",
						singleTag: true,
						get value() {
							return query;
						},
						set value($$value) {
							query = $$value;
							$$settled = false;
						},
						get selection() {
							return querySelection;
						},
						set selection($$value) {
							querySelection = $$value;
							$$settled = false;
						}
					});
					$$renderer.push(`<!----></div> <div class="flex flex-col gap-1"><span class="text-sm">Types</span> `);
					TagTypeToggles($$renderer, {
						get types() {
							return types;
						},
						set types($$value) {
							types = $$value;
							$$settled = false;
						}
					});
					$$renderer.push(`<!----></div> <div class="flex flex-col gap-1"><span class="text-sm">Choose tags</span> `);
					SelectMenu($$renderer, {
						options: RELATED_TAG_SORTS,
						class: "w-full",
						get value() {
							return settings.relatedTagSort;
						},
						set value($$value) {
							settings.relatedTagSort = $$value;
							$$settled = false;
						}
					});
					$$renderer.push(`<!----></div> <span class="text-xs opacity-60">Click a tag to copy it, or 📋 to copy it with every tag above it. Hover a tag for its stats. Related tags and stats come from dbtagger's Danbooru data.</span>`);
				},
				$$slots: { default: true }
			});
			$$renderer.push(`<!----> <section class="flex min-w-0 flex-1 flex-col gap-1 overflow-y-auto p-3 max-md:pb-15">`);
			if (results.length) $$renderer.push(`<!--[0--><div class="flex gap-1 text-xs font-semibold opacity-60"><span class="w-6 shrink-0"></span> <div class="grid flex-1 grid-cols-[minmax(0,1fr)_4.5rem_4rem] gap-2 px-2 md:grid-cols-[minmax(0,1fr)_5rem_5.5rem_5rem]"><span>Tag</span> <span class="text-right">Posts</span> <span class="max-md:hidden">Type</span> <span class="text-right">${escape_html(SCORE_LABELS[settings.relatedTagSort])}</span></div> <span class="w-13 shrink-0"></span></div>`);
			else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--> `);
			const each_array = ensure_array_like(results);
			if (each_array.length !== 0) {
				$$renderer.push("<!--[-->");
				for (let index = 0, $$length = each_array.length; index < $$length; index++) {
					let tag = each_array[index];
					const upToKey = `up-to:${tag.value}`;
					$$renderer.push(`<div class="flex items-center gap-1 rounded-lg hover:bg-card">`);
					Button($$renderer, {
						variant: "ghost",
						size: "icon-xs",
						class: "shrink-0",
						title: "Copy this tag and every tag above it",
						onclick: () => copy(results.slice(0, index + 1).map(promptTag).join(", "), upToKey),
						children: ($$renderer) => {
							$$renderer.push(`<!---->${escape_html(copiedKey === upToKey ? "✅" : "📋")}`);
						},
						$$slots: { default: true }
					});
					$$renderer.push(`<!----> <button class="grid min-w-0 flex-1 cursor-pointer grid-cols-[minmax(0,1fr)_4.5rem_4rem] items-center md:grid-cols-[minmax(0,1fr)_5rem_5.5rem_5rem] gap-2 px-2 py-1 text-left text-sm"${attr("title", statsTooltip(tag))}><span class="truncate"${attr_style("", { color: TAG_COLOURS[tag.category] })}>${escape_html(copiedKey === tag.value ? "✅ Copied" : tag.label)}</span> <span class="text-right tabular-nums opacity-70">${escape_html(tag.postCount.toLocaleString())}</span> <span class="opacity-70 max-md:hidden">${escape_html(tag.category === "tag" ? "general" : tag.category)}</span> <span class="text-right tabular-nums">${escape_html(formatScore(settings.relatedTagSort, tag.scores[settings.relatedTagSort]))}</span></button> `);
					Button($$renderer, {
						variant: "ghost",
						size: "icon-xs",
						class: "shrink-0",
						title: "Open the Danbooru wiki page",
						onclick: () => openUrl(`https://danbooru.donmai.us/wiki_pages/${encodeURIComponent(tag.value)}`),
						children: ($$renderer) => {
							$$renderer.push(`<!---->↗`);
						},
						$$slots: { default: true }
					});
					$$renderer.push(`<!----> `);
					Button($$renderer, {
						variant: "ghost",
						size: "icon-xs",
						class: "shrink-0",
						title: "Search Gelbooru for this tag",
						onclick: () => openUrl(`https://gelbooru.com/index.php?page=post&s=list&tags=${encodeURIComponent(tag.value)}`),
						children: ($$renderer) => {
							$$renderer.push(`<!---->🔎`);
						},
						$$slots: { default: true }
					});
					$$renderer.push(`<!----></div>`);
				}
			} else {
				$$renderer.push("<!--[!-->");
				if (!loading) $$renderer.push(`<!--[0--><p class="text-sm opacity-50">${escape_html(query.trim() ? types.length ? "No related tags found." : "Pick at least one tag type." : "Type a tag to see what goes with it.")}</p>`);
				else $$renderer.push("<!--[-1-->");
				$$renderer.push(`<!--]-->`);
			}
			$$renderer.push(`<!--]--> `);
			if (error) $$renderer.push(`<!--[0--><span class="text-sm text-destructive">⚠️ ${escape_html(error)}</span>`);
			else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--> `);
			if (loading) {
				$$renderer.push("<!--[0-->");
				Spinner($$renderer, { class: "size-6 self-center" });
			} else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--> `);
			if (hasMore && !loading) {
				$$renderer.push("<!--[0-->");
				Button($$renderer, {
					variant: "outline",
					size: "sm",
					class: "self-center",
					onclick: () => load(false),
					children: ($$renderer) => {
						$$renderer.push(`<!---->Show more`);
					},
					$$slots: { default: true }
				});
			} else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--></section></div>`);
		}
		do {
			$$settled = true;
			$$inner_renderer = $$renderer.copy();
			$$render_inner($$inner_renderer);
		} while (!$$settled);
		$$renderer.subsume($$inner_renderer);
	});
}
// src/routes/suggest/+page.svelte
function _page($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		const lastInputTag = parseTags(promptPage.tags).at(-1) ?? "";
		TagSuggester($$renderer, {
			visible: page.route.id === "/suggest",
			initialQuery: lastInputTag
		});
	});
}
export { _page as t };
