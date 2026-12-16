import { E as escape_html, c as attr_class, h as ensure_array_like, p as derived, v as stringify, w as clsx } from "./internal.js";
import { G as TAG_COLOURS, Pt as persisted, ln as toast, mn as buttonVariants, n as BaseSidebar, pn as Button } from "./check.js";
import { a as Popover_content, i as Popover_trigger, n as Slider, o as Input, r as Popover, t as Checkbox } from "./checkbox.js";
import { t as Progress } from "./progress.js";
import { t as page } from "./state.js";
import { n as candidateActions } from "./promptGenerator.svelte.js";
import "@tauri-apps/plugin-clipboard-manager";
import { Channel, invoke } from "@tauri-apps/api/core";
import "@tauri-apps/api/webview";
// src/lib/state/tagger.svelte.ts
var TAGGER_MODELS = [
	{
		value: "wd",
		label: "WD EVA02-Large v3",
		size: "1.26 GB"
	},
	{
		value: "pixai",
		label: "PixAI v1.0",
		size: "982 MB"
	},
	{
		value: "camie",
		label: "Camie v2",
		size: "789 MB"
	},
	{
		value: "kagami",
		label: "Kagami-24k",
		size: "660 MB"
	}
];
var taggerPage = await persisted("tags-page.json", {
	models: ["wd"],
	threshold: .35,
	categories: [
		"tag",
		"character",
		"copyright",
		"artist",
		"meta",
		"rating"
	]
});
var taggerDownloads = Object.fromEntries(TAGGER_MODELS.map(({ value }) => [value, {
	downloaded: null,
	progress: null
}]));
async function downloadTagger(model) {
	const onProgress = new Channel();
	onProgress.onmessage = (progress) => taggerDownloads[model].progress = progress;
	taggerDownloads[model].progress = {
		downloaded: 0,
		total: null
	};
	try {
		await invoke("tagger_download_model", {
			model,
			onProgress
		});
		taggerDownloads[model].downloaded = true;
	} finally {
		taggerDownloads[model].progress = null;
	}
}
async function deleteTagger(model) {
	await invoke("tagger_delete_model", { model });
	taggerDownloads[model].downloaded = false;
}
// src/lib/components/ImageTagger.svelte
function ImageTagger($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { visible } = $$props;
		const CATEGORIES = [
			{
				value: "tag",
				label: "General"
			},
			{
				value: "character",
				label: "Character"
			},
			{
				value: "copyright",
				label: "Copyright"
			},
			{
				value: "artist",
				label: "Artist"
			},
			{
				value: "meta",
				label: "Meta"
			},
			{
				value: "rating",
				label: "Rating"
			}
		];
		const onPhone = /Android|iPhone|iPad/i.test(navigator.userAgent) || /Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1;
		let drawerOpen = false;
		let link = "";
		let results = {};
		let deleteArmed = null;
		let downloadErrors = {};
		function startDownload(model) {
			delete downloadErrors[model];
			downloadTagger(model).catch((error) => downloadErrors[model] = String(error));
		}
		const downloadedModels = derived(() => TAGGER_MODELS.filter(({ value }) => taggerDownloads[value].downloaded));
		const shownModels = derived(() => downloadedModels().filter(({ value }) => taggerPage.models.includes(value)));
		function toggleModel(model) {
			taggerPage.models = taggerPage.models.includes(model) ? taggerPage.models.filter((each) => each !== model) : [...taggerPage.models, model];
		}
		const tagLists = derived(() => shownModels().flatMap(({ value }) => {
			const result = results[value];
			if (!result || !("tags" in result)) return [];
			const list = shownTags(result.tags).filter((tag) => tag.category !== "rating").map((tag) => ({
				value: plainName(tag),
				category: tag.category,
				generated: true
			}));
			return list.length ? [list] : [];
		}));
		async function generate() {
			if (!candidateActions.generateFromTags) return;
			await candidateActions.generateFromTags(tagLists());
			toast.success("Generations started in gallery");
		}
		const plainName = (tag) => /[a-z0-9]{2}/i.test(tag.name) ? tag.name.replaceAll("_", " ") : tag.name;
		const shownTags = (tags) => tags.filter((tag) => tag.score >= taggerPage.threshold && taggerPage.categories.includes(tag.category));
		function toggleCategory(category) {
			taggerPage.categories = taggerPage.categories.includes(category) ? taggerPage.categories.filter((each) => each !== category) : [...taggerPage.categories, category];
		}
		function pressDelete(model) {
			if (deleteArmed !== model) {
				deleteArmed = model;
				return;
			}
			deleteArmed = null;
			delete results[model];
			deleteTagger(model).catch((error) => downloadErrors[model] = String(error));
		}
		let $$settled = true;
		let $$inner_renderer;
		function $$render_inner($$renderer) {
			$$renderer.push(`<div class="flex h-full">`);
			{
				function footer($$renderer) {
					Button($$renderer, {
						disabled: !tagLists().length || !candidateActions.generateFromTags,
						title: "An image for each model's tags with the gallery's preview settings",
						onclick: generate,
						children: ($$renderer) => {
							$$renderer.push(`<!---->Generate ${escape_html(tagLists().length || "")}`);
						},
						$$slots: { default: true }
					});
				}
				BaseSidebar($$renderer, {
					icon: "🏷️",
					title: "image",
					get open() {
						return drawerOpen;
					},
					set open($$value) {
						drawerOpen = $$value;
						$$settled = false;
					},
					footer,
					children: ($$renderer) => {
						$$renderer.push(`<input type="file" accept="image/*" class="hidden"/> <button${attr_class(clsx(["grid w-full place-items-center overflow-hidden rounded-lg border border-dashed border-foreground/30 bg-background hover:border-foreground/60", "aspect-square"]))} title="Choose an image">`);
						$$renderer.push(`<!--[-1--><span class="px-4 text-center text-sm opacity-60">Drop, paste or click to choose an image, or paste a post link</span>`);
						$$renderer.push(`<!--]--></button> <form class="flex gap-1">`);
						Input($$renderer, {
							name: "taggerLink",
							placeholder: "Danbooru, Gelbooru or Pixiv link",
							get value() {
								return link;
							},
							set value($$value) {
								link = $$value;
								$$settled = false;
							}
						});
						$$renderer.push(`<!----> `);
						Button($$renderer, {
							type: "submit",
							variant: "outline",
							size: "sm",
							class: "h-9",
							disabled: !link.trim(),
							title: "Fetch the image",
							children: ($$renderer) => {
								$$renderer.push(`<!--[-1-->↵`);
								$$renderer.push(`<!--]-->`);
							},
							$$slots: { default: true }
						});
						$$renderer.push(`<!----></form> `);
						$$renderer.push("<!--[-1-->");
						$$renderer.push(`<!--]--> <div class="flex flex-col gap-2"><span class="text-sm">Models</span> `);
						if (onPhone) $$renderer.push(`<!--[0--><span class="text-xs opacity-60">The image taggers only run on desktop for now</span>`);
						else $$renderer.push("<!--[-1-->");
						$$renderer.push(`<!--]--> <!--[-->`);
						const each_array = ensure_array_like(TAGGER_MODELS);
						for (let $$index = 0, $$length = each_array.length; $$index < $$length; $$index++) {
							let model = each_array[$$index];
							const download = taggerDownloads[model.value];
							$$renderer.push(`<div class="flex flex-col gap-1 rounded-lg border p-2 text-sm"><div class="flex items-center gap-2"><span class="min-w-0 flex-1 truncate">${escape_html(model.label)}</span> `);
							if (download.downloaded) {
								$$renderer.push("<!--[0-->");
								Button($$renderer, {
									variant: deleteArmed === model.value ? "destructive" : "ghost",
									size: "xs",
									title: "Delete its download",
									onclick: () => pressDelete(model.value),
									children: ($$renderer) => {
										$$renderer.push(`<!---->${escape_html(deleteArmed === model.value ? "Delete?" : "🗑️")}`);
									},
									$$slots: { default: true }
								});
							} else if (download.downloaded === false && !download.progress) {
								$$renderer.push("<!--[1-->");
								Button($$renderer, {
									variant: "outline",
									size: "xs",
									disabled: onPhone,
									onclick: () => startDownload(model.value),
									children: ($$renderer) => {
										$$renderer.push(`<!---->⬇️ ${escape_html(model.size)}`);
									},
									$$slots: { default: true }
								});
							} else $$renderer.push("<!--[-1-->");
							$$renderer.push(`<!--]--></div> `);
							if (downloadErrors[model.value]) $$renderer.push(`<!--[0--><span class="text-xs text-destructive">⚠️ ${escape_html(downloadErrors[model.value])}</span>`);
							else $$renderer.push("<!--[-1-->");
							$$renderer.push(`<!--]--> `);
							if (download.progress) {
								$$renderer.push("<!--[0-->");
								Progress($$renderer, {
									value: download.progress.total ? download.progress.downloaded : null,
									max: download.progress.total ?? 100
								});
								$$renderer.push(`<!----> <span class="text-xs opacity-60">${escape_html(Math.round(download.progress.downloaded / 1e6))}${escape_html(download.progress.total ? ` / ${Math.round(download.progress.total / 1e6)}` : "")} MB</span>`);
							} else $$renderer.push("<!--[-1-->");
							$$renderer.push(`<!--]--></div>`);
						}
						$$renderer.push(`<!--]--></div>`);
					},
					$$slots: {
						footer: true,
						default: true
					}
				});
			}
			$$renderer.push(`<!----> <section class="isolate flex min-w-0 flex-1 flex-col overflow-y-auto px-3 pb-3 max-md:pb-15"><div class="sticky top-0 z-10 -mx-3 mb-3 flex flex-wrap items-center gap-1 bg-background px-3 py-3 md:pl-8">`);
			if (Popover) {
				$$renderer.push("<!--[-->");
				Popover($$renderer, {
					children: ($$renderer) => {
						if (Popover_trigger) {
							$$renderer.push("<!--[-->");
							Popover_trigger($$renderer, {
								class: buttonVariants({
									variant: "outline",
									size: "sm"
								}),
								children: ($$renderer) => {
									$$renderer.push(`<!---->🤖 ${escape_html(taggerPage.models.length === 1 ? TAGGER_MODELS.find((model) => model.value === taggerPage.models[0])?.label : `${taggerPage.models.length} models`)} ▾`);
								},
								$$slots: { default: true }
							});
							$$renderer.push("<!--]-->");
						} else {
							$$renderer.push("<!--[!-->");
							$$renderer.push("<!--]-->");
						}
						$$renderer.push(` `);
						if (Popover_content) {
							$$renderer.push("<!--[-->");
							Popover_content($$renderer, {
								align: "start",
								class: "flex w-auto flex-col gap-1 p-2",
								children: ($$renderer) => {
									$$renderer.push(`<!--[-->`);
									const each_array_1 = ensure_array_like(TAGGER_MODELS);
									for (let $$index_1 = 0, $$length = each_array_1.length; $$index_1 < $$length; $$index_1++) {
										let model = each_array_1[$$index_1];
										$$renderer.push(`<label class="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-muted">`);
										Checkbox($$renderer, {
											checked: taggerPage.models.includes(model.value),
											onCheckedChange: () => toggleModel(model.value)
										});
										$$renderer.push(`<!----> ${escape_html(model.label)}${escape_html(taggerDownloads[model.value].downloaded ? "" : " (not downloaded)")}</label>`);
									}
									$$renderer.push(`<!--]-->`);
								},
								$$slots: { default: true }
							});
							$$renderer.push("<!--]-->");
						} else {
							$$renderer.push("<!--[!-->");
							$$renderer.push("<!--]-->");
						}
					},
					$$slots: { default: true }
				});
				$$renderer.push("<!--]-->");
			} else {
				$$renderer.push("<!--[!-->");
				$$renderer.push("<!--]-->");
			}
			$$renderer.push(` `);
			if (Popover) {
				$$renderer.push("<!--[-->");
				Popover($$renderer, {
					children: ($$renderer) => {
						if (Popover_trigger) {
							$$renderer.push("<!--[-->");
							Popover_trigger($$renderer, {
								class: buttonVariants({
									variant: "outline",
									size: "sm"
								}),
								children: ($$renderer) => {
									$$renderer.push(`<!---->🎚️ ${escape_html(Math.round(taggerPage.threshold * 100))}% ▾`);
								},
								$$slots: { default: true }
							});
							$$renderer.push("<!--]-->");
						} else {
							$$renderer.push("<!--[!-->");
							$$renderer.push("<!--]-->");
						}
						$$renderer.push(` `);
						if (Popover_content) {
							$$renderer.push("<!--[-->");
							Popover_content($$renderer, {
								align: "start",
								class: "flex w-64 flex-col gap-2",
								children: ($$renderer) => {
									$$renderer.push(`<span class="text-sm">Shows tags the model is at least this sure of</span> `);
									Slider($$renderer, {
										type: "single",
										min: .05,
										max: .95,
										step: .01,
										get value() {
											return taggerPage.threshold;
										},
										set value($$value) {
											taggerPage.threshold = $$value;
											$$settled = false;
										}
									});
									$$renderer.push(`<!---->`);
								},
								$$slots: { default: true }
							});
							$$renderer.push("<!--]-->");
						} else {
							$$renderer.push("<!--[!-->");
							$$renderer.push("<!--]-->");
						}
					},
					$$slots: { default: true }
				});
				$$renderer.push("<!--]-->");
			} else {
				$$renderer.push("<!--[!-->");
				$$renderer.push("<!--]-->");
			}
			$$renderer.push(` `);
			if (Popover) {
				$$renderer.push("<!--[-->");
				Popover($$renderer, {
					children: ($$renderer) => {
						if (Popover_trigger) {
							$$renderer.push("<!--[-->");
							Popover_trigger($$renderer, {
								class: buttonVariants({
									variant: "outline",
									size: "sm"
								}),
								children: ($$renderer) => {
									$$renderer.push(`<!---->🗂️ Categories ▾`);
								},
								$$slots: { default: true }
							});
							$$renderer.push("<!--]-->");
						} else {
							$$renderer.push("<!--[!-->");
							$$renderer.push("<!--]-->");
						}
						$$renderer.push(` `);
						if (Popover_content) {
							$$renderer.push("<!--[-->");
							Popover_content($$renderer, {
								align: "start",
								class: "flex w-auto flex-col gap-1 p-1",
								children: ($$renderer) => {
									$$renderer.push(`<!--[-->`);
									const each_array_2 = ensure_array_like(CATEGORIES);
									for (let $$index_2 = 0, $$length = each_array_2.length; $$index_2 < $$length; $$index_2++) {
										let category = each_array_2[$$index_2];
										Button($$renderer, {
											variant: taggerPage.categories.includes(category.value) ? "secondary" : "ghost",
											size: "sm",
											class: "justify-start",
											style: `color: ${stringify(TAG_COLOURS[category.value] ?? "inherit")}`,
											onclick: () => toggleCategory(category.value),
											children: ($$renderer) => {
												$$renderer.push(`<!---->${escape_html(taggerPage.categories.includes(category.value) ? "✓ " : "")}${escape_html(category.label)}`);
											},
											$$slots: { default: true }
										});
									}
									$$renderer.push(`<!--]-->`);
								},
								$$slots: { default: true }
							});
							$$renderer.push("<!--]-->");
						} else {
							$$renderer.push("<!--[!-->");
							$$renderer.push("<!--]-->");
						}
					},
					$$slots: { default: true }
				});
				$$renderer.push("<!--]-->");
			} else {
				$$renderer.push("<!--[!-->");
				$$renderer.push("<!--]-->");
			}
			$$renderer.push(`</div> `);
			$$renderer.push(`<!--[0--><p class="m-auto text-sm opacity-60">Drop, paste or choose an image, or paste a Danbooru, Gelbooru or Pixiv link to tag it</p>`);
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
// src/routes/tags/+page.svelte
function _page($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		ImageTagger($$renderer, { visible: page.route.id === "/tags" });
	});
}
export { _page as t };
