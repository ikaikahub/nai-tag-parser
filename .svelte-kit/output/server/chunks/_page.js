import { C as attr, E as escape_html, I as snapshot, _ as spread_props, c as attr_class, f as bind_props, g as props_id, h as ensure_array_like, l as attr_style, m as element, o as tick, p as derived, u as attributes, v as stringify, w as clsx } from "./internal.js";
import { At as TIPO_FILES, Bn as getEventTargetClosest, Fr as MediaQuery, G as TAG_COLOURS, Gn as createId, Gt as buildPrompt, H as withDropdownLoras, Hn as Portal, Ir as SvelteMap, Kn as noop$1, Lr as SvelteSet, Mt as isBlacklisted, N as saveGeneration, Nt as settings, O as resolveModel, P as anyComfyServerReachable, Qt as tagGroup, R as comfyUnavailable, Rr as mergeProps, U as withoutTurboLora, Un as resolveDirProp, Ur as boxWith, Xt as orderByGroup, _ as GenerationProgress, _n as Popper_layer, a as buildGeneration, an as parseTags, b as formatSeconds, bn as Floating_layer, bt as setupFor, c as estimateSetupSeconds, d as runGeneration, f as setupFromRecord, ft as generationSettings, g as workOf, gn as Popper_layer_force_mount, h as withSeed, hn as cn, i as Spinner, in as joinTags, j as isComfyRecord, k as getGenerationDetails, l as recordSettings, m as withRecordLoras, mn as buttonVariants, n as BaseSidebar, nn as formatTags, on as tagKey, pn as Button, pt as isTurboModel, q as tagCategories, rn as groupSameTags, s as estimateRecordSeconds, u as restoreGenerationSettings, vn as Floating_layer_anchor, vt as prompt, wt as RESOLUTIONS, x as recordTime, xt as switchModel, y as estimateTime, yn as getFloatingContentCSSVars, yt as resetModelSettings, z as handleUnreachable, zt as comfyModel } from "./check.js";
import { A as imageUrl, B as toggleFavourite, C as galleryView, D as refreshHistory, F as countImages, G as Menu_item, H as usePrompt, I as deleteImageRows, J as MenuMenuState, K as DropdownMenuTriggerState, L as selectedEntries, N as refreshAccount, O as sortGalleryBy, P as GALLERY_SORTS, R as selectedImages, S as galleryQuery, U as Badge, W as Switch, Y as MenuRootState, a as ImageIcons, b as gallery, d as GenerationSettings, i as ZoomableImage, j as saveImage, k as copyImage, n as ModelBar, o as ImageMenu, p as SeedField, q as MenuContentState, r as ResolutionPicker, s as referenceActions, t as PresetMenus, w as history, x as galleryFilter, y as deleteImages, z as setFavourite } from "./PresetMenus.js";
import { a as Dialog, n as PromptEditor, r as PromptText, t as SelectMenu } from "./SelectMenu.js";
import { a as Popover_content, i as Popover_trigger, n as Slider, o as Input, r as Popover } from "./checkbox.js";
import { n as ToggleButton, t as Progress } from "./progress.js";
import { t as page } from "./state.js";
import { c as promptPage, i as latestBatch, l as saveCandidate, n as candidateActions, o as newBatch, s as previewProgress, t as addCandidates } from "./promptGenerator.svelte.js";
import { Channel, invoke } from "@tauri-apps/api/core";
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/bits/menu/components/menu.svelte
function Menu($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { open = false, dir, onOpenChange = noop$1, onOpenChangeComplete = noop$1, _internal_variant: variant = "dropdown-menu", _internal_should_skip_exit_animation: shouldSkipExitAnimation = void 0, children } = $$props;
		const root = MenuRootState.create({
			variant: boxWith(() => variant),
			dir: resolveDirProp(() => dir),
			onClose: () => {
				open = false;
				onOpenChange(false);
			},
			shouldSkipExitAnimation: () => shouldSkipExitAnimation?.() ?? false
		});
		MenuMenuState.create({
			open: boxWith(() => open, (v) => {
				open = v;
				onOpenChange(v);
			}),
			onOpenChangeComplete: boxWith(() => onOpenChangeComplete)
		}, root);
		Floating_layer($$renderer, {
			children: ($$renderer) => {
				children?.($$renderer);
				$$renderer.push(`<!---->`);
			},
			$$slots: { default: true }
		});
		bind_props($$props, { open });
	});
}
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/bits/dropdown-menu/components/dropdown-menu-content.svelte
function Dropdown_menu_content$1($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		const uid = props_id($$renderer);
		let { id = createId(uid), child, children, ref = null, loop = true, onInteractOutside = noop$1, onEscapeKeydown = noop$1, onCloseAutoFocus = noop$1, forceMount = false, trapFocus = false, style, $$slots, $$events, ...restProps } = $$props;
		const contentState = MenuContentState.create({
			id: boxWith(() => id),
			loop: boxWith(() => loop),
			ref: boxWith(() => ref, (v) => ref = v),
			onCloseAutoFocus: boxWith(() => onCloseAutoFocus)
		});
		const mergedProps = derived(() => mergeProps(restProps, contentState.props));
		function handleInteractOutside(e) {
			contentState.handleInteractOutside(e);
			if (e.defaultPrevented) return;
			onInteractOutside(e);
			if (e.defaultPrevented) return;
			if (e.target && e.target instanceof Element) {
				const subContentSelector = `[${contentState.parentMenu.root.getBitsAttr("sub-content")}]`;
				if (getEventTargetClosest(e, subContentSelector)) return;
			}
			contentState.parentMenu.onClose();
		}
		function handleEscapeKeydown(e) {
			onEscapeKeydown(e);
			if (e.defaultPrevented) return;
			contentState.parentMenu.onClose();
		}
		if (forceMount) {
			$$renderer.push("<!--[0-->");
			{
				function popper($$renderer, { props, wrapperProps }) {
					const finalProps = mergeProps(props, { style: getFloatingContentCSSVars("dropdown-menu") }, { style });
					if (child) {
						$$renderer.push("<!--[0-->");
						child($$renderer, {
							props: finalProps,
							wrapperProps,
							...contentState.snippetProps
						});
						$$renderer.push(`<!---->`);
					} else {
						$$renderer.push(`<!--[-1--><div${attributes({ ...wrapperProps })}><div${attributes({ ...finalProps })}>`);
						children?.($$renderer);
						$$renderer.push(`<!----></div></div>`);
					}
					$$renderer.push(`<!--]-->`);
				}
				Popper_layer_force_mount($$renderer, spread_props([
					mergedProps(),
					contentState.popperProps,
					{
						ref: contentState.opts.ref,
						enabled: contentState.parentMenu.opts.open.current,
						onInteractOutside: handleInteractOutside,
						onEscapeKeydown: handleEscapeKeydown,
						trapFocus,
						loop,
						forceMount: true,
						id,
						shouldRender: contentState.shouldRender,
						popper,
						$$slots: { popper: true }
					}
				]));
			}
		} else if (!forceMount) {
			$$renderer.push("<!--[1-->");
			{
				function popper($$renderer, { props, wrapperProps }) {
					const finalProps = mergeProps(props, { style: getFloatingContentCSSVars("dropdown-menu") }, { style });
					if (child) {
						$$renderer.push("<!--[0-->");
						child($$renderer, {
							props: finalProps,
							wrapperProps,
							...contentState.snippetProps
						});
						$$renderer.push(`<!---->`);
					} else {
						$$renderer.push(`<!--[-1--><div${attributes({ ...wrapperProps })}><div${attributes({ ...finalProps })}>`);
						children?.($$renderer);
						$$renderer.push(`<!----></div></div>`);
					}
					$$renderer.push(`<!--]-->`);
				}
				Popper_layer($$renderer, spread_props([
					mergedProps(),
					contentState.popperProps,
					{
						ref: contentState.opts.ref,
						open: contentState.parentMenu.opts.open.current,
						onInteractOutside: handleInteractOutside,
						onEscapeKeydown: handleEscapeKeydown,
						trapFocus,
						loop,
						forceMount: false,
						id,
						shouldRender: contentState.shouldRender,
						popper,
						$$slots: { popper: true }
					}
				]));
			}
		} else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]-->`);
		bind_props($$props, { ref });
	});
}
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/bits/menu/components/menu-trigger.svelte
function Menu_trigger($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		const uid = props_id($$renderer);
		let { id = createId(uid), ref = null, child, children, disabled = false, type = "button", $$slots, $$events, ...restProps } = $$props;
		const triggerState = DropdownMenuTriggerState.create({
			id: boxWith(() => id),
			disabled: boxWith(() => disabled ?? false),
			ref: boxWith(() => ref, (v) => ref = v)
		});
		const mergedProps = derived(() => mergeProps(restProps, triggerState.props, { type }));
		Floating_layer_anchor($$renderer, {
			id,
			ref: triggerState.opts.ref,
			children: ($$renderer) => {
				if (child) {
					$$renderer.push("<!--[0-->");
					child($$renderer, { props: mergedProps() });
					$$renderer.push(`<!---->`);
				} else {
					$$renderer.push(`<!--[-1--><button${attributes({ ...mergedProps() })}>`);
					children?.($$renderer);
					$$renderer.push(`<!----></button>`);
				}
				$$renderer.push(`<!--]-->`);
			},
			$$slots: { default: true }
		});
		bind_props($$props, { ref });
	});
}
// src/lib/state/gallerySelection.svelte.ts
var allSelected = {
	active: false,
	total: 0
};
var toggled = new SvelteSet();
var anchor = null;
var isSelected = (id) => allSelected.active !== toggled.has(id);
var selectedCount = () => allSelected.active ? allSelected.total - toggled.size : toggled.size;
function setSelected(id, selected) {
	if (selected !== allSelected.active) toggled.add(id);
	else toggled.delete(id);
}
function toggle(id) {
	setSelected(id, !isSelected(id));
	anchor = id;
}
function selectRange(id) {
	const ids = gallery.feed.items.map((item) => item.id);
	const from = anchor === null ? -1 : ids.indexOf(anchor);
	const to = ids.indexOf(id);
	if (from === -1 || to === -1) return toggle(id);
	for (const rangeId of ids.slice(Math.min(from, to), Math.max(from, to) + 1)) setSelected(rangeId, true);
}
async function selectAll() {
	allSelected.total = await countImages(galleryQuery());
	allSelected.active = true;
	toggled.clear();
}
function clearSelection() {
	allSelected.active = false;
	toggled.clear();
	anchor = null;
}
var currentSelection = () => ({
	all: allSelected.active,
	ids: [...toggled]
});
function toggleMany(ids) {
	const selected = !ids.every(isSelected);
	for (const id of ids) setSelected(id, selected);
	anchor = ids[0] ?? anchor;
}
var allPicked = () => allSelected.active && toggled.size === 0;
// src/lib/components/PromptGenerator.svelte
function PromptGenerator($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { visible } = $$props;
		const selecting = derived(() => selectedCount() > 0);
		let varyWithTipo = false;
		let overrideSettings = false;
		let moreSeed = null;
		let tagsSelection = {
			start: 0,
			end: 0
		};
		let drawerOpen = false;
		const RATINGS = [
			{
				value: "general",
				label: "General"
			},
			{
				value: "sensitive",
				label: "Sensitive"
			},
			{
				value: "nsfw",
				label: "NSFW"
			},
			{
				value: "explicit",
				label: "Explicit"
			}
		];
		const LENGTHS = [
			{
				value: "very_short",
				label: "Very short"
			},
			{
				value: "short",
				label: "Short"
			},
			{
				value: "empty",
				label: "Medium"
			},
			{
				value: "long",
				label: "Long"
			},
			{
				value: "very_long",
				label: "Very long"
			}
		];
		const TASKS = [
			{
				value: "none",
				label: "Add more tags",
				fields: ["tag"]
			},
			{
				value: "tag_to_long",
				label: "Tags → long caption",
				fields: ["tag", "long"]
			},
			{
				value: "tag_to_short_to_long",
				label: "Tags → short → long",
				fields: [
					"tag",
					"short",
					"long"
				]
			},
			{
				value: "short_to_tag",
				label: "Short caption → tags",
				fields: ["short", "tag"]
			},
			{
				value: "short_to_long",
				label: "Short caption → long caption",
				fields: ["short", "long"]
			},
			{
				value: "short_to_tag_to_long",
				label: "Short → tags → long",
				fields: [
					"short",
					"tag",
					"long"
				]
			},
			{
				value: "short_to_long_to_tag",
				label: "Short → long → tags",
				fields: [
					"short",
					"long",
					"tag"
				]
			},
			{
				value: "long_to_tag",
				label: "Long caption → tags",
				fields: ["long", "tag"]
			}
		];
		const SPECIAL_TAGS = new Set([
			"girl",
			"boy",
			"other"
		].flatMap((kind) => [...[
			"1",
			"2",
			"3",
			"4",
			"5",
			"6+"
		].map((count) => `${count}${kind}${count === "1" ? "" : "s"}`), `multiple ${kind}s`])).add("male focus");
		const QUALITY_TAGS = /* @__PURE__ */ new Set([
			"masterpiece",
			"best quality",
			"great quality",
			"high quality",
			"good quality",
			"normal quality",
			"low quality",
			"worst quality",
			"amazing quality",
			"very aesthetic",
			"aesthetic",
			"displeasing",
			"very displeasing",
			"newest",
			"recent"
		]);
		const isQualityTag = (key) => QUALITY_TAGS.has(key) || /^score \d/.test(key);
		const RATING_TAGS = {
			general: "general",
			safe: "general",
			sfw: "general",
			sensitive: "sensitive",
			questionable: "nsfw",
			nsfw: "nsfw",
			explicit: "explicit"
		};
		const savedChoice = (options, saved, fallback) => options.find((option) => option.value === saved)?.value ?? fallback;
		let tags = promptPage.tags;
		let task = savedChoice(TASKS, promptPage.task, "none");
		let predictMeta = promptPage.predictMeta;
		let appendCaption = promptPage.appendCaption;
		const activeTask = derived(() => TASKS.find((option) => option.value === task) ?? TASKS[0]);
		const tagInput = derived(() => activeTask().fields[0] === "tag");
		const tagOutput = derived(() => activeTask().fields[activeTask().fields.length - 1] === "tag");
		const canAppend = derived(() => !tagOutput());
		const usesMeta = derived(() => predictMeta && tagOutput());
		let rating = savedChoice(RATINGS, promptPage.rating, "general");
		const typedRating = derived(() => tagInput() ? parseTags(tags).map((tag) => RATING_TAGS[tagKey(tag).replace(/^rating:\s*/, "")]).find(Boolean) ?? null : null);
		const showsCaptionTags = (candidate) => candidate.text !== null && appendCaption && candidate.tags.length > 0;
		function candidateText(candidate) {
			if (candidate.text !== null && !showsCaptionTags(candidate)) return candidate.text;
			const tags = candidate.tags.filter((tag) => !isBlacklisted(tag.value)).map((tag) => tag.category === "artist" ? `@${tag.value}` : tag.value);
			return [formatTags(tags), candidate.text].filter(Boolean).join("\n");
		}
		function mainShapeSmall() {
			const { width, height } = generationSettings.size;
			const orientation = width > height ? "landscape" : width < height ? "portrait" : "square";
			return { ...RESOLUTIONS.Small[orientation] };
		}
		let previewSize = snapshot(promptPage.previewSize) ?? mainShapeSmall();
		let length = savedChoice(LENGTHS, promptPage.length, "long");
		let count = promptPage.count;
		let seed = null;
		let lastSeed = void 0;
		let previewsOn = promptPage.previewsOn;
		const previewSetup = derived(() => setupFor(generationSettings.model));
		derived(() => !!comfyModel(generationSettings.model));
		const previewMedium = derived(() => resolveModel(generationSettings.model, generationSettings.effort) !== generationSettings.model);
		let previewSettingsOpen = false;
		function changeModel(model) {
			switchModel(model);
			if (isTurboModel(model)) prompt.text = withoutTurboLora(prompt.text);
		}
		let downloaded = null;
		let download = null;
		let generating = false;
		let error = "";
		let previewQueue = Promise.resolve();
		let previewController = new AbortController();
		let previewsPending = 0;
		const canCancel = derived(() => generating || previewsPending > 0);
		const latestCandidates = derived(() => latestBatch.items);
		const unpreviewedInLatestBatch = derived(() => latestCandidates().filter((candidate) => !candidate.preview || candidate.preview.failed));
		const currentSettings = derived(() => JSON.stringify({
			size: previewSize,
			setup: previewSetup()
		}));
		const changedInLatestBatch = derived(() => latestCandidates().filter((candidate) => candidate.preview && !candidate.preview.failed && (candidate.tags.some((tag) => isBlacklisted(tag.value)) || JSON.stringify({
			size: candidate.preview.size,
			setup: candidate.preview.setup
		}) !== currentSettings())));
		const canRegenerate = derived(() => unpreviewedInLatestBatch().length > 0 || changedInLatestBatch().length > 0);
		const newPreview = (setup = snapshot(previewSetup()), size = { ...previewSize }) => ({
			size,
			setup,
			src: null,
			failed: null,
			seed: setup.params.seed,
			entryId: null,
			image: null
		});
		const tipoTimingKey = derived(() => `tipo|${settings.tipoFile}|${task}|${length}|${usesMeta() ? "meta" : "plain"}`);
		const tipoEstimate = derived(() => estimateTime(tipoTimingKey(), count));
		let loadedTipoFile = null;
		let tipoStartedAt = 0;
		let tipoEstimateNow = null;
		let now = performance.now();
		const countdown = (estimate, startedAt) => {
			const remaining = estimate - (now - startedAt) / 1e3;
			return remaining > 0 ? `~${formatSeconds(remaining)} left` : "almost done";
		};
		const fraction = (estimate, startedAt) => Math.min((now - startedAt) / 1e3 / estimate, .95);
		const previewsSecondsLeft = derived(() => {
			let total = 0;
			for (const progress of previewProgress.values()) {
				const left = progress.secondsLeft(now);
				if (left === null) return null;
				total += left;
			}
			return total;
		});
		const modelLabel = derived(() => TIPO_FILES.find((option) => option.value === settings.tipoFile)?.label ?? "TIPO v2.1");
		const onIos = /iPhone|iPad|Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1;
		async function downloadModel() {
			error = "";
			download = {
				downloaded: 0,
				total: null
			};
			const onProgress = new Channel((progress) => download = progress);
			try {
				await invoke("tipo_download_model", {
					file: settings.tipoFile,
					onProgress
				});
				downloaded = true;
			} catch (downloadError) {
				error = `Download failed: ${downloadError}`;
			} finally {
				download = null;
			}
		}
		async function sortInput(text) {
			const typed = parseTags(text);
			const artistPrefix = /^(@|artist:\s*)/;
			const categories = await tagCategories(typed.filter((tag) => !artistPrefix.test(tag)));
			const fields = {
				meta: [],
				artist: [],
				characters: [],
				copyrights: [],
				quality: [],
				tag: []
			};
			const special = [];
			let typedRating = null;
			const candidateTags = [];
			for (const tag of typed) {
				const key = tagKey(tag);
				const rating = RATING_TAGS[key.replace(/^rating:\s*/, "")];
				if (artistPrefix.test(tag)) {
					const name = tag.replace(artistPrefix, "");
					fields.artist.push(name);
					candidateTags.push({
						value: name,
						category: "artist",
						generated: false
					});
					continue;
				}
				const category = categories.get(key) ?? "tag";
				candidateTags.push({
					value: tag,
					category: rating ? "rating" : category,
					generated: false
				});
				if (rating) typedRating = rating;
				else if (isQualityTag(key)) fields.quality.push(tag);
				else if (SPECIAL_TAGS.has(key)) special.push(tag);
				else if (category === "artist") fields.artist.push(tag);
				else if (category === "character") fields.characters.push(tag);
				else if (category === "copyright") fields.copyrights.push(tag);
				else if (category === "meta") fields.meta.push(tag);
				else fields.tag.push(tag);
			}
			fields.tag.unshift(...special);
			return {
				rating: typedRating,
				fields,
				tags: candidateTags
			};
		}
		function tipoPrompt(sorted, job) {
			const pickedRating = sorted?.rating ?? job.rating;
			const ratingLine = ["rating", pickedRating === "general" ? "safe" : pickedRating];
			const tagList = (tags) => tags.join(", ").toLowerCase();
			const meta = sorted ? [
				["meta", tagList(sorted.fields.meta)],
				ratingLine,
				["artist", tagList(sorted.fields.artist)],
				["characters", tagList(sorted.fields.characters)],
				["copyrights", tagList(sorted.fields.copyrights)],
				["quality", tagList(sorted.fields.quality)],
				["aspect_ratio", job.aspectRatio]
			] : [ratingLine, ["aspect_ratio", job.aspectRatio]];
			const target = [
				`<|${job.length}|>`,
				job.task === "none" ? null : `<|${job.task}|>`,
				job.predictMeta ? "<|gen_meta|>" : null
			];
			const typedTags = sorted ? tagList(sorted.fields.tag) : "";
			const content = [`${job.fields[0]}: ${sorted ? typedTags ? `${typedTags},` : "" : job.input}`];
			if (job.fields.length > 1) content.push(`${job.fields[1]}:`);
			return [
				...meta.filter(([, value]) => value).map(([key, value]) => `${key}: ${value}`),
				`target: ${target.filter(Boolean).join(" ")}`,
				...content
			].join("\n");
		}
		const OUTPUT_LABELS = /* @__PURE__ */ new Set([
			"quality",
			"rating",
			"artist",
			"characters",
			"copyrights",
			"meta",
			"aspect_ratio",
			"tag",
			"short",
			"long",
			"target"
		]);
		function outputLabel(line) {
			const match = line.match(/^([a-z][a-z_ ]*):\s*(.*)$/i);
			if (!match) return null;
			const key = match[1].trim().toLowerCase().replace(/ /g, "_");
			return OUTPUT_LABELS.has(key) ? {
				key,
				value: match[2]
			} : null;
		}
		function parseOutput(output, fields) {
			const sections = /* @__PURE__ */ new Map();
			let current = fields[Math.min(1, fields.length - 1)];
			sections.set(current, []);
			for (const line of output.split("\n")) {
				const label = outputLabel(line);
				if (label) {
					current = sections.has(label.key) ? `${label.key} again` : label.key;
					sections.set(current, [label.value]);
				} else sections.get(current).push(line);
			}
			const text = (key) => sections.get(key)?.join("\n").trim() ?? "";
			const guessed = [
				...parseTags(text("artist")).map((value) => ({
					value,
					category: "artist"
				})),
				...parseTags(text("characters")).map((value) => ({
					value,
					category: "character"
				})),
				...parseTags(text("copyrights")).map((value) => ({
					value,
					category: "copyright"
				})),
				...parseTags(text("meta")).map((value) => ({
					value,
					category: "meta"
				}))
			];
			return {
				value: text(fields[fields.length - 1]),
				guessed
			};
		}
		function candidateTags(input, output, categories) {
			const kept = [...parseTags(output.value).map((value) => ({
				value,
				category: categories.get(tagKey(value)) ?? "tag",
				generated: true
			})), ...output.guessed.map((tag) => ({
				...tag,
				generated: true
			}))].filter((tag) => !isQualityTag(tagKey(tag.value)) && !RATING_TAGS[tagKey(tag.value)] && !isBlacklisted(tag.value));
			const seen = /* @__PURE__ */ new Set();
			return inAnimaOrder([...input?.tags ?? [], ...kept].filter((tag) => !seen.has(tagKey(tag.value)) && !!seen.add(tagKey(tag.value))));
		}
		const inAnimaOrder = (tags) => orderByGroup(tags, (tag) => tagGroup(tag.value, tag.category));
		async function generatePreviews(batch, signal) {
			if (!signal.aborted) await skipUnreachableComfy(batch);
			let groupId = null;
			const queued = [];
			for (const candidate of batch) {
				const preview = candidate.preview;
				if (!preview || preview.failed) continue;
				if (signal.aborted) {
					preview.failed = "Cancelled";
					previewsPending--;
					previewProgress.delete(candidate.id);
					saveCandidate(candidate);
					continue;
				}
				const entryOfBatch = groupId;
				const progress = previewProgress.get(candidate.id);
				progress.start(performance.now());
				const run = runGeneration({
					signal,
					onstage: progress.onstage,
					onprogress: progress.onprogress
				}, {
					promptText: candidateText(candidate),
					size: preview.size,
					samples: 1,
					setup: preview.setup,
					groupId,
					record: preview.record ? withSeed(preview.record, preview.seed ?? Math.floor(Math.random() * 2 ** 32)) : void 0
				});
				groupId ??= run.then(({ generationId }) => generationId, () => null);
				const shown = run.then(async ({ generationId, images }) => {
					preview.seed = images[0].seed;
					preview.entryId = await entryOfBatch ?? generationId;
					preview.image = {
						id: images[0].id,
						favourite: 0
					};
					preview.src = await imageUrl(images[0].path);
					if (candidate.imageId !== null) await deleteImageRows([candidate.imageId]);
					candidate.imageId = images[0].id;
					await saveCandidate(candidate);
					refreshHistory();
					gallery.refresh();
				}, (previewError) => {
					preview.failed = signal.aborted ? "Cancelled" : "⚠️ No preview";
					if (!signal.aborted && !handleUnreachable(previewError)) error = `Preview failed: ${previewError instanceof Error ? previewError.message : previewError}`;
				}).finally(() => {
					previewsPending--;
					previewProgress.delete(candidate.id);
					saveCandidate(candidate);
				});
				if (runsOnComfy(preview)) queued.push(shown);
				else await shown;
			}
			await Promise.all(queued);
			refreshAccount();
		}
		async function skipUnreachableComfy(batch) {
			const onComfy = batch.filter((candidate) => candidate.preview && runsOnComfy(candidate.preview));
			if (!onComfy.length || await anyComfyServerReachable()) return;
			comfyUnavailable.open = true;
			for (const candidate of onComfy) {
				candidate.preview.failed = "⚠️ No preview";
				previewsPending--;
				previewProgress.delete(candidate.id);
				saveCandidate(candidate);
			}
		}
		async function saveGalleryEntries(candidates) {
			for (const candidate of candidates) {
				const promptText = candidateText(candidate);
				const preview = candidate.preview;
				const size = preview?.size ?? { ...previewSize };
				const record = preview?.record ? withSeed(preview.record, preview.seed ?? 0) : buildGeneration({
					promptText,
					size,
					samples: 1,
					setup: preview?.setup ?? snapshot(previewSetup())
				});
				const built = buildPrompt(promptText);
				const entryTags = parseTags(joinTags(built.base, ...built.characters.map((character) => character.prompt)));
				const seed = "parameters" in record ? record.parameters.seed : 0;
				const { imageIds } = await saveGeneration(record, promptText, size, entryTags, [{
					path: "",
					seed
				}]);
				candidate.imageId = imageIds[0];
				await saveCandidate(candidate);
			}
			gallery.refresh();
		}
		const progressFor = (preview) => preview.record ? new GenerationProgress(estimateRecordSeconds(preview.record), workOf(preview.record).steps) : new GenerationProgress(estimateSetupSeconds(preview.setup, preview.size, 1), preview.setup.params.steps);
		const runsOnComfy = (preview) => preview.record ? isComfyRecord(preview.record) : !!comfyModel(preview.setup.model);
		function queuePreviews(batch) {
			const signal = previewController.signal;
			for (const candidate of batch) if (candidate.preview) previewProgress.set(candidate.id, progressFor(candidate.preview));
			previewsPending += batch.filter((candidate) => candidate.preview).length;
			previewQueue = previewQueue.then(() => generatePreviews(batch, signal));
		}
		async function regeneratePreviews() {
			const unpreviewed = unpreviewedInLatestBatch();
			for (const candidate of unpreviewed) {
				candidate.preview = newPreview();
				saveCandidate(candidate);
			}
			if (unpreviewed.length) queuePreviews(unpreviewed);
			if (!changedInLatestBatch().length) return;
			const batch = newBatch();
			const copies = changedInLatestBatch().map((candidate) => ({
				batch,
				tags: candidate.tags.filter((tag) => !isBlacklisted(tag.value)),
				text: candidate.text,
				preview: newPreview(),
				expanded: false
			}));
			const added = await addCandidates(copies);
			await saveGalleryEntries(added);
			queuePreviews(added);
		}
		function cancel() {
			if (generating) invoke("tipo_cancel");
			previewController.abort();
			previewController = new AbortController();
		}
		let deleteArmed = false;
		async function deleteModel() {
			if (!deleteArmed) {
				deleteArmed = true;
				setTimeout(() => deleteArmed = false, 3e3);
				return;
			}
			deleteArmed = false;
			try {
				await invoke("tipo_delete_model", { file: settings.tipoFile });
				downloaded = false;
			} catch (deleteError) {
				error = `Deleting failed: ${deleteError}`;
			}
		}
		const canGenerate = derived(() => (!!downloaded || selecting() && !varyWithTipo) && !generating && count >= 1);
		new MediaQuery("min-width: 768px");
		async function runTipo(inputText, batch, previewOf) {
			const job = {
				task,
				fields: activeTask().fields,
				predictMeta: usesMeta(),
				length,
				aspectRatio: (previewSize.width / previewSize.height).toFixed(1),
				rating,
				input: inputText
			};
			const tagsOut = tagOutput();
			const file = settings.tipoFile;
			const timingKey = tipoTimingKey();
			const estimate = tipoEstimate();
			const input = tagInput() ? await sortInput(job.input) : null;
			const usedSeed = seed ?? Math.floor(Math.random() * 2 ** 32);
			lastSeed = usedSeed;
			tipoEstimateNow = loadedTipoFile === file ? estimate : null;
			tipoStartedAt = now = performance.now();
			const outputs = (await invoke("tipo_generate", {
				file,
				prompt: tipoPrompt(input, job),
				count,
				seed: usedSeed
			})).map((output) => parseOutput(output, job.fields));
			if (loadedTipoFile === file) recordTime(timingKey, count, (performance.now() - tipoStartedAt) / 1e3);
			loadedTipoFile = file;
			const answers = tagsOut ? outputs : outputs.filter((output) => output.value);
			const empty = outputs.length - answers.length;
			if (empty) error = `TIPO wrote nothing for ${empty} of ${outputs.length} candidates`;
			const categories = tagsOut ? await tagCategories(answers.flatMap((output) => parseTags(output.value))) : /* @__PURE__ */ new Map();
			const keepsInputCaption = !tagsOut && !tagInput() && appendCaption;
			const added = await addCandidates(answers.map((output) => ({
				batch,
				tags: tagsOut ? candidateTags(input, output, categories) : inAnimaOrder(input?.tags ?? []),
				text: tagsOut ? null : keepsInputCaption ? [inputText, output.value].filter(Boolean).join("\n") : output.value,
				preview: previewOf(),
				expanded: false
			})));
			await saveGalleryEntries(added);
			queuePreviews(added);
		}
		async function generate() {
			generating = true;
			error = "";
			try {
				await runTipo(tags.trim(), newBatch(), () => previewsOn ? newPreview() : null);
			} catch (generateError) {
				if (generateError !== "cancelled") error = `Generating failed: ${generateError}`;
			} finally {
				generating = false;
			}
		}
		async function generateMore() {
			generating = true;
			error = "";
			try {
				const entries = await selectedEntries(currentSelection(), galleryQuery());
				clearSelection();
				const batch = newBatch();
				let nextSeed = moreSeed;
				const seedFor = () => nextSeed === null ? Math.floor(Math.random() * 2 ** 32) : nextSeed++;
				for (const entry of entries) {
					const record = JSON.parse(entry.parameters_json);
					const own = setupFromRecord(record, snapshot(previewSetup()));
					const setup = overrideSettings ? snapshot(previewSetup()) : own.setup;
					const size = overrideSettings ? { ...previewSize } : own.size;
					if (varyWithTipo) {
						await runTipo(entryInput(entry), batch, () => newPreview(setup, size));
						continue;
					}
					const fromTags = entry.candidate_tags !== null && entry.candidate_text === null;
					const repeats = Array.from({ length: count }, () => {
						const imageSeed = seedFor();
						const preview = overrideSettings ? newPreview({
							...setup,
							params: {
								...setup.params,
								seed: imageSeed
							}
						}, size) : {
							...newPreview(setup, size),
							seed: imageSeed,
							record
						};
						return {
							batch,
							tags: fromTags ? JSON.parse(entry.candidate_tags) : [],
							text: fromTags ? null : entry.prompt_text,
							preview,
							expanded: false
						};
					});
					const added = await addCandidates(repeats);
					await saveGalleryEntries(added);
					queuePreviews(added);
				}
			} catch (generateError) {
				if (generateError !== "cancelled") error = `Generating failed: ${generateError}`;
			} finally {
				generating = false;
			}
		}
		function entryInput(entry) {
			if (entry.candidate_tags !== null) return formatTags(JSON.parse(entry.candidate_tags).map((tag) => tag.value));
			const built = buildPrompt(entry.prompt_text);
			return formatTags(parseTags(joinTags(built.base, ...built.characters.map((character) => character.prompt))));
		}
		let $$settled = true;
		let $$inner_renderer;
		function $$render_inner($$renderer) {
			{
				function footer($$renderer) {
					if (selecting()) {
						$$renderer.push(`<!--[0--><div class="flex flex-col gap-2 border-t pt-2"><span class="text-sm">🎯 Make ${escape_html(count)} more of each of the ${escape_html(selectedCount())} picked</span> <div class="flex gap-1">`);
						ToggleButton($$renderer, {
							class: "flex-1",
							title: "New prompts from each one's tags instead of the same prompt again",
							get checked() {
								return varyWithTipo;
							},
							set checked($$value) {
								varyWithTipo = $$value;
								$$settled = false;
							},
							children: ($$renderer) => {
								$$renderer.push(`<!---->Use TIPO`);
							},
							$$slots: { default: true }
						});
						$$renderer.push(`<!----> `);
						ToggleButton($$renderer, {
							class: "flex-1",
							title: "Use the preview settings instead of each one's own",
							get checked() {
								return overrideSettings;
							},
							set checked($$value) {
								overrideSettings = $$value;
								$$settled = false;
							},
							children: ($$renderer) => {
								$$renderer.push(`<!---->Override settings`);
							},
							$$slots: { default: true }
						});
						$$renderer.push(`<!----></div> `);
						if (!varyWithTipo) {
							$$renderer.push("<!--[0-->");
							SeedField($$renderer, {
								lastSeed: void 0,
								name: "moreSeed",
								placeholder: "Random seeds, a seed counts up",
								get seed() {
									return moreSeed;
								},
								set seed($$value) {
									moreSeed = $$value;
									$$settled = false;
								}
							});
						} else $$renderer.push("<!--[-1-->");
						$$renderer.push(`<!--]--></div>`);
					} else $$renderer.push("<!--[-1-->");
					$$renderer.push(`<!--]--> `);
					if (downloaded === false && (!selecting() || varyWithTipo)) {
						$$renderer.push(`<!--[0--><div class="flex flex-col gap-2 rounded-lg bg-card p-3 text-sm"><span>${escape_html(onIos ? "TIPO isn't available on iPad" : `${modelLabel()} needs to be downloaded once.`)}</span> `);
						if (onIos) $$renderer.push("<!--[0-->");
						else if (download) {
							$$renderer.push("<!--[1-->");
							Progress($$renderer, {
								class: "w-full",
								value: download.total ? download.downloaded : null,
								max: download.total ?? 100
							});
							$$renderer.push(`<!----> <span class="text-xs opacity-60">${escape_html(Math.round(download.downloaded / 1e6))}${escape_html(download.total ? ` / ${Math.round(download.total / 1e6)}` : "")} MB</span>`);
						} else {
							$$renderer.push("<!--[-1-->");
							Button($$renderer, {
								size: "sm",
								onclick: downloadModel,
								children: ($$renderer) => {
									$$renderer.push(`<!---->⬇️ Download`);
								},
								$$slots: { default: true }
							});
						}
						$$renderer.push(`<!--]--></div>`);
					} else {
						$$renderer.push(`<!--[-1--><div class="flex gap-2">`);
						Button($$renderer, {
							class: "relative min-w-0 flex-1 overflow-hidden",
							disabled: !canGenerate(),
							onclick: selecting() ? generateMore : generate,
							children: ($$renderer) => {
								if (generating && tipoEstimateNow !== null) $$renderer.push(`<!--[0--><span class="absolute inset-y-0 left-0 bg-primary/40 transition-[width] duration-100 ease-linear"${attr_style("", { width: `${stringify(fraction(tipoEstimateNow, tipoStartedAt) * 100)}%` })}></span>`);
								else $$renderer.push("<!--[-1-->");
								$$renderer.push(`<!--]--> <span class="relative">`);
								if (generating) $$renderer.push(`<!--[0-->Generating${escape_html(tipoEstimateNow !== null ? ` · ${countdown(tipoEstimateNow, tipoStartedAt)}` : "…")}`);
								else {
									$$renderer.push("<!--[-1-->");
									if (selecting()) $$renderer.push(`<!--[0-->Generate ${escape_html(count * selectedCount())} more`);
									else $$renderer.push(`<!--[-1-->Generate ${escape_html(count)}${escape_html(tipoEstimate() !== null ? ` · ~${formatSeconds(tipoEstimate())}` : "")}`);
									$$renderer.push(`<!--]-->`);
								}
								$$renderer.push(`<!--]--></span>`);
							},
							$$slots: { default: true }
						});
						$$renderer.push(`<!----> `);
						Input($$renderer, {
							class: "w-16 shrink-0",
							type: "number",
							min: "1",
							max: "16",
							title: "Candidates",
							"aria-label": "Candidates",
							get value() {
								return count;
							},
							set value($$value) {
								count = $$value;
								$$settled = false;
							}
						});
						$$renderer.push(`<!----> `);
						Button($$renderer, {
							variant: "outline",
							title: "Regenerate previews: the newest candidates without one get theirs, ones that had tags blacklisted or used other preview settings get a new copy",
							disabled: !canRegenerate(),
							onclick: regeneratePreviews,
							children: ($$renderer) => {
								$$renderer.push(`<!---->🔄`);
							},
							$$slots: { default: true }
						});
						$$renderer.push(`<!----> `);
						Button($$renderer, {
							variant: "destructive",
							title: "Stop the prompts and previews still being made",
							disabled: !canCancel(),
							onclick: cancel,
							children: ($$renderer) => {
								$$renderer.push(`<!---->❌`);
							},
							$$slots: { default: true }
						});
						$$renderer.push(`<!----></div>`);
					}
					$$renderer.push(`<!--]-->`);
				}
				BaseSidebar($$renderer, {
					icon: "🍆",
					title: "prompt settings",
					get open() {
						return drawerOpen;
					},
					set open($$value) {
						drawerOpen = $$value;
						$$settled = false;
					},
					footer,
					children: ($$renderer) => {
						var bind_get = () => typedRating() ?? rating;
						var bind_set = (picked) => rating = picked;
						var bind_get_1 = () => previewSize;
						var bind_set_1 = (size) => size && (previewSize = size);
						$$renderer.push(`<div class="flex flex-col gap-3" role="presentation"><div class="flex gap-1">`);
						SelectMenu($$renderer, {
							options: TIPO_FILES,
							class: "min-w-0 flex-1",
							title: "Model",
							get value() {
								return settings.tipoFile;
							},
							set value($$value) {
								settings.tipoFile = $$value;
								$$settled = false;
							}
						});
						$$renderer.push(`<!----> `);
						Button($$renderer, {
							variant: deleteArmed ? "destructive" : "outline",
							size: "sm",
							title: "Delete this model's download",
							disabled: !downloaded || generating,
							onclick: deleteModel,
							children: ($$renderer) => {
								$$renderer.push(`<!---->${escape_html(deleteArmed ? "Delete?" : "🗑️")}`);
							},
							$$slots: { default: true }
						});
						$$renderer.push(`<!----></div> `);
						PromptEditor($$renderer, {
							completes: tagInput(),
							placeholder: tagInput() ? "Input tags, empty lets the model come up with everything" : `The ${activeTask().fields[0]} caption to work from`,
							get value() {
								return tags;
							},
							set value($$value) {
								tags = $$value;
								$$settled = false;
							},
							get selection() {
								return tagsSelection;
							},
							set selection($$value) {
								tagsSelection = $$value;
								$$settled = false;
							}
						});
						$$renderer.push(`<!----> <div class="flex gap-1">`);
						SelectMenu($$renderer, {
							options: TASKS,
							class: "min-w-0 flex-1",
							title: "Task",
							get value() {
								return task;
							},
							set value($$value) {
								task = $$value;
								$$settled = false;
							}
						});
						$$renderer.push(`<!----> `);
						if (canAppend()) {
							$$renderer.push("<!--[0-->");
							ToggleButton($$renderer, {
								title: "Put the caption after the Input's tags instead of using the caption alone",
								get checked() {
									return appendCaption;
								},
								set checked($$value) {
									appendCaption = $$value;
									$$settled = false;
								},
								children: ($$renderer) => {
									$$renderer.push(`<!---->Append`);
								},
								$$slots: { default: true }
							});
						} else $$renderer.push("<!--[-1-->");
						$$renderer.push(`<!--]--> `);
						if (tagOutput()) {
							$$renderer.push("<!--[0-->");
							ToggleButton($$renderer, {
								title: "Predict metadata too: quality, rating, artist, characters, copyrights and meta lines",
								get checked() {
									return predictMeta;
								},
								set checked($$value) {
									predictMeta = $$value;
									$$settled = false;
								},
								children: ($$renderer) => {
									$$renderer.push(`<!---->Metadata`);
								},
								$$slots: { default: true }
							});
						} else $$renderer.push("<!--[-1-->");
						$$renderer.push(`<!--]--></div> <div class="grid grid-cols-3 gap-2">`);
						SelectMenu($$renderer, {
							get value() {
								return bind_get();
							},
							set value($$value) {
								bind_set($$value);
							},
							options: RATINGS,
							class: "w-full min-w-0",
							disabled: typedRating() !== null,
							title: typedRating() ? "Set by the rating tag in the Input" : "Rating"
						});
						$$renderer.push(`<!----> `);
						SelectMenu($$renderer, {
							options: LENGTHS,
							class: "w-full min-w-0",
							title: "Length",
							get value() {
								return length;
							},
							set value($$value) {
								length = $$value;
								$$settled = false;
							}
						});
						$$renderer.push(`<!----> `);
						SeedField($$renderer, {
							lastSeed,
							name: "promptSeed",
							placeholder: "Seed",
							get seed() {
								return seed;
							},
							set seed($$value) {
								seed = $$value;
								$$settled = false;
							}
						});
						$$renderer.push(`<!----></div> `);
						ResolutionPicker($$renderer, {
							get size() {
								return bind_get_1();
							},
							set size($$value) {
								bind_set_1($$value);
							}
						});
						$$renderer.push(`<!----> <div class="flex items-center gap-2"><span class="flex-1 text-sm">🖼️ Automatically generate previews</span> `);
						Button($$renderer, {
							variant: "ghost",
							size: "icon-sm",
							title: "Generation settings",
							onclick: () => previewSettingsOpen = true,
							children: ($$renderer) => {
								$$renderer.push(`<!---->⚙️`);
							},
							$$slots: { default: true }
						});
						$$renderer.push(`<!----> `);
						Switch($$renderer, {
							"aria-label": "Automatically generate previews",
							get checked() {
								return previewsOn;
							},
							set checked($$value) {
								previewsOn = $$value;
								$$settled = false;
							}
						});
						$$renderer.push(`<!----></div> `);
						ModelBar($$renderer, {
							model: generationSettings.model,
							loras: generationSettings.loras,
							onmodelchange: changeModel,
							onloraschange: (loras) => prompt.text = withDropdownLoras(prompt.text, loras),
							get effort() {
								return generationSettings.effort;
							},
							set effort($$value) {
								generationSettings.effort = $$value;
								$$settled = false;
							},
							get mode() {
								return generationSettings.mode;
							},
							set mode($$value) {
								generationSettings.mode = $$value;
								$$settled = false;
							}
						});
						$$renderer.push(`<!----> `);
						Dialog($$renderer, {
							title: "🖼️ Generation settings",
							focusesField: false,
							get open() {
								return previewSettingsOpen;
							},
							set open($$value) {
								previewSettingsOpen = $$value;
								$$settled = false;
							},
							children: ($$renderer) => {
								$$renderer.push(`<div class="flex flex-col gap-3"><div class="flex flex-wrap items-center gap-1">`);
								PresetMenus($$renderer, {
									model: generationSettings.model,
									get quality() {
										return generationSettings.quality;
									},
									set quality($$value) {
										generationSettings.quality = $$value;
										$$settled = false;
									},
									get ucPreset() {
										return generationSettings.ucPreset;
									},
									set ucPreset($$value) {
										generationSettings.ucPreset = $$value;
										$$settled = false;
									}
								});
								$$renderer.push(`<!----></div> `);
								GenerationSettings($$renderer, {
									medium: previewMedium(),
									model: generationSettings.model,
									lastSeed: history.items[0]?.images[0]?.seed,
									onreset: resetModelSettings,
									get params() {
										return generationSettings.params;
									},
									set params($$value) {
										generationSettings.params = $$value;
										$$settled = false;
									}
								});
								$$renderer.push(`<!----></div>`);
							},
							$$slots: { default: true }
						});
						$$renderer.push(`<!----> `);
						if (previewsPending) $$renderer.push(`<!--[0--><span class="text-sm opacity-70">🖼️ ${escape_html(previewsPending)} preview${escape_html(previewsPending === 1 ? "" : "s")} left${escape_html(previewsSecondsLeft() !== null ? ` · ~${formatSeconds(previewsSecondsLeft())}` : "")}</span>`);
						else $$renderer.push("<!--[-1-->");
						$$renderer.push(`<!--]--> `);
						if (error) $$renderer.push(`<!--[0--><span class="text-sm text-destructive">⚠️ ${escape_html(error)}</span>`);
						else $$renderer.push("<!--[-1-->");
						$$renderer.push(`<!--]--></div>`);
					},
					$$slots: {
						footer: true,
						default: true
					}
				});
			}
		}
		do {
			$$settled = true;
			$$inner_renderer = $$renderer.copy();
			$$render_inner($$inner_renderer);
		} while (!$$settled);
		$$renderer.subsume($$inner_renderer);
	});
}
// src/lib/components/CandidateTags.svelte
function tag($$renderer, candidateTag) {
	const struck = isBlacklisted(candidateTag.value);
	$$renderer.push(`<span role="button" tabindex="0"${attr_class(clsx(["cursor-pointer hover:underline", struck && "line-through opacity-40"]))}${attr("title", struck ? "Blacklisted, click to allow it again" : "Click to blacklist")}${attr_style("", { color: TAG_COLOURS[candidateTag.category] })}>${escape_html(candidateTag.category === "artist" ? `@${candidateTag.value}` : candidateTag.value)}</span>`);
}
function CandidateTags($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { tags, text, appended } = $$props;
		const showsTags = derived(() => text === null || appended && tags.length > 0);
		if (showsTags()) {
			$$renderer.push(`<!--[0--><!--[-->`);
			const each_array = ensure_array_like(tags);
			for (let index = 0, $$length = each_array.length; index < $$length; index++) {
				let candidateTag = each_array[index];
				$$renderer.push(`<!---->${escape_html(index ? ", " : "")}`);
				tag($$renderer, candidateTag);
				$$renderer.push(`<!---->`);
			}
			$$renderer.push(`<!--]-->`);
		} else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]-->`);
		if (text !== null) $$renderer.push(`<!--[0--><span${attr_class(clsx(["whitespace-pre-line", showsTags() && "mt-2 block"]))}>${escape_html(text)}</span>`);
		else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]-->`);
	});
}
// src/lib/components/GenerationCard.svelte
function GenerationCard($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { src, size, favourite = null, onfavourite, placeholder, tags, onpreview, onopen, menu, selected = false, selecting = false, onselect, onlongpress, ondownload, oncopy, ondelete } = $$props;
		function selectCircle($$renderer) {
			if (onselect) $$renderer.push(`<!--[0--><button${attr_class(clsx([
				"absolute top-1.5 left-1.5 z-10 grid size-6 place-items-center rounded-full border-2 text-xs font-bold transition-opacity",
				selected ? "border-primary bg-primary text-primary-foreground" : "border-white/80 bg-black/40 text-transparent hover:text-white/80",
				selected || selecting ? "opacity-100" : "opacity-0 group-hover:opacity-100 pointer-coarse:hidden"
			]))}${attr("title", selected ? "Deselect" : "Select")}>✓</button>`);
			else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]-->`);
		}
		ImageMenu($$renderer, {
			actions: menu,
			mouseOnly: true,
			children: ($$renderer) => {
				$$renderer.push(`<div${attr_class(clsx(["flex min-w-0 flex-col pointer-coarse:select-none pointer-coarse:[-webkit-touch-callout:none]", selected && "ring-2 ring-primary ring-offset-1 ring-offset-background"]))}>`);
				if (size) {
					$$renderer.push(`<!--[0--><div class="group relative w-full overflow-hidden">`);
					if (src && onopen) $$renderer.push(`<!--[0--><button${attr_class(clsx(["block w-full", selecting ? "cursor-pointer" : "cursor-zoom-in"]))}${attr("title", selecting ? selected ? "Deselect" : "Select" : "Open")}><img${attr("src", src)} alt=""${attr("width", size.width)}${attr("height", size.height)} draggable="false" loading="lazy" class="block h-auto w-full"/></button>`);
					else if (src) $$renderer.push(`<!--[1--><img${attr("src", src)} alt=""${attr("width", size.width)}${attr("height", size.height)} draggable="false" loading="lazy" class="block h-auto w-full"/>`);
					else {
						$$renderer.push(`<!--[-1--><div${attr_class(clsx(["relative grid min-h-28 w-full place-items-center bg-muted/40 py-6", (selecting || onopen) && "cursor-pointer"]))}>`);
						if (placeholder) {
							$$renderer.push("<!--[0-->");
							placeholder($$renderer);
							$$renderer.push(`<!---->`);
						} else $$renderer.push(`<!--[-1--><span class="text-sm opacity-60">No image</span>`);
						$$renderer.push(`<!--]--></div>`);
					}
					$$renderer.push(`<!--]--> `);
					ImageIcons($$renderer, {
						favourite: favourite ?? void 0,
						onfavourite,
						ondownload,
						oncopy,
						ondelete
					});
					$$renderer.push(`<!----> `);
					selectCircle($$renderer);
					$$renderer.push(`<!----></div>`);
				} else $$renderer.push("<!--[-1-->");
				$$renderer.push(`<!--]--> <div${attr_class(clsx(["cursor-pointer px-1 py-1 text-xs leading-5 break-words whitespace-pre-wrap text-foreground/90", "line-clamp-2"]))}${attr("title", "Click to expand")}>`);
				tags($$renderer);
				$$renderer.push(`<!----></div> `);
				if (!src && onpreview) {
					$$renderer.push(`<!--[0--><div class="px-1 pb-1">`);
					Button($$renderer, {
						variant: "outline",
						size: "xs",
						class: "h-5 px-1.5 text-[11px]",
						title: "Uses the preview settings showing now",
						onclick: onpreview,
						children: ($$renderer) => {
							$$renderer.push(`<!---->Gen. preview`);
						},
						$$slots: { default: true }
					});
					$$renderer.push(`<!----></div>`);
				} else $$renderer.push("<!--[-1-->");
				$$renderer.push(`<!--]--></div>`);
			},
			$$slots: { default: true }
		});
	});
}
// src/lib/components/ui/dropdown-menu/dropdown-menu-portal.svelte
function Dropdown_menu_portal($$renderer, $$props) {
	let { $$slots, $$events, ...restProps } = $$props;
	if (Portal) {
		$$renderer.push("<!--[-->");
		Portal($$renderer, spread_props([restProps]));
		$$renderer.push("<!--]-->");
	} else {
		$$renderer.push("<!--[!-->");
		$$renderer.push("<!--]-->");
	}
}
// src/lib/components/ui/dropdown-menu/dropdown-menu-content.svelte
function Dropdown_menu_content($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { ref = null, sideOffset = 4, align = "start", portalProps, class: className, $$slots, $$events, ...restProps } = $$props;
		let $$settled = true;
		let $$inner_renderer;
		function $$render_inner($$renderer) {
			Dropdown_menu_portal($$renderer, spread_props([portalProps, {
				children: ($$renderer) => {
					if (Dropdown_menu_content$1) {
						$$renderer.push("<!--[-->");
						Dropdown_menu_content$1($$renderer, spread_props([
							{
								"data-slot": "dropdown-menu-content",
								sideOffset,
								align,
								class: cn("data-open:animate-in data-closed:animate-out data-closed:fade-out-0 data-open:fade-in-0 data-closed:zoom-out-95 data-open:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 ring-foreground/10 bg-popover text-popover-foreground min-w-32 rounded-md p-1 shadow-md ring-1 duration-100 z-50 max-h-(--bits-dropdown-menu-content-available-height) w-(--bits-dropdown-menu-anchor-width) origin-(--bits-dropdown-menu-content-transform-origin) overflow-x-hidden overflow-y-auto data-closed:overflow-hidden", className)
							},
							restProps,
							{
								get ref() {
									return ref;
								},
								set ref($$value) {
									ref = $$value;
									$$settled = false;
								}
							}
						]));
						$$renderer.push("<!--]-->");
					} else {
						$$renderer.push("<!--[!-->");
						$$renderer.push("<!--]-->");
					}
				},
				$$slots: { default: true }
			}]));
		}
		do {
			$$settled = true;
			$$inner_renderer = $$renderer.copy();
			$$render_inner($$inner_renderer);
		} while (!$$settled);
		$$renderer.subsume($$inner_renderer);
		bind_props($$props, { ref });
	});
}
// src/lib/components/ui/dropdown-menu/dropdown-menu-item.svelte
function Dropdown_menu_item($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { ref = null, class: className, inset, variant = "default", $$slots, $$events, ...restProps } = $$props;
		let $$settled = true;
		let $$inner_renderer;
		function $$render_inner($$renderer) {
			if (Menu_item) {
				$$renderer.push("<!--[-->");
				Menu_item($$renderer, spread_props([
					{
						"data-slot": "dropdown-menu-item",
						"data-inset": inset,
						"data-variant": variant,
						class: cn("focus:bg-accent focus:text-accent-foreground data-[variant=destructive]:text-destructive data-[variant=destructive]:focus:bg-destructive/10 dark:data-[variant=destructive]:focus:bg-destructive/20 data-[variant=destructive]:focus:text-destructive data-[variant=destructive]:*:[svg]:text-destructive not-data-[variant=destructive]:focus:**:text-accent-foreground gap-2 rounded-sm px-2 py-1.5 text-sm data-inset:pl-8 [&_svg:not([class*='size-'])]:size-4 group/dropdown-menu-item relative flex cursor-default items-center outline-hidden select-none data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0", className)
					},
					restProps,
					{
						get ref() {
							return ref;
						},
						set ref($$value) {
							ref = $$value;
							$$settled = false;
						}
					}
				]));
				$$renderer.push("<!--]-->");
			} else {
				$$renderer.push("<!--[!-->");
				$$renderer.push("<!--]-->");
			}
		}
		do {
			$$settled = true;
			$$inner_renderer = $$renderer.copy();
			$$render_inner($$inner_renderer);
		} while (!$$settled);
		$$renderer.subsume($$inner_renderer);
		bind_props($$props, { ref });
	});
}
// src/lib/components/ui/dropdown-menu/dropdown-menu-trigger.svelte
function Dropdown_menu_trigger($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { ref = null, $$slots, $$events, ...restProps } = $$props;
		let $$settled = true;
		let $$inner_renderer;
		function $$render_inner($$renderer) {
			if (Menu_trigger) {
				$$renderer.push("<!--[-->");
				Menu_trigger($$renderer, spread_props([
					{ "data-slot": "dropdown-menu-trigger" },
					restProps,
					{
						get ref() {
							return ref;
						},
						set ref($$value) {
							ref = $$value;
							$$settled = false;
						}
					}
				]));
				$$renderer.push("<!--]-->");
			} else {
				$$renderer.push("<!--[!-->");
				$$renderer.push("<!--]-->");
			}
		}
		do {
			$$settled = true;
			$$inner_renderer = $$renderer.copy();
			$$render_inner($$inner_renderer);
		} while (!$$settled);
		$$renderer.subsume($$inner_renderer);
		bind_props($$props, { ref });
	});
}
// src/lib/components/ui/dropdown-menu/dropdown-menu.svelte
function Dropdown_menu($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { open = false, $$slots, $$events, ...restProps } = $$props;
		let $$settled = true;
		let $$inner_renderer;
		function $$render_inner($$renderer) {
			if (Menu) {
				$$renderer.push("<!--[-->");
				Menu($$renderer, spread_props([restProps, {
					get open() {
						return open;
					},
					set open($$value) {
						open = $$value;
						$$settled = false;
					}
				}]));
				$$renderer.push("<!--]-->");
			} else {
				$$renderer.push("<!--[!-->");
				$$renderer.push("<!--]-->");
			}
		}
		do {
			$$settled = true;
			$$inner_renderer = $$renderer.copy();
			$$render_inner($$inner_renderer);
		} while (!$$settled);
		$$renderer.subsume($$inner_renderer);
		bind_props($$props, { open });
	});
}
// src/lib/components/GenerationRow.svelte
var UNITS = [
	["year", 31536e3],
	["month", 2592e3],
	["week", 604800],
	["day", 86400],
	["hour", 3600],
	["minute", 60]
];
var relativeFormat = new Intl.RelativeTimeFormat(void 0, { numeric: "auto" });
function relativeDate(date) {
	const seconds = (date.getTime() - Date.now()) / 1e3;
	const [unit, unitSeconds] = UNITS.find(([, unitSeconds]) => Math.abs(seconds) >= unitSeconds) ?? [];
	return unit ? relativeFormat.format(Math.round(seconds / unitSeconds), unit) : "just now";
}
var TABLE_COLUMNS = {
	thumbnail: "w-24",
	tags: "w-20",
	size: "w-24",
	prompts: "w-20",
	date: "w-28",
	actions: "w-28"
};
function GenerationRow($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { src, date, settings, favourite = null, onfavourite, placeholder, tags, actions, reordered = false, mergedCount = 0, mergedReordered = false, merged, table = false, sizeLabel = "", promptCount = 0, tagCount = 0, tagList = "", onopen, menu, selected = false, selecting = false, onselect, onlongpress, ondownload, oncopy, ondelete } = $$props;
		const mergedTitle = derived(() => mergedReordered ? "Prompts with the same tags, some in another order. Tap to show them" : "Prompts with the same tags. Tap to show them");
		function selectCircle($$renderer) {
			if (onselect) $$renderer.push(`<!--[0--><button${attr_class(clsx([
				"absolute top-1.5 left-1.5 z-10 grid size-6 place-items-center rounded-full border-2 text-xs font-bold transition-opacity",
				selected ? "border-primary bg-primary text-primary-foreground" : "border-white/80 bg-black/40 text-transparent hover:text-white/80",
				selected || selecting ? "opacity-100" : "opacity-0 group-hover:opacity-100 pointer-coarse:hidden"
			]))}${attr("title", selected ? "Deselect" : "Select")}>✓</button>`);
			else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]-->`);
		}
		$$renderer.push(`<div${attr_class(clsx([
			"group flex items-center gap-3 rounded-lg bg-card p-2 transition-colors hover:bg-muted/50 pointer-coarse:select-none pointer-coarse:[-webkit-touch-callout:none]",
			!table && "max-md:flex-wrap",
			mergedCount && "cursor-pointer",
			selected && "ring-2 ring-primary"
		]))}><div class="relative shrink-0">`);
		ImageMenu($$renderer, {
			actions: menu,
			mouseOnly: true,
			children: ($$renderer) => {
				element($$renderer, onopen ? "button" : "div", () => {
					$$renderer.push(`${attr_class(clsx([
						"relative grid h-16 shrink-0 place-items-center overflow-hidden rounded-md",
						table && TABLE_COLUMNS.thumbnail,
						!src && ["bg-muted", !table && "min-w-16"],
						onopen && (selecting ? "cursor-pointer" : "cursor-zoom-in")
					]))}${attr("title", onopen ? selecting ? selected ? "Deselect" : "Select" : "Open" : void 0)}`);
				}, () => {
					if (src) $$renderer.push(`<!--[0--><img${attr("src", src)} alt="" draggable="false" loading="lazy" class="block h-16 w-auto max-w-32 rounded-md object-contain"/>`);
					else if (placeholder) {
						$$renderer.push("<!--[1-->");
						placeholder($$renderer);
						$$renderer.push(`<!---->`);
					} else $$renderer.push(`<!--[-1--><span class="text-xs opacity-60">No image</span>`);
					$$renderer.push(`<!--]--> `);
					if (reordered) {
						$$renderer.push("<!--[0-->");
						Badge($$renderer, {
							variant: "secondary",
							class: "absolute top-0.5 right-0.5 px-1",
							title: "Same tags in another order",
							children: ($$renderer) => {
								$$renderer.push(`<!---->⇄`);
							},
							$$slots: { default: true }
						});
					} else $$renderer.push("<!--[-1-->");
					$$renderer.push(`<!--]--> `);
					if (mergedCount && !table) {
						$$renderer.push("<!--[0-->");
						Badge($$renderer, {
							variant: "secondary",
							class: "absolute right-0.5 bottom-0.5",
							title: mergedTitle(),
							children: ($$renderer) => {
								$$renderer.push(`<!---->+${escape_html(mergedCount)}${escape_html(mergedReordered ? " ⇄" : "")}`);
							},
							$$slots: { default: true }
						});
					} else $$renderer.push("<!--[-1-->");
					$$renderer.push(`<!--]-->`);
				});
			},
			$$slots: { default: true }
		});
		$$renderer.push(`<!----> `);
		selectCircle($$renderer);
		$$renderer.push(`<!----></div> `);
		if (table) {
			$$renderer.push("<!--[0-->");
			const tagLabel = `${tagCount} tag${tagCount === 1 ? "" : "s"}`;
			$$renderer.push(`<span class="min-w-0 flex-1 truncate text-sm"${attr("title", settings)}><span class="md:hidden"${attr("title", tagList)}>${escape_html(tagLabel)} ·</span>${escape_html(settings)}<span class="md:hidden">· ${escape_html(sizeLabel)}</span></span> <span${attr_class(clsx(["shrink-0 cursor-help text-xs tabular-nums opacity-60 max-md:hidden", TABLE_COLUMNS.tags]))}${attr("title", tagList)}>${escape_html(tagLabel)}</span> <span${attr_class(clsx(["shrink-0 text-xs tabular-nums opacity-60 max-md:hidden", TABLE_COLUMNS.size]))}>${escape_html(sizeLabel)}</span> <span${attr_class(clsx(["shrink-0 text-xs tabular-nums max-md:hidden", TABLE_COLUMNS.prompts]))}${attr("title", mergedCount ? mergedTitle() : void 0)}>×${escape_html(promptCount)}${escape_html(mergedCount ? ` ▾` : "")}${escape_html(mergedReordered ? " ⇄" : "")}</span>`);
		} else {
			$$renderer.push(`<!--[-1--><div class="flex min-w-0 flex-1 flex-col">`);
			if (tags) {
				$$renderer.push(`<!--[0--><div class="line-clamp-2 text-sm leading-6 break-words">`);
				tags($$renderer);
				$$renderer.push(`<!----></div>`);
			} else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--> `);
			if (settings) $$renderer.push(`<!--[0--><span class="truncate text-xs opacity-60"${attr("title", settings)}>${escape_html(settings)}</span>`);
			else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--></div>`);
		}
		$$renderer.push(`<!--]--> <span${attr_class(clsx(["shrink-0 text-xs opacity-60", table && TABLE_COLUMNS.date]))}${attr("title", date.toLocaleString())}>${escape_html(relativeDate(date))}</span> <div${attr_class(clsx([
			"flex shrink-0 items-center justify-end gap-2",
			table && TABLE_COLUMNS.actions,
			!table && "max-md:ml-auto"
		]))}>`);
		ImageIcons($$renderer, {
			inline: true,
			shown: true,
			favourite: favourite ?? void 0,
			onfavourite,
			ondownload,
			oncopy,
			ondelete
		});
		$$renderer.push(`<!----> `);
		if (Dropdown_menu) {
			$$renderer.push("<!--[-->");
			Dropdown_menu($$renderer, {
				children: ($$renderer) => {
					if (Dropdown_menu_trigger) {
						$$renderer.push("<!--[-->");
						Dropdown_menu_trigger($$renderer, {
							class: buttonVariants({
								variant: "outline",
								size: "sm"
							}),
							children: ($$renderer) => {
								$$renderer.push(`<!---->Use ▾`);
							},
							$$slots: { default: true }
						});
						$$renderer.push("<!--]-->");
					} else {
						$$renderer.push("<!--[!-->");
						$$renderer.push("<!--]-->");
					}
					$$renderer.push(` `);
					if (Dropdown_menu_content) {
						$$renderer.push("<!--[-->");
						Dropdown_menu_content($$renderer, {
							align: "end",
							class: "min-w-44",
							children: ($$renderer) => {
								$$renderer.push(`<!--[-->`);
								const each_array = ensure_array_like(actions);
								for (let $$index = 0, $$length = each_array.length; $$index < $$length; $$index++) {
									let action = each_array[$$index];
									if (Dropdown_menu_item) {
										$$renderer.push("<!--[-->");
										Dropdown_menu_item($$renderer, {
											disabled: action.disabled,
											title: action.title,
											onSelect: action.onclick,
											children: ($$renderer) => {
												$$renderer.push(`<!---->${escape_html(action.label)}`);
											},
											$$slots: { default: true }
										});
										$$renderer.push("<!--]-->");
									} else {
										$$renderer.push("<!--[!-->");
										$$renderer.push("<!--]-->");
									}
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
		$$renderer.push(`</div></div> `);
		$$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]-->`);
	});
}
// src/lib/components/ImageViewer.svelte
function ImageViewer($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { src, size, favourite, position, promptPosition, onclose, onstep, onstepprompt, onfavourite, ondownload, oncopy, ondelete, menu, ongoto } = $$props;
		function icons($$renderer) {
			$$renderer.push(`<!---->`);
			ImageIcons($$renderer, {
				favourite,
				shown: true,
				onfavourite,
				ondownload: src ? ondownload : void 0,
				oncopy: src ? oncopy : void 0,
				ondelete
			});
			$$renderer.push(`<!---->`);
		}
		$$renderer.push(`<div class="absolute inset-0 z-30 flex flex-col bg-background/95"><div class="flex shrink-0 flex-wrap items-center gap-1 border-b p-2">`);
		Button($$renderer, {
			variant: "ghost",
			size: "icon-sm",
			title: "Close",
			onclick: onclose,
			children: ($$renderer) => {
				$$renderer.push(`<!---->✕`);
			},
			$$slots: { default: true }
		});
		$$renderer.push(`<!----> <span class="text-sm tabular-nums opacity-70">${escape_html(position)}</span></div> <div class="relative min-h-0 flex-1 touch-none" role="presentation">`);
		if (src) {
			$$renderer.push("<!--[0-->");
			ImageMenu($$renderer, {
				actions: menu,
				children: ($$renderer) => {
					$$renderer.push(`<div class="size-full cursor-zoom-out">`);
					ZoomableImage($$renderer, {
						src,
						size,
						overlay: icons,
						ontap: onclose
					});
					$$renderer.push(`<!----></div>`);
				},
				$$slots: { default: true }
			});
		} else {
			$$renderer.push(`<!--[-1--><div class="relative grid size-full place-items-center text-sm opacity-60">No image`);
			icons($$renderer);
			$$renderer.push(`<!----></div>`);
		}
		$$renderer.push(`<!--]--> `);
		Button($$renderer, {
			variant: "secondary",
			size: "icon",
			class: "absolute top-1/2 left-2 -translate-y-1/2 max-md:hidden",
			title: "Previous image",
			onclick: () => onstep(-1),
			children: ($$renderer) => {
				$$renderer.push(`<!---->‹`);
			},
			$$slots: { default: true }
		});
		$$renderer.push(`<!----> `);
		Button($$renderer, {
			variant: "secondary",
			size: "icon",
			class: "absolute top-1/2 right-2 -translate-y-1/2 max-md:hidden",
			title: "Next image",
			onclick: () => onstep(1),
			children: ($$renderer) => {
				$$renderer.push(`<!---->›`);
			},
			$$slots: { default: true }
		});
		$$renderer.push(`<!----></div> <div class="flex shrink-0 items-center justify-center gap-2 border-t p-2">`);
		if (promptPosition) {
			$$renderer.push("<!--[0-->");
			Button($$renderer, {
				variant: "outline",
				size: "sm",
				onclick: () => onstepprompt(-1),
				children: ($$renderer) => {
					$$renderer.push(`<!---->⏮ Previous prompt`);
				},
				$$slots: { default: true }
			});
			$$renderer.push(`<!----> <span class="text-sm tabular-nums opacity-70" title="Images of this prompt">${escape_html(promptPosition)}</span>`);
		} else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--> `);
		Button($$renderer, {
			variant: "outline",
			size: "sm",
			title: "Close and show it in the list",
			onclick: ongoto,
			children: ($$renderer) => {
				$$renderer.push(`<!---->Go to`);
			},
			$$slots: { default: true }
		});
		$$renderer.push(`<!----> `);
		if (promptPosition) {
			$$renderer.push("<!--[0-->");
			Button($$renderer, {
				variant: "outline",
				size: "sm",
				onclick: () => onstepprompt(1),
				children: ($$renderer) => {
					$$renderer.push(`<!---->Next prompt ⏭`);
				},
				$$slots: { default: true }
			});
		} else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--></div></div>`);
	});
}
// src/routes/history/+page.svelte
function _page($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		const images = gallery.feed;
		const visible = derived(() => page.route.id === "/history");
		async function toggle(image) {
			await toggleFavourite(image);
			refreshHistory();
		}
		async function use(image, mode) {
			const record = mode === "text" ? null : (await getGenerationDetails(image.generation_id)).record;
			await usePrompt(record ? withRecordLoras(record, image.prompt_text) : image.prompt_text, image.src ? image.entry_id : null);
			if (record) restoreGenerationSettings(record, mode === "seed", image.seed);
		}
		const localPreviewProgress = new SvelteMap();
		let previewError = "";
		let now = performance.now();
		const progressFor = (image) => (image.candidate_id !== null ? previewProgress.get(image.candidate_id) : void 0) ?? localPreviewProgress.get(image.id);
		async function generateItemPreview(image) {
			if (image.candidate_id !== null) {
				candidateActions.generatePreview?.(image.candidate_id);
				return;
			}
			if (localPreviewProgress.has(image.id)) return;
			const setup = setupFor(generationSettings.model);
			const size = promptPage.previewSize ?? { ...generationSettings.size };
			if (comfyModel(setup.model) && !await anyComfyServerReachable()) {
				comfyUnavailable.open = true;
				return;
			}
			const progress = new GenerationProgress(estimateSetupSeconds(setup, size, 1), setup.params.steps);
			progress.start(performance.now());
			localPreviewProgress.set(image.id, progress);
			previewError = "";
			try {
				const result = await runGeneration({
					onstage: progress.onstage,
					onprogress: progress.onprogress
				}, {
					promptText: image.prompt_text,
					size,
					samples: 1,
					setup
				});
				if (image.favourite && result.images[0]) await setFavourite(result.images[0].id, true);
				await deleteImageRows([image.id]);
				await Promise.all([gallery.refresh(), refreshHistory()]);
			} catch (error) {
				if (!handleUnreachable(error)) previewError = `Preview failed: ${error instanceof Error ? error.message : error}`;
			} finally {
				localPreviewProgress.delete(image.id);
			}
		}
		const download = (image) => saveImage(image.relative_path, image.relative_path.split("/").pop() ?? "image.png");
		let copiedId = null;
		async function copy(image) {
			await navigator.clipboard.writeText(image.prompt_text);
			copiedId = image.id;
			setTimeout(() => {
				if (copiedId === image.id) copiedId = null;
			}, 1500);
		}
		const actionsFor = (image) => [
			...!image.src && !progressFor(image) ? [{
				label: "🖼️ Gen. preview",
				title: "Uses the preview settings showing now",
				quiet: true,
				onclick: () => generateItemPreview(image)
			}] : [],
			{
				label: copiedId === image.id ? "✅ Copied" : "📋 Copy",
				quiet: true,
				onclick: () => copy(image)
			},
			{
				label: "Text",
				title: "Replaces the prompt, Ctrl+Z brings the old one back",
				onclick: () => use(image, "text")
			},
			{
				label: "Text + settings",
				onclick: () => use(image, "settings")
			},
			{
				label: "Text + settings + seed",
				onclick: () => use(image, "seed")
			}
		];
		const menuFor = (image) => [...actionsFor(image), ...image.src ? [{
			label: "🖼️ Copy image",
			onclick: () => copyImage(image.relative_path)
		}, ...referenceActions(image.relative_path)] : []];
		const candidateTagCache = /* @__PURE__ */ new WeakMap();
		function parsedCandidateTags(image) {
			let parsed = candidateTagCache.get(image);
			if (!parsed) {
				parsed = JSON.parse(image.candidate_tags);
				candidateTagCache.set(image, parsed);
			}
			return parsed;
		}
		const settingsCache = /* @__PURE__ */ new WeakMap();
		function formattedSettings(image) {
			let label = settingsCache.get(image);
			if (label === void 0) {
				label = recordSettings(JSON.parse(image.parameters_json), image.seed);
				settingsCache.set(image, label);
			}
			return label;
		}
		const tagCategoryMap = new SvelteMap();
		function promptTags(image) {
			const built = buildPrompt(image.prompt_text);
			return parseTags(joinTags(built.base, ...built.characters.map((character) => character.prompt)));
		}
		const rows = derived(() => galleryView.merge ? groupSameTags(images.items, promptTags) : images.items.map((item) => [{
			item,
			reordered: false
		}]));
		const selecting = derived(() => selectedCount() > 0);
		let stickyHeight = 0;
		function pick(event, image, ids) {
			if (event.shiftKey) selectRange(image.id);
			else if (event.ctrlKey || event.metaKey || selecting()) toggleMany(ids);
			else viewerId = image.id;
		}
		let deleteSelectionArmed = false;
		async function deleteSelection() {
			if (!deleteSelectionArmed) {
				deleteSelectionArmed = true;
				return;
			}
			deleteSelectionArmed = false;
			await deleteImages(currentSelection());
			clearSelection();
		}
		async function favouriteSelection() {
			const picked = await selectedImages(currentSelection(), galleryQuery());
			const favourite = !images.items.filter((item) => picked.some((each) => each.id === item.id)).every((item) => item.favourite);
			for (const { id } of picked) await setFavourite(id, favourite);
			gallery.refresh();
			refreshHistory();
		}
		let viewerId = null;
		const listed = derived(() => rows().flat().map(({ item }) => item));
		const viewerIndex = derived(() => listed().findIndex((item) => item.id === viewerId));
		const viewerImage = derived(() => listed()[viewerIndex()]);
		const viewerRowIndex = derived(() => rows().findIndex((row) => row.some(({ item }) => item.id === viewerId)));
		const viewerRow = derived(() => rows()[viewerRowIndex()]);
		async function stepViewer(direction) {
			let next = listed()[viewerIndex() + direction];
			if (!next && direction === 1 && !images.done) {
				await gallery.loadMore();
				next = listed()[viewerIndex() + direction];
			}
			if (next) viewerId = next.id;
		}
		async function stepViewerPrompt(direction) {
			let next = rows()[viewerRowIndex() + direction];
			if (!next && direction === 1 && !images.done) {
				await gallery.loadMore();
				next = rows()[viewerRowIndex() + direction];
			}
			if (next) viewerId = next[0].item.id;
		}
		async function deleteViewerImage() {
			const image = viewerImage();
			if (!image) return;
			viewerId = (listed()[viewerIndex() + 1] ?? listed()[viewerIndex() - 1])?.id ?? null;
			await deleteImages({
				all: false,
				ids: [image.id]
			});
		}
		let highlightedId = null;
		const HIGHLIGHT_MS = 1500;
		async function goToViewerImage() {
			const rowId = viewerRow()?.[0].item.id;
			viewerId = null;
			if (rowId !== void 0) await scrollToRow(rowId);
		}
		async function scrollToRow(rowId) {
			await /* @__PURE__ */ tick();
			document.querySelector(`[data-image="${rowId}"]`)?.scrollIntoView({
				block: "center",
				behavior: "smooth"
			});
			highlightedId = rowId;
			setTimeout(() => highlightedId === rowId && (highlightedId = null), HIGHLIGHT_MS);
		}
		const filtered = derived(() => !!galleryFilter.include.trim() || !!galleryFilter.exclude.trim());
		const autoColumns = (width) => Math.max(1, Math.min(6, Math.round(width / 260)));
		const effectiveColumns = derived(() => galleryView.columns ?? autoColumns(960));
		const masonryColumns = derived(() => {
			const columns = Array.from({ length: effectiveColumns() }, () => []);
			const heights = new Array(effectiveColumns()).fill(0);
			for (const row of rows()) {
				let shortest = 0;
				for (let index = 1; index < effectiveColumns(); index++) if (heights[index] < heights[shortest]) shortest = index;
				columns[shortest].push(row);
				const first = row[0].item;
				const aspectHeight = first.src && first.width && first.height ? first.height / first.width : .45;
				heights[shortest] += aspectHeight + .12;
			}
			return columns;
		});
		const sortArrow = (column) => galleryView.sortBy === column ? galleryView.sortDescending ? " ↓" : " ↑" : "";
		function entry($$renderer, image, reordered, others, nested = false) {
			const ids = [image.id, ...others.map(({ item }) => item.id)];
			function tags($$renderer) {
				if (image.candidate_tags !== null) {
					$$renderer.push("<!--[0-->");
					CandidateTags($$renderer, {
						tags: parsedCandidateTags(image),
						text: image.candidate_text,
						appended: image.prompt_text !== image.candidate_text
					});
				} else {
					$$renderer.push("<!--[-1-->");
					PromptText($$renderer, {
						text: image.prompt_text,
						categories: tagCategoryMap
					});
				}
				$$renderer.push(`<!--]-->`);
			}
			const progress = progressFor(image);
			function placeholder($$renderer) {
				if (progress) {
					$$renderer.push("<!--[0-->");
					const status = progress.status(now);
					const done = progress.fraction(now);
					$$renderer.push(`<div class="flex flex-col items-center gap-2 px-2 text-center text-sm opacity-70">`);
					Spinner($$renderer, { class: galleryView.rows ? "" : "size-6" });
					$$renderer.push(`<!----> `);
					if (status && !galleryView.rows) $$renderer.push(`<!--[0--><span>${escape_html(status)}</span>`);
					else $$renderer.push("<!--[-1-->");
					$$renderer.push(`<!--]--></div> `);
					if (done != null) $$renderer.push(`<!--[0--><span class="absolute bottom-0 left-0 h-1 bg-primary/60 transition-[width] duration-100 ease-linear"${attr_style("", { width: `${stringify(done * 100)}%` })}></span>`);
					else $$renderer.push("<!--[-1-->");
					$$renderer.push(`<!--]-->`);
				} else $$renderer.push(`<!--[-1--><span${attr_class(clsx(["opacity-60", galleryView.rows ? "text-xs" : "text-sm"]))}>No image</span>`);
				$$renderer.push(`<!--]-->`);
			}
			const actions = actionsFor(image);
			const menu = menuFor(image);
			function merged($$renderer) {
				$$renderer.push(`<!--[-->`);
				const each_array = ensure_array_like(others);
				for (let $$index = 0, $$length = each_array.length; $$index < $$length; $$index++) {
					let other = each_array[$$index];
					entry($$renderer, other.item, other.reordered, [], true);
				}
				$$renderer.push(`<!--]-->`);
			}
			if (galleryView.rows) {
				$$renderer.push("<!--[0-->");
				GenerationRow($$renderer, {
					onopen: (event) => pick(event, image, ids),
					menu,
					selected: isSelected(image.id),
					selecting: selecting(),
					onselect: (event) => event.shiftKey ? selectRange(image.id) : toggleMany(ids),
					onlongpress: () => toggleMany(ids),
					ondownload: image.src ? () => download(image) : void 0,
					oncopy: image.src ? () => copyImage(image.relative_path) : void 0,
					ondelete: () => deleteImages({
						all: false,
						ids: [image.id]
					}),
					placeholder,
					src: image.src || null,
					date: new Date(image.created_at),
					settings: formattedSettings(image),
					favourite: image.favourite,
					onfavourite: () => toggle(image),
					reordered,
					mergedCount: others.length,
					mergedReordered: others.some((other) => other.reordered),
					merged: others.length ? merged : void 0,
					tags: nested ? void 0 : tags,
					table: true,
					sizeLabel: `${stringify(image.width)}×${stringify(image.height)}`,
					promptCount: image.prompt_count,
					tagCount: image.tag_count,
					tagList: image.prompt_text,
					actions
				});
			} else {
				$$renderer.push("<!--[-1-->");
				GenerationCard($$renderer, {
					onopen: (event) => pick(event, image, ids),
					menu,
					selected: isSelected(image.id),
					selecting: selecting(),
					onselect: (event) => event.shiftKey ? selectRange(image.id) : toggleMany(ids),
					onlongpress: () => toggleMany(ids),
					ondownload: image.src ? () => download(image) : void 0,
					oncopy: image.src ? () => copyImage(image.relative_path) : void 0,
					ondelete: () => deleteImages({
						all: false,
						ids: [image.id]
					}),
					placeholder,
					src: image.src || null,
					size: image,
					favourite: image.favourite,
					onfavourite: () => toggle(image),
					tags,
					onpreview: !image.src && !progress ? () => generateItemPreview(image) : void 0
				});
			}
			$$renderer.push(`<!--]-->`);
		}
		let $$settled = true;
		let $$inner_renderer;
		function $$render_inner($$renderer) {
			$$renderer.push(`<div class="flex h-full">`);
			PromptGenerator($$renderer, { visible: visible() });
			$$renderer.push(`<!----> <div class="relative min-w-0 flex-1"><section${attr_class(clsx(["isolate h-full overflow-y-auto pb-3 max-md:pb-15", galleryView.rows ? "px-3" : "px-1.5"]))}><div${attr_class(clsx(["sticky top-0 z-20 mb-2 border-b border-border/60 bg-background/85 backdrop-blur-md", galleryView.rows ? "-mx-3" : "-mx-1.5"]))}>`);
			if (selecting()) {
				$$renderer.push(`<!--[0--><div class="flex items-center gap-2 border-b bg-card px-3 py-2">`);
				Button($$renderer, {
					variant: "ghost",
					size: "icon-sm",
					title: "Clear the selection (Esc)",
					onclick: clearSelection,
					children: ($$renderer) => {
						$$renderer.push(`<!---->✕`);
					},
					$$slots: { default: true }
				});
				$$renderer.push(`<!----> <span class="text-sm">${escape_html(selectedCount())} selected</span> `);
				if (allPicked()) {
					$$renderer.push("<!--[0-->");
					Button($$renderer, {
						variant: "outline",
						size: "sm",
						onclick: clearSelection,
						children: ($$renderer) => {
							$$renderer.push(`<!---->Deselect all`);
						},
						$$slots: { default: true }
					});
				} else {
					$$renderer.push("<!--[-1-->");
					Button($$renderer, {
						variant: "outline",
						size: "sm",
						title: "Every image the filters show",
						onclick: selectAll,
						children: ($$renderer) => {
							$$renderer.push(`<!---->Select all`);
						},
						$$slots: { default: true }
					});
				}
				$$renderer.push(`<!--]--> <div class="ml-auto flex gap-1">`);
				Button($$renderer, {
					variant: "ghost",
					size: "sm",
					title: "Favourite them",
					onclick: favouriteSelection,
					children: ($$renderer) => {
						$$renderer.push(`<!---->💖`);
					},
					$$slots: { default: true }
				});
				$$renderer.push(`<!----> `);
				Button($$renderer, {
					variant: deleteSelectionArmed ? "destructive" : "ghost",
					size: "sm",
					title: "Delete them",
					onclick: deleteSelection,
					onblur: () => deleteSelectionArmed = false,
					children: ($$renderer) => {
						$$renderer.push(`<!---->${escape_html(deleteSelectionArmed ? `Delete ${selectedCount()}?` : "🗑️")}`);
					},
					$$slots: { default: true }
				});
				$$renderer.push(`<!----></div></div>`);
			} else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]-->  <div class="flex flex-wrap items-center gap-1 px-3 py-2.5 md:pl-8">`);
			if (Popover) {
				$$renderer.push("<!--[-->");
				Popover($$renderer, {
					children: ($$renderer) => {
						if (Popover_trigger) {
							$$renderer.push("<!--[-->");
							Popover_trigger($$renderer, {
								class: buttonVariants({
									variant: filtered() ? "secondary" : "outline",
									size: "sm"
								}),
								children: ($$renderer) => {
									$$renderer.push(`<!---->🔍 Filter${escape_html(filtered() ? " ·" : "")} ▾`);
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
								class: "flex w-80 flex-col gap-1",
								children: ($$renderer) => {
									$$renderer.push(`<span class="text-sm">Tags</span> <div class="flex gap-1">`);
									Input($$renderer, {
										name: "galleryInclude",
										title: "Include, parts of tags work too",
										placeholder: "Include",
										get value() {
											return galleryFilter.include;
										},
										set value($$value) {
											galleryFilter.include = $$value;
											$$settled = false;
										}
									});
									$$renderer.push(`<!----> `);
									Input($$renderer, {
										name: "galleryExclude",
										title: "Exclude, parts of tags work too",
										placeholder: "Exclude",
										get value() {
											return galleryFilter.exclude;
										},
										set value($$value) {
											galleryFilter.exclude = $$value;
											$$settled = false;
										}
									});
									$$renderer.push(`<!----></div> <span class="text-xs opacity-60">Separated by commas, hair finds long hair</span>`);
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
			if (filtered()) {
				$$renderer.push("<!--[0-->");
				Button($$renderer, {
					variant: "ghost",
					size: "icon-sm",
					title: "Clear tag filters",
					onclick: () => {
						galleryFilter.include = "";
						galleryFilter.exclude = "";
					},
					children: ($$renderer) => {
						$$renderer.push(`<!---->✕`);
					},
					$$slots: { default: true }
				});
			} else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--> `);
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
									$$renderer.push(`<!---->↕ ${escape_html(GALLERY_SORTS.find((option) => option.value === galleryView.sortBy)?.label)}${escape_html(sortArrow(galleryView.sortBy))} ▾`);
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
									const each_array_1 = ensure_array_like(GALLERY_SORTS);
									for (let $$index_1 = 0, $$length = each_array_1.length; $$index_1 < $$length; $$index_1++) {
										let option = each_array_1[$$index_1];
										Button($$renderer, {
											variant: galleryView.sortBy === option.value ? "secondary" : "ghost",
											size: "sm",
											class: "justify-start",
											title: galleryView.sortBy === option.value ? "Flip the order" : void 0,
											onclick: () => sortGalleryBy(option.value),
											children: ($$renderer) => {
												$$renderer.push(`<!---->${escape_html(option.label)}${escape_html(sortArrow(option.value))}`);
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
			$$renderer.push(` `);
			ToggleButton($$renderer, {
				title: "Favourites only",
				get checked() {
					return galleryFilter.favourites;
				},
				set checked($$value) {
					galleryFilter.favourites = $$value;
					$$settled = false;
				},
				children: ($$renderer) => {
					$$renderer.push(`<!---->💖`);
				},
				$$slots: { default: true }
			});
			$$renderer.push(`<!----> <div class="ml-auto flex gap-1">`);
			if (galleryView.rows) {
				$$renderer.push("<!--[0-->");
				ToggleButton($$renderer, {
					title: "Shows images with the same tags in any order as one row",
					get checked() {
						return galleryView.merge;
					},
					set checked($$value) {
						galleryView.merge = $$value;
						$$settled = false;
					},
					children: ($$renderer) => {
						$$renderer.push(`<!---->🔗 Merge`);
					},
					$$slots: { default: true }
				});
			} else {
				$$renderer.push(`<!--[-1--><div class="flex items-center gap-2 px-1.5" title="Number of columns">`);
				Slider($$renderer, {
					type: "single",
					class: "w-24",
					min: 1,
					max: 6,
					step: 1,
					value: effectiveColumns(),
					onValueChange: (value) => galleryView.columns = value
				});
				$$renderer.push(`<!----> <span class="w-10 text-xs tabular-nums text-muted-foreground">${escape_html(effectiveColumns())} col${escape_html(effectiveColumns() === 1 ? "" : "s")}</span></div>`);
			}
			$$renderer.push(`<!--]--> `);
			Button($$renderer, {
				variant: "outline",
				size: "sm",
				onclick: () => {
					galleryView.rows = !galleryView.rows;
					if (galleryView.rows) gallery.refresh();
				},
				children: ($$renderer) => {
					$$renderer.push(`<!---->${escape_html(galleryView.rows ? "▦ Cards" : "☰ Rows")}`);
				},
				$$slots: { default: true }
			});
			$$renderer.push(`<!----></div></div></div> `);
			if (previewError) $$renderer.push(`<!--[0--><div class="mb-2 flex items-center justify-between gap-2 rounded-lg border border-destructive/40 bg-destructive/15 px-3 py-2 text-sm text-destructive"><span>${escape_html(previewError)}</span> <button type="button" class="cursor-pointer opacity-70 hover:opacity-100" title="Dismiss">✕</button></div>`);
			else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--> `);
			if (galleryView.rows) {
				$$renderer.push(`<!--[0--><div class="flex flex-col gap-1.5">`);
				if (rows().length) {
					$$renderer.push("<!--[0-->");
					function heading($$renderer, label, width, column) {
						if (column) {
							$$renderer.push(`<!--[0--><div${attr_class(clsx(["shrink-0", width]))}>`);
							Button($$renderer, {
								variant: galleryView.sortBy === column ? "secondary" : "ghost",
								size: "sm",
								class: "-ml-2.5",
								title: galleryView.sortBy === column ? "Flip the order" : `Sort by ${label.toLowerCase()}`,
								onclick: () => sortGalleryBy(column),
								children: ($$renderer) => {
									$$renderer.push(`<!---->${escape_html(label)}<span${attr_class(clsx(["opacity-60", galleryView.sortBy !== column && "invisible"]))}>${escape_html(galleryView.sortDescending ? "↓" : "↑")}</span>`);
								},
								$$slots: { default: true }
							});
							$$renderer.push(`<!----></div>`);
						} else $$renderer.push(`<!--[-1--><span${attr_class(clsx(["shrink-0 font-medium opacity-60", width]))}>${escape_html(label)}</span>`);
						$$renderer.push(`<!--]-->`);
					}
					$$renderer.push(`<div class="sticky z-10 -mt-2 flex items-center gap-3 border-b bg-background px-2 pt-1 pb-2 text-sm max-md:hidden"${attr_style("", { top: `${stringify(stickyHeight)}px` })}>`);
					heading($$renderer, "", TABLE_COLUMNS.thumbnail);
					$$renderer.push(`<!----> `);
					heading($$renderer, "Settings", "min-w-0 flex-1", "settings");
					$$renderer.push(`<!----> `);
					heading($$renderer, "Tags", TABLE_COLUMNS.tags, "tags");
					$$renderer.push(`<!----> `);
					heading($$renderer, "Size", TABLE_COLUMNS.size, "size");
					$$renderer.push(`<!----> `);
					heading($$renderer, "Images", TABLE_COLUMNS.prompts, "prompts");
					$$renderer.push(`<!----> `);
					heading($$renderer, "Date", TABLE_COLUMNS.date, "date");
					$$renderer.push(`<!----> `);
					heading($$renderer, "", TABLE_COLUMNS.actions);
					$$renderer.push(`<!----></div>`);
				} else $$renderer.push("<!--[-1-->");
				$$renderer.push(`<!--]--> <!--[-->`);
				const each_array_2 = ensure_array_like(rows());
				for (let $$index_2 = 0, $$length = each_array_2.length; $$index_2 < $$length; $$index_2++) {
					let [{ item: first }, ...others] = each_array_2[$$index_2];
					$$renderer.push(`<div${attr("data-image", first.id)}${attr_class(clsx(["min-w-0 rounded-lg transition-shadow", highlightedId === first.id && "ring-2 ring-primary"]))}>`);
					entry($$renderer, first, false, others);
					$$renderer.push(`<!----></div>`);
				}
				$$renderer.push(`<!--]--></div>`);
			} else {
				$$renderer.push(`<!--[-1--><div>`);
				if (rows().length) {
					$$renderer.push(`<!--[0--><div class="flex items-start gap-1.5"><!--[-->`);
					const each_array_3 = ensure_array_like(masonryColumns());
					for (let columnIndex = 0, $$length = each_array_3.length; columnIndex < $$length; columnIndex++) {
						let column = each_array_3[columnIndex];
						$$renderer.push(`<div class="flex min-w-0 flex-1 flex-col gap-1.5"><!--[-->`);
						const each_array_4 = ensure_array_like(column);
						for (let $$index_3 = 0, $$length = each_array_4.length; $$index_3 < $$length; $$index_3++) {
							let [{ item: first }, ...others] = each_array_4[$$index_3];
							$$renderer.push(`<div${attr("data-image", first.id)}${attr_class(clsx(["min-w-0 transition-shadow", highlightedId === first.id && "ring-2 ring-primary"]))}>`);
							entry($$renderer, first, false, others);
							$$renderer.push(`<!----></div>`);
						}
						$$renderer.push(`<!--]--></div>`);
					}
					$$renderer.push(`<!--]--></div>`);
				} else $$renderer.push("<!--[-1-->");
				$$renderer.push(`<!--]--></div>`);
			}
			$$renderer.push(`<!--]--> `);
			if (!rows().length && !images.loading) $$renderer.push(`<!--[0--><p class="py-8 text-center text-sm opacity-50">${escape_html(galleryFilter.include.trim() || galleryFilter.exclude.trim() ? "No images match those tags." : galleryFilter.favourites ? "Press 💖 on an image to keep it here." : "No generations yet!")}</p>`);
			else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--> `);
			if (images.loading) {
				$$renderer.push("<!--[0-->");
				Spinner($$renderer, { class: "size-6 mx-auto mt-3 block" });
			} else if (!images.done) $$renderer.push(`<!--[1--><div class="h-px"></div>`);
			else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--></section> `);
			$$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--> `);
			if (viewerImage() && visible()) {
				$$renderer.push("<!--[0-->");
				ImageViewer($$renderer, {
					src: viewerImage().src || null,
					size: viewerImage(),
					favourite: viewerImage().favourite,
					position: `${stringify(viewerIndex() + 1)} / ${stringify(listed().length)}${images.done ? "" : "+"}`,
					promptPosition: viewerRow() && viewerRow().length > 1 ? `${viewerRow().findIndex(({ item }) => item.id === viewerId) + 1} / ${viewerRow().length}` : null,
					onclose: () => viewerId = null,
					onstep: stepViewer,
					onstepprompt: stepViewerPrompt,
					onfavourite: () => toggle(viewerImage()),
					ondownload: () => download(viewerImage()),
					oncopy: () => copyImage(viewerImage().relative_path),
					ondelete: deleteViewerImage,
					menu: menuFor(viewerImage()) ?? [],
					ongoto: goToViewerImage
				});
			} else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--></div></div>`);
		}
		do {
			$$settled = true;
			$$inner_renderer = $$renderer.copy();
			$$render_inner($$inner_renderer);
		} while (!$$settled);
		$$renderer.subsume($$inner_renderer);
	});
}
export { _page as t };
