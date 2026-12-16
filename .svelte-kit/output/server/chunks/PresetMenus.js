import { C as attr, E as escape_html, _ as spread_props, c as attr_class, f as bind_props, g as props_id, h as ensure_array_like, k as on, l as attr_style, m as element, o as tick, p as derived, u as attributes, v as stringify, w as clsx } from "./internal.js";
import { Bn as getEventTargetClosest, Br as BoxSymbol, Bt as fileBaseName, C as MODELS, Cr as getDataTransitionAttrs, D as getAnlas, Dr as getWindow, Dt as qualityPresets, Er as getDocument, Et as maxSamples, F as comfyChoices, Fr as MediaQuery, Ft as ANIMA_SAMPLERS, Gn as createId, Gr as isWritableBox, Hn as Portal, Hr as boxFrom, I as comfyOptions, It as ANIMA_SCHEDULERS, Jr as toReadonlyBox, Kn as noop, Kr as isWritableSymbol, Ln as CONTEXT_MENU_TRIGGER_ATTR, Lt as animaChoices, M as listGenerations, Mn as isFocusable, Nn as isTabbable, Nr as watch, Nt as settings, Or as afterTick, Ot as ucPresets, Pn as tabbable, Pr as Context, Pt as persisted, Qn as isHTMLElement, Rr as mergeProps, Rt as animaModel, Sr as getDataOpenClosed, T as SAMPLERS, Tr as DOMContext, Tt as findPreset, Un as resolveDirProp, Ur as boxWith, Ut as fromOldSyntax, V as refreshComfyOptions, Vn as isEventTargetWithin, Vr as boxFlatten, Vt as loraName, Wr as isBox, Xn as isElement, Y as db, Yn as isDisabledElement, Zn as isElementOrSVGElement, _n as Popper_layer, _t as loraStrengths, an as parseTags, ar as ARROW_UP, bn as Floating_layer, br as getAriaChecked, cr as ENTER, dt as withSavedCharacterTags, er as isSelectableInput, fr as PAGE_DOWN, ft as generationSettings, gn as Popper_layer_force_mount, gr as boolToStr, gt as loraLastUsed, hn as cn, hr as boolToEmptyStrOrUndef, ht as loraFirstSeen, ir as ARROW_RIGHT, jn as focusable, k as getGenerationDetails, ln as toast, m as withRecordLoras, mn as buttonVariants, mt as loraAliases, nr as ARROW_DOWN, pn as Button, pr as PAGE_UP, qn as PresenceManager, qr as simpleBox, rr as ARROW_LEFT, u as restoreGenerationSettings, ur as HOME, vn as Floating_layer_anchor, vr as boolToTrueOrUndef, vt as prompt, w as MODES, wr as attachRef, wt as RESOLUTIONS, xn as Hidden_input, xr as getDataChecked, yn as getFloatingContentCSSVars, yr as createBitsAttrs, zn as CustomEventDispatcher, zt as comfyModel } from "./check.js";
import { a as Dialog, i as Info, o as DOMTypeahead, t as SelectMenu } from "./SelectMenu.js";
import { a as Popover_content, i as Popover_trigger, n as Slider, o as Input, r as Popover, t as Checkbox } from "./checkbox.js";
import { n as goto } from "./state.js";
import { tv } from "tailwind-variants";
import { openUrl } from "@tauri-apps/plugin-opener";
import { convertFileSrc } from "@tauri-apps/api/core";
import { save } from "@tauri-apps/plugin-dialog";
import { BaseDirectory, copyFile, exists, readFile, remove } from "@tauri-apps/plugin-fs";
import { appDataDir, join } from "@tauri-apps/api/path";
// node_modules/.pnpm/svelte-toolbelt@0.10.7_@sve_c2131fa370372895bf6b09c9b0bfbfb8/node_modules/svelte-toolbelt/dist/box/box.svelte.js
function box(initialValue) {
	let current = initialValue;
	return {
		[BoxSymbol]: true,
		[isWritableSymbol]: true,
		get current() {
			return current;
		},
		set current(v) {
			current = v;
		}
	};
}
box.from = boxFrom;
box.with = boxWith;
box.flatten = boxFlatten;
box.readonly = toReadonlyBox;
box.isBox = isBox;
box.isWritableBox = isWritableBox;
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/internal/locale.js
/**
* Detects the text direction in the element.
* @returns {Direction} The text direction ('ltr' for left-to-right or 'rtl' for right-to-left).
*/
function getElemDirection(elem) {
	return window.getComputedStyle(elem).getPropertyValue("direction");
}
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/internal/get-directional-keys.js
var FIRST_KEYS$1 = [
	ARROW_DOWN,
	PAGE_UP,
	HOME
];
var LAST_KEYS$1 = [
	ARROW_UP,
	PAGE_DOWN,
	"End"
];
[...FIRST_KEYS$1, ...LAST_KEYS$1];
/**
* A utility function that returns the next key based on the direction and orientation.
*/
function getNextKey(dir = "ltr", orientation = "horizontal") {
	return {
		horizontal: dir === "rtl" ? ARROW_LEFT : ARROW_RIGHT,
		vertical: ARROW_DOWN
	}[orientation];
}
/**
* A utility function that returns the previous key based on the direction and orientation.
*/
function getPrevKey(dir = "ltr", orientation = "horizontal") {
	return {
		horizontal: dir === "rtl" ? ARROW_RIGHT : ARROW_LEFT,
		vertical: ARROW_UP
	}[orientation];
}
/**
* A utility function that returns the next and previous keys based on the direction
* and orientation.
*/
function getDirectionalKeys(dir = "ltr", orientation = "horizontal") {
	if (!["ltr", "rtl"].includes(dir)) dir = "ltr";
	if (!["horizontal", "vertical"].includes(orientation)) orientation = "horizontal";
	return {
		nextKey: getNextKey(dir, orientation),
		prevKey: getPrevKey(dir, orientation)
	};
}
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/internal/css-escape.js
/**
* https://github.com/mathiasbynens/CSS.escape
*
* @param value - The value to escape for use as a CSS identifier
* @returns The escaped CSS identifier string
*/
function cssEscape(value) {
	if (typeof CSS !== "undefined" && typeof CSS.escape === "function") return CSS.escape(value);
	const length = value.length;
	let index = -1;
	let codeUnit;
	let result = "";
	const firstCodeUnit = value.charCodeAt(0);
	if (length === 1 && firstCodeUnit === 45) return "\\" + value;
	while (++index < length) {
		codeUnit = value.charCodeAt(index);
		if (codeUnit === 0) {
			result += "�";
			continue;
		}
		if (codeUnit >= 1 && codeUnit <= 31 || codeUnit === 127 || index === 0 && codeUnit >= 48 && codeUnit <= 57 || index === 1 && codeUnit >= 48 && codeUnit <= 57 && firstCodeUnit === 45) {
			result += "\\" + codeUnit.toString(16) + " ";
			continue;
		}
		if (codeUnit >= 128 || codeUnit === 45 || codeUnit === 95 || codeUnit >= 48 && codeUnit <= 57 || codeUnit >= 65 && codeUnit <= 90 || codeUnit >= 97 && codeUnit <= 122) {
			result += value.charAt(index);
			continue;
		}
		result += "\\" + value.charAt(index);
	}
	return result;
}
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/internal/roving-focus-group.js
var RovingFocusGroup = class {
	#opts;
	#currentTabStopId = box(null);
	constructor(opts) {
		this.#opts = opts;
	}
	getCandidateNodes() {
		return [];
	}
	/**
	* Excludes candidates whose closest `[rootAttr]` ancestor is a nested root
	* rather than `rootNode` itself.
	*/
	#ownCandidates(rootNode, candidates) {
		const rootAttr = this.#opts.rootAttr;
		if (!rootAttr) return candidates;
		const rootSelector = `[${rootAttr}]`;
		return candidates.filter((node) => node.closest(rootSelector) === rootNode);
	}
	focusFirstCandidate() {
		const items = this.getCandidateNodes();
		if (!items.length) return;
		items[0]?.focus();
	}
	handleKeydown(node, e, both = false) {
		const rootNode = this.#opts.rootNode.current;
		if (!rootNode || !node) return;
		const items = this.getCandidateNodes();
		if (!items.length) return;
		const currentIndex = items.indexOf(node);
		const { nextKey, prevKey } = getDirectionalKeys(getElemDirection(rootNode), this.#opts.orientation.current);
		const loop = this.#opts.loop.current;
		const keyToIndex = {
			[nextKey]: currentIndex + 1,
			[prevKey]: currentIndex - 1,
			[HOME]: 0,
			["End"]: items.length - 1
		};
		if (both) {
			const altNextKey = nextKey === "ArrowDown" ? ARROW_RIGHT : ARROW_DOWN;
			const altPrevKey = prevKey === "ArrowUp" ? ARROW_LEFT : ARROW_UP;
			keyToIndex[altNextKey] = currentIndex + 1;
			keyToIndex[altPrevKey] = currentIndex - 1;
		}
		let itemIndex = keyToIndex[e.key];
		if (itemIndex === void 0) return;
		e.preventDefault();
		if (itemIndex < 0 && loop) itemIndex = items.length - 1;
		else if (itemIndex === items.length && loop) itemIndex = 0;
		const itemToFocus = items[itemIndex];
		if (!itemToFocus) return;
		itemToFocus.focus();
		this.#currentTabStopId.current = itemToFocus.id;
		this.#opts.onCandidateFocus?.(itemToFocus);
		return itemToFocus;
	}
	getTabIndex(node) {
		const items = this.getCandidateNodes();
		const anyActive = this.#currentTabStopId.current !== null;
		if (node && !anyActive && items[0] === node) {
			this.#currentTabStopId.current = node.id;
			return 0;
		} else if (node?.id === this.#currentTabStopId.current) return 0;
		return -1;
	}
	setCurrentTabStopId(id) {
		this.#currentTabStopId.current = id;
	}
	focusCurrentTabStop() {
		const currentTabStopId = this.#currentTabStopId.current;
		if (!currentTabStopId) return;
		const currentTabStop = this.#opts.rootNode.current?.querySelector(`#${cssEscape(currentTabStopId)}`);
		if (!currentTabStop || !isHTMLElement(currentTabStop)) return;
		currentTabStop.focus();
	}
};
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/internal/mount-animation.svelte.js
var blockedAnimationStyle = {
	animationName: "none",
	transitionDuration: "0s"
};
var MountAnimationGuard = class {
	#prevented = false;
	constructor(open) {
		this.#prevented = open();
		watch.pre(open, () => {
			this.#prevented = false;
		}, { lazy: true });
	}
	get style() {
		return this.#prevented ? blockedAnimationStyle : void 0;
	}
};
/**
* Measures `node` at its full size with animations and transitions blocked, then
* restores its inline styles.
*/
function measureWithoutAnimation(node) {
	const { animationName, transitionDuration } = node.style;
	node.style.animationName = blockedAnimationStyle.animationName;
	node.style.transitionDuration = blockedAnimationStyle.transitionDuration;
	const rect = node.getBoundingClientRect();
	node.style.animationName = animationName;
	node.style.transitionDuration = transitionDuration;
	return rect;
}
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/bits/collapsible/collapsible.svelte.js
var collapsibleAttrs = createBitsAttrs({
	component: "collapsible",
	parts: [
		"root",
		"content",
		"trigger"
	]
});
var CollapsibleRootContext = new Context("Collapsible.Root");
var CollapsibleRootState = class CollapsibleRootState {
	static create(opts) {
		return CollapsibleRootContext.set(new CollapsibleRootState(opts));
	}
	opts;
	attachment;
	contentNode = null;
	contentPresence;
	contentId = void 0;
	constructor(opts) {
		this.opts = opts;
		this.toggleOpen = this.toggleOpen.bind(this);
		this.attachment = attachRef(this.opts.ref);
		this.contentPresence = new PresenceManager({
			ref: boxWith(() => this.contentNode),
			open: this.opts.open,
			onComplete: () => {
				this.opts.onOpenChangeComplete.current(this.opts.open.current);
			}
		});
	}
	toggleOpen() {
		this.opts.open.current = !this.opts.open.current;
	}
	#props = derived(() => ({
		id: this.opts.id.current,
		"data-state": getDataOpenClosed(this.opts.open.current),
		"data-disabled": boolToEmptyStrOrUndef(this.opts.disabled.current),
		[collapsibleAttrs.root]: "",
		...this.attachment
	}));
	get props() {
		return this.#props();
	}
	set props($$value) {
		return this.#props($$value);
	}
};
var CollapsibleContentState = class CollapsibleContentState {
	static create(opts) {
		return new CollapsibleContentState(opts, CollapsibleRootContext.get());
	}
	opts;
	root;
	attachment;
	#present = derived(() => {
		if (this.opts.hiddenUntilFound.current) return this.root.opts.open.current;
		return this.opts.forceMount.current || this.root.opts.open.current;
	});
	get present() {
		return this.#present();
	}
	set present($$value) {
		return this.#present($$value);
	}
	#mountAnimationGuard;
	#width = 0;
	#height = 0;
	constructor(opts, root) {
		this.opts = opts;
		this.root = root;
		this.#mountAnimationGuard = new MountAnimationGuard(() => this.root.opts.open.current);
		this.root.contentId = this.opts.id.current;
		this.attachment = attachRef(this.opts.ref, (v) => this.root.contentNode = v);
		watch.pre(() => this.opts.id.current, (id) => {
			this.root.contentId = id;
		});
		watch.pre([() => this.opts.ref.current, () => this.opts.hiddenUntilFound.current], ([node, hiddenUntilFound]) => {
			if (!node || !hiddenUntilFound) return;
			const handleBeforeMatch = () => {
				if (this.root.opts.open.current) return;
				requestAnimationFrame(() => {
					this.root.opts.open.current = true;
				});
			};
			return on(node, "beforematch", handleBeforeMatch);
		});
		watch([() => this.opts.ref.current, () => this.present], ([node]) => {
			if (!node) return;
			let active = true;
			afterTick(() => {
				if (!active) return;
				if (!this.opts.ref.current) return;
				const rect = measureWithoutAnimation(node);
				this.#height = rect.height;
				this.#width = rect.width;
			});
			return () => {
				active = false;
			};
		});
	}
	get shouldRender() {
		return this.root.contentPresence.shouldRender;
	}
	#snippetProps = derived(() => ({ open: this.root.opts.open.current }));
	get snippetProps() {
		return this.#snippetProps();
	}
	set snippetProps($$value) {
		return this.#snippetProps($$value);
	}
	#props = derived(() => ({
		id: this.opts.id.current,
		style: {
			"--bits-collapsible-content-height": this.#height ? `${this.#height}px` : void 0,
			"--bits-collapsible-content-width": this.#width ? `${this.#width}px` : void 0,
			...this.#mountAnimationGuard.style
		},
		hidden: this.opts.hiddenUntilFound.current && !this.root.opts.open.current ? "until-found" : void 0,
		"data-state": getDataOpenClosed(this.root.opts.open.current),
		...getDataTransitionAttrs(this.root.contentPresence.transitionStatus),
		"data-disabled": boolToEmptyStrOrUndef(this.root.opts.disabled.current),
		[collapsibleAttrs.content]: "",
		...this.opts.hiddenUntilFound.current && !this.shouldRender ? {} : { hidden: this.opts.hiddenUntilFound.current ? !this.shouldRender : this.opts.forceMount.current ? void 0 : !this.shouldRender },
		...this.attachment
	}));
	get props() {
		return this.#props();
	}
	set props($$value) {
		return this.#props($$value);
	}
};
var CollapsibleTriggerState = class CollapsibleTriggerState {
	static create(opts) {
		return new CollapsibleTriggerState(opts, CollapsibleRootContext.get());
	}
	opts;
	root;
	attachment;
	#isDisabled = derived(() => this.opts.disabled.current || this.root.opts.disabled.current);
	constructor(opts, root) {
		this.opts = opts;
		this.root = root;
		this.attachment = attachRef(this.opts.ref);
		this.onclick = this.onclick.bind(this);
		this.onkeydown = this.onkeydown.bind(this);
	}
	onclick(e) {
		if (this.#isDisabled()) return;
		if (e.button !== 0) return e.preventDefault();
		this.root.toggleOpen();
	}
	onkeydown(e) {
		if (this.#isDisabled()) return;
		if (e.key === " " || e.key === "Enter") {
			e.preventDefault();
			this.root.toggleOpen();
		}
	}
	#props = derived(() => ({
		id: this.opts.id.current,
		type: "button",
		disabled: this.#isDisabled(),
		"aria-controls": this.root.contentId,
		"aria-expanded": boolToStr(this.root.opts.open.current),
		"data-state": getDataOpenClosed(this.root.opts.open.current),
		"data-disabled": boolToEmptyStrOrUndef(this.#isDisabled()),
		[collapsibleAttrs.trigger]: "",
		onclick: this.onclick,
		onkeydown: this.onkeydown,
		...this.attachment
	}));
	get props() {
		return this.#props();
	}
	set props($$value) {
		return this.#props($$value);
	}
};
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/bits/collapsible/components/collapsible.svelte
function Collapsible$1($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		const uid = props_id($$renderer);
		let { children, child, id = createId(uid), ref = null, open = false, disabled = false, onOpenChange = noop, onOpenChangeComplete = noop, $$slots, $$events, ...restProps } = $$props;
		const rootState = CollapsibleRootState.create({
			open: boxWith(() => open, (v) => {
				open = v;
				onOpenChange(v);
			}),
			disabled: boxWith(() => disabled),
			id: boxWith(() => id),
			ref: boxWith(() => ref, (v) => ref = v),
			onOpenChangeComplete: boxWith(() => onOpenChangeComplete)
		});
		const mergedProps = derived(() => mergeProps(restProps, rootState.props));
		if (child) {
			$$renderer.push("<!--[0-->");
			child($$renderer, { props: mergedProps() });
			$$renderer.push(`<!---->`);
		} else {
			$$renderer.push(`<!--[-1--><div${attributes({ ...mergedProps() })}>`);
			children?.($$renderer);
			$$renderer.push(`<!----></div>`);
		}
		$$renderer.push(`<!--]-->`);
		bind_props($$props, {
			ref,
			open
		});
	});
}
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/bits/collapsible/components/collapsible-content.svelte
function Collapsible_content$1($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		const uid = props_id($$renderer);
		let { child, ref = null, forceMount = false, hiddenUntilFound = false, children, id = createId(uid), $$slots, $$events, ...restProps } = $$props;
		const contentState = CollapsibleContentState.create({
			id: boxWith(() => id),
			forceMount: boxWith(() => forceMount),
			hiddenUntilFound: boxWith(() => hiddenUntilFound),
			ref: boxWith(() => ref, (v) => ref = v)
		});
		const mergedProps = derived(() => mergeProps(restProps, contentState.props));
		if (child) {
			$$renderer.push("<!--[0-->");
			child($$renderer, {
				...contentState.snippetProps,
				props: mergedProps()
			});
			$$renderer.push(`<!---->`);
		} else {
			$$renderer.push(`<!--[-1--><div${attributes({ ...mergedProps() })}>`);
			children?.($$renderer);
			$$renderer.push(`<!----></div>`);
		}
		$$renderer.push(`<!--]-->`);
		bind_props($$props, { ref });
	});
}
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/bits/collapsible/components/collapsible-trigger.svelte
function Collapsible_trigger$1($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		const uid = props_id($$renderer);
		let { children, child, ref = null, id = createId(uid), disabled = false, $$slots, $$events, ...restProps } = $$props;
		const triggerState = CollapsibleTriggerState.create({
			id: boxWith(() => id),
			ref: boxWith(() => ref, (v) => ref = v),
			disabled: boxWith(() => disabled)
		});
		const mergedProps = derived(() => mergeProps(restProps, triggerState.props));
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
		bind_props($$props, { ref });
	});
}
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/bits/menu/utils.js
var SELECTION_KEYS = [ENTER, " "];
var FIRST_KEYS = [
	ARROW_DOWN,
	PAGE_UP,
	HOME
];
var LAST_KEYS = [
	ARROW_UP,
	PAGE_DOWN,
	"End"
];
var FIRST_LAST_KEYS = [...FIRST_KEYS, ...LAST_KEYS];
[...SELECTION_KEYS], [...SELECTION_KEYS];
function isMouseEvent(event) {
	return event.pointerType === "mouse";
}
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/internal/focus.js
/**
* A utility function that focuses an element.
*/
function focus(element, { select = false } = {}) {
	if (!element || !element.focus) return;
	const doc = getDocument(element);
	if (doc.activeElement === element) return;
	const previouslyFocusedElement = doc.activeElement;
	element.focus({ preventScroll: true });
	if (element !== previouslyFocusedElement && isSelectableInput(element) && select) element.select();
}
/**
* Attempts to focus the first element in a list of candidates.
* Stops when focus is successful.
*/
function focusFirst(candidates, { select = false } = {}, getActiveElement) {
	const previouslyFocusedElement = getActiveElement();
	for (const candidate of candidates) {
		focus(candidate, { select });
		if (getActiveElement() !== previouslyFocusedElement) return true;
	}
}
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/bits/utilities/is-using-keyboard/is-using-keyboard.svelte.js
var isUsingKeyboard = false;
var IsUsingKeyboard = class {
	static _refs = 0;
	static _cleanup;
	constructor() {
		/**
		* `pointermove` fires constantly, so we only keep it attached while we're
		* actually in keyboard mode and have something to switch off. Once it has
		* flipped `isUsingKeyboard` back to `false`, the listener is removed again
		* and mouse movement costs nothing until the next keypress.
		*/
	}
	get current() {
		return isUsingKeyboard;
	}
	set current(value) {
		isUsingKeyboard = value;
	}
};
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/internal/tabbable.js
function getTabbableOptions() {
	return {
		getShadowRoot: true,
		displayCheck: typeof ResizeObserver === "function" && ResizeObserver.toString().includes("[native code]") ? "full" : "none"
	};
}
/**
* Gets all tabbable elements in the body and finds the next/previous tabbable element
* from the `currentNode` based on the `direction` provided.
* @param currentNode - the node we want to get the next/previous tabbable from
*/
function getTabbableFrom(currentNode, direction) {
	if (!isTabbable(currentNode, getTabbableOptions())) return getTabbableFromFocusable(currentNode, direction);
	const doc = getDocument(currentNode);
	const allTabbable = tabbable(doc.body, getTabbableOptions());
	if (direction === "prev") allTabbable.reverse();
	const activeIndex = allTabbable.indexOf(currentNode);
	if (activeIndex === -1) return doc.body;
	return allTabbable.slice(activeIndex + 1)[0];
}
function getTabbableFromFocusable(currentNode, direction) {
	const doc = getDocument(currentNode);
	if (!isFocusable(currentNode, getTabbableOptions())) return doc.body;
	const allFocusable = focusable(doc.body, getTabbableOptions());
	if (direction === "prev") allFocusable.reverse();
	const activeIndex = allFocusable.indexOf(currentNode);
	if (activeIndex === -1) return doc.body;
	return allFocusable.slice(activeIndex + 1).find((node) => isTabbable(node, getTabbableOptions())) ?? doc.body;
}
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/bits/menu/menu.svelte.js
var MenuRootContext = new Context("Menu.Root");
var MenuMenuContext = new Context("Menu.Root | Menu.Sub");
var MenuContentContext = new Context("Menu.Content");
new Context("Menu.Group | Menu.RadioGroup");
new Context("Menu.RadioGroup");
new Context("Menu.CheckboxGroup");
var MenuOpenEvent = new CustomEventDispatcher("bitsmenuopen", {
	bubbles: false,
	cancelable: true
});
var menuAttrs = createBitsAttrs({
	component: "menu",
	parts: [
		"trigger",
		"content",
		"sub-trigger",
		"item",
		"group",
		"group-heading",
		"checkbox-group",
		"checkbox-item",
		"radio-group",
		"radio-item",
		"separator",
		"sub-content",
		"arrow"
	]
});
var SUBMENU_INTENT_TIMEOUT_MS = 100;
var SUBMENU_INTENT_MIN_PROGRESS_PX = 1;
var MenuSubmenuIntent = class {
	#opts;
	#cleanupDocMove = null;
	#fallbackTimer = null;
	#active = false;
	#target = null;
	#apex = null;
	#pointerPoint = null;
	#launchPoint = null;
	#closestGap = null;
	constructor(opts) {
		this.#opts = opts;
		watch([
			opts.triggerNode,
			opts.contentNode,
			opts.enabled
		], ([triggerNode, contentNode, enabled]) => {
			this.#reset();
			if (!triggerNode || !contentNode || !enabled) return;
			const onTriggerMove = (e) => {
				if (!isMouseEvent(e)) return;
				this.#launchPoint = {
					x: e.clientX,
					y: e.clientY
				};
				if (!this.#active) this.#preview(e, "content");
			};
			const onTriggerLeave = (e) => {
				if (!isMouseEvent(e)) return;
				this.#engage(e, "content");
			};
			const onContentMove = (e) => {
				if (!isMouseEvent(e)) return;
				if (!this.#active) this.#preview(e, "trigger");
			};
			const onContentLeave = (e) => {
				if (!isMouseEvent(e)) return;
				if (isElement(e.relatedTarget)) {
					const selector = this.#opts.subContentSelector();
					const matchedSubContent = e.relatedTarget.closest(selector);
					if (matchedSubContent && matchedSubContent !== contentNode && matchedSubContent.id) {
						if (!!contentNode.querySelector(`[aria-controls="${matchedSubContent.id}"]`)) return;
					}
				}
				this.#engage(e, "trigger");
			};
			const onTriggerEnter = (e) => {
				if (!isMouseEvent(e)) return;
				this.#disengage();
			};
			const onContentEnter = (e) => {
				if (!isMouseEvent(e)) return;
				this.#disengage();
			};
			triggerNode.addEventListener("pointermove", onTriggerMove);
			triggerNode.addEventListener("pointerleave", onTriggerLeave);
			triggerNode.addEventListener("pointerenter", onTriggerEnter);
			contentNode.addEventListener("pointermove", onContentMove);
			contentNode.addEventListener("pointerleave", onContentLeave);
			contentNode.addEventListener("pointerenter", onContentEnter);
			return () => {
				triggerNode.removeEventListener("pointermove", onTriggerMove);
				triggerNode.removeEventListener("pointerleave", onTriggerLeave);
				triggerNode.removeEventListener("pointerenter", onTriggerEnter);
				contentNode.removeEventListener("pointermove", onContentMove);
				contentNode.removeEventListener("pointerleave", onContentLeave);
				contentNode.removeEventListener("pointerenter", onContentEnter);
				this.#reset();
			};
		});
	}
	#parentTargetRect() {
		const parent = this.#opts.parentContentNode();
		if (parent) return parent.getBoundingClientRect();
		return this.#opts.triggerNode()?.getBoundingClientRect() ?? null;
	}
	#computePolygons(pointerPt, target) {
		const triggerNode = this.#opts.triggerNode();
		const contentNode = this.#opts.contentNode();
		if (!triggerNode || !contentNode) return null;
		const triggerRect = triggerNode.getBoundingClientRect();
		const contentRect = contentNode.getBoundingClientRect();
		const side = getSide(triggerRect, contentRect);
		let apex;
		let targetRect;
		let sourceRect;
		if (target === "content") {
			apex = this.#active ? this.#apex ?? pointerPt : pointerPt;
			targetRect = contentRect;
		} else {
			apex = this.#launchPoint ?? pointerPt;
			targetRect = this.#parentTargetRect() ?? triggerRect;
			sourceRect = contentRect;
		}
		this.#apex = apex;
		return {
			corridor: getCorridorPolygon(triggerRect, contentRect, side),
			intent: getIntentPolygon(apex, targetRect, side, target, sourceRect),
			targetRect,
			side
		};
	}
	#isInSafeZone(pt, corridor, intent) {
		return isPointInPolygon(pt, corridor) || isPointInPolygon(pt, intent);
	}
	#hasMovedCloser(pt, targetRect) {
		const gap = getDistanceToRect(pt, targetRect);
		if (this.#closestGap !== null && gap > this.#closestGap - SUBMENU_INTENT_MIN_PROGRESS_PX) return false;
		this.#closestGap = gap;
		return true;
	}
	#preview(e, target) {
		const pt = {
			x: e.clientX,
			y: e.clientY
		};
		if (!this.#computePolygons(pt, target)) return;
		this.#target = target;
		this.#pointerPoint = pt;
	}
	#engage(e, target) {
		if (!this.#opts.enabled()) return;
		const triggerNode = this.#opts.triggerNode();
		const contentNode = this.#opts.contentNode();
		if (!triggerNode || !contentNode) return;
		const related = e.relatedTarget;
		if (isElement(related)) {
			if (target === "content" && contentNode.contains(related)) return;
			if (target === "trigger" && triggerNode.contains(related)) return;
		}
		const pt = {
			x: e.clientX,
			y: e.clientY
		};
		const geo = this.#computePolygons(pt, target);
		if (!geo) return;
		if (!isInsideRect(pt, geo.targetRect) && !this.#isInSafeZone(pt, geo.corridor, geo.intent)) {
			this.#clearVisuals();
			return;
		}
		this.#active = true;
		this.#target = target;
		this.#pointerPoint = pt;
		this.#closestGap = getDistanceToRect(pt, geo.targetRect);
		this.#opts.setIsPointerInTransit(true);
		this.#attachDocMove();
		this.#startFallback();
	}
	#disengageTimer = null;
	#disengage() {
		if (!this.#active) return;
		const wasReturning = this.#target === "trigger";
		this.#detachDocMove();
		this.#clearFallback();
		this.#active = false;
		this.#clearVisuals();
		if (wasReturning) {
			this.#clearDisengageTimer();
			this.#disengageTimer = setTimeout(() => {
				this.#disengageTimer = null;
				this.#opts.setIsPointerInTransit(false);
			}, 100);
		} else this.#opts.setIsPointerInTransit(false);
	}
	#clearDisengageTimer() {
		if (this.#disengageTimer === null) return;
		clearTimeout(this.#disengageTimer);
		this.#disengageTimer = null;
	}
	#intentExit() {
		const pointerPoint = this.#pointerPoint;
		this.#detachDocMove();
		this.#clearFallback();
		this.#clearDisengageTimer();
		this.#active = false;
		this.#opts.setIsPointerInTransit(false);
		this.#clearVisuals();
		this.#opts.onIntentExit(pointerPoint);
	}
	#reset() {
		this.#detachDocMove();
		this.#clearFallback();
		this.#clearDisengageTimer();
		if (this.#active) this.#opts.setIsPointerInTransit(false);
		this.#active = false;
		this.#target = null;
		this.#apex = null;
		this.#pointerPoint = null;
		this.#launchPoint = null;
		this.#closestGap = null;
	}
	#isPointerInDescendantSubContent(pt) {
		const contentNode = this.#opts.contentNode();
		if (!contentNode) return false;
		const el = contentNode.ownerDocument.elementFromPoint(pt.x, pt.y);
		if (!el) return false;
		const selector = this.#opts.subContentSelector();
		const subContent = el.closest(selector);
		if (!subContent || subContent === contentNode) return false;
		if (subContent.id) return !!contentNode.querySelector(`[aria-controls="${subContent.id}"]`);
		return false;
	}
	#onDocMove = (e) => {
		if (!this.#active || !this.#target) return;
		if (!isMouseEvent(e)) return;
		const triggerNode = this.#opts.triggerNode();
		const contentNode = this.#opts.contentNode();
		if (!triggerNode || !contentNode) {
			this.#intentExit();
			return;
		}
		const pt = {
			x: e.clientX,
			y: e.clientY
		};
		this.#pointerPoint = pt;
		const triggerRect = triggerNode.getBoundingClientRect();
		const contentRect = contentNode.getBoundingClientRect();
		if (this.#target === "content" && isInsideRect(pt, contentRect)) {
			this.#disengage();
			return;
		}
		if (this.#target === "trigger" && isInsideInsetRect(pt, triggerRect, 4)) {
			this.#disengage();
			return;
		}
		if (this.#isPointerInDescendantSubContent(pt)) {
			this.#startFallback();
			return;
		}
		const geo = this.#computePolygons(pt, this.#target);
		if (!geo) {
			this.#intentExit();
			return;
		}
		if (this.#isInSafeZone(pt, geo.corridor, geo.intent)) {
			if (this.#hasMovedCloser(pt, geo.targetRect)) this.#startFallback();
			return;
		}
		this.#intentExit();
	};
	#attachDocMove() {
		if (this.#cleanupDocMove) return;
		const doc = getDocument(this.#opts.triggerNode() ?? this.#opts.contentNode());
		if (!doc) return;
		doc.addEventListener("pointermove", this.#onDocMove, true);
		this.#cleanupDocMove = () => {
			doc.removeEventListener("pointermove", this.#onDocMove, true);
			this.#cleanupDocMove = null;
		};
	}
	#detachDocMove() {
		this.#cleanupDocMove?.();
	}
	#startFallback() {
		this.#clearFallback();
		this.#fallbackTimer = setTimeout(() => {
			this.#fallbackTimer = null;
			if (this.#active) this.#intentExit();
		}, SUBMENU_INTENT_TIMEOUT_MS);
	}
	#clearFallback() {
		if (this.#fallbackTimer === null) return;
		clearTimeout(this.#fallbackTimer);
		this.#fallbackTimer = null;
	}
	#clearVisuals() {
		this.#target = null;
		this.#apex = null;
		this.#pointerPoint = null;
		this.#closestGap = null;
	}
};
function isPointInPolygon(point, polygon) {
	const { x, y } = point;
	let inside = false;
	for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
		const xi = polygon[i].x;
		const yi = polygon[i].y;
		const xj = polygon[j].x;
		const yj = polygon[j].y;
		if (yi > y !== yj > y && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
	}
	return inside;
}
function isInsideRect(point, rect) {
	return point.x >= rect.left && point.x <= rect.right && point.y >= rect.top && point.y <= rect.bottom;
}
function isInsideInsetRect(point, rect, inset) {
	return point.x >= rect.left + inset && point.x <= rect.right - inset && point.y >= rect.top + inset && point.y <= rect.bottom - inset;
}
function getDistanceToRect(point, rect) {
	const dx = Math.max(rect.left - point.x, 0, point.x - rect.right);
	const dy = Math.max(rect.top - point.y, 0, point.y - rect.bottom);
	return Math.hypot(dx, dy);
}
function getSide(triggerRect, contentRect) {
	const triggerCenterX = triggerRect.left + triggerRect.width / 2;
	const triggerCenterY = triggerRect.top + triggerRect.height / 2;
	const contentCenterX = contentRect.left + contentRect.width / 2;
	const contentCenterY = contentRect.top + contentRect.height / 2;
	const deltaX = contentCenterX - triggerCenterX;
	const deltaY = contentCenterY - triggerCenterY;
	if (Math.abs(deltaX) > Math.abs(deltaY)) return deltaX > 0 ? "right" : "left";
	return deltaY > 0 ? "bottom" : "top";
}
function getCorridorPolygon(triggerRect, contentRect, side) {
	const buffer = 2;
	switch (side) {
		case "top": return [
			{
				x: Math.min(triggerRect.left, contentRect.left) - buffer,
				y: triggerRect.top
			},
			{
				x: Math.min(triggerRect.left, contentRect.left) - buffer,
				y: contentRect.bottom
			},
			{
				x: Math.max(triggerRect.right, contentRect.right) + buffer,
				y: contentRect.bottom
			},
			{
				x: Math.max(triggerRect.right, contentRect.right) + buffer,
				y: triggerRect.top
			}
		];
		case "bottom": return [
			{
				x: Math.min(triggerRect.left, contentRect.left) - buffer,
				y: triggerRect.bottom
			},
			{
				x: Math.min(triggerRect.left, contentRect.left) - buffer,
				y: contentRect.top
			},
			{
				x: Math.max(triggerRect.right, contentRect.right) + buffer,
				y: contentRect.top
			},
			{
				x: Math.max(triggerRect.right, contentRect.right) + buffer,
				y: triggerRect.bottom
			}
		];
		case "left": return [
			{
				x: triggerRect.left,
				y: Math.min(triggerRect.top, contentRect.top) - buffer
			},
			{
				x: contentRect.right,
				y: Math.min(triggerRect.top, contentRect.top) - buffer
			},
			{
				x: contentRect.right,
				y: Math.max(triggerRect.bottom, contentRect.bottom) + buffer
			},
			{
				x: triggerRect.left,
				y: Math.max(triggerRect.bottom, contentRect.bottom) + buffer
			}
		];
		case "right": return [
			{
				x: triggerRect.right,
				y: Math.min(triggerRect.top, contentRect.top) - buffer
			},
			{
				x: contentRect.left,
				y: Math.min(triggerRect.top, contentRect.top) - buffer
			},
			{
				x: contentRect.left,
				y: Math.max(triggerRect.bottom, contentRect.bottom) + buffer
			},
			{
				x: triggerRect.right,
				y: Math.max(triggerRect.bottom, contentRect.bottom) + buffer
			}
		];
	}
}
function getIntentPolygon(exitPoint, targetRect, side, target, sourceRect) {
	const edgeBuffer = 8;
	const effectiveSide = target === "trigger" ? flipSide(side) : side;
	const top = sourceRect ? Math.min(targetRect.top, sourceRect.top) - edgeBuffer : targetRect.top - edgeBuffer;
	const bottom = sourceRect ? Math.max(targetRect.bottom, sourceRect.bottom) + edgeBuffer : targetRect.bottom + edgeBuffer;
	const left = sourceRect ? Math.min(targetRect.left, sourceRect.left) - edgeBuffer : targetRect.left - edgeBuffer;
	const right = sourceRect ? Math.max(targetRect.right, sourceRect.right) + edgeBuffer : targetRect.right + edgeBuffer;
	switch (effectiveSide) {
		case "right": return [
			exitPoint,
			{
				x: targetRect.left,
				y: top
			},
			{
				x: targetRect.left,
				y: bottom
			}
		];
		case "left": return [
			exitPoint,
			{
				x: targetRect.right,
				y: top
			},
			{
				x: targetRect.right,
				y: bottom
			}
		];
		case "bottom": return [
			exitPoint,
			{
				x: left,
				y: targetRect.top
			},
			{
				x: right,
				y: targetRect.top
			}
		];
		case "top": return [
			exitPoint,
			{
				x: left,
				y: targetRect.bottom
			},
			{
				x: right,
				y: targetRect.bottom
			}
		];
	}
}
function flipSide(side) {
	switch (side) {
		case "top": return "bottom";
		case "bottom": return "top";
		case "left": return "right";
		case "right": return "left";
	}
}
var MenuRootState = class MenuRootState {
	static create(opts) {
		const root = new MenuRootState(opts);
		return MenuRootContext.set(root);
	}
	opts;
	isUsingKeyboard = new IsUsingKeyboard();
	ignoreCloseAutoFocus = false;
	isPointerInTransit = false;
	constructor(opts) {
		this.opts = opts;
	}
	getBitsAttr = (part) => {
		return menuAttrs.getAttr(part, this.opts.variant.current);
	};
};
var MenuMenuState = class MenuMenuState {
	static create(opts, root) {
		return MenuMenuContext.set(new MenuMenuState(opts, root, null));
	}
	opts;
	root;
	parentMenu;
	contentId = boxWith(() => "");
	contentNode = null;
	contentPresence;
	triggerNode = null;
	constructor(opts, root, parentMenu) {
		this.opts = opts;
		this.root = root;
		this.parentMenu = parentMenu;
		this.contentPresence = new PresenceManager({
			ref: boxWith(() => this.contentNode),
			open: this.opts.open,
			onComplete: () => {
				this.opts.onOpenChangeComplete.current(this.opts.open.current);
			},
			shouldSkipExitAnimation: () => {
				if (this.root.opts.variant.current !== "menubar" || this.parentMenu !== null) return false;
				return this.root.opts.shouldSkipExitAnimation?.() ?? false;
			}
		});
		if (parentMenu) watch(() => parentMenu.opts.open.current, () => {
			if (parentMenu.opts.open.current) return;
			this.opts.open.current = false;
		});
	}
	toggleOpen() {
		this.opts.open.current = !this.opts.open.current;
	}
	onOpen() {
		this.opts.open.current = true;
	}
	onClose() {
		this.opts.open.current = false;
	}
};
var MenuContentState = class MenuContentState {
	static create(opts) {
		return MenuContentContext.set(new MenuContentState(opts, MenuMenuContext.get()));
	}
	opts;
	parentMenu;
	rovingFocusGroup;
	domContext;
	attachment;
	search = "";
	#timer = 0;
	#handleTypeaheadSearch;
	mounted = false;
	/**
	* The item a press started on, and where. The content can scroll under a still
	* pointer before the release, which then lands on a neighbouring item.
	*/
	pressedItem = null;
	#isSub;
	constructor(opts, parentMenu) {
		this.opts = opts;
		this.parentMenu = parentMenu;
		this.domContext = new DOMContext(opts.ref);
		this.attachment = attachRef(this.opts.ref, (v) => {
			if (this.parentMenu.contentNode !== v) this.parentMenu.contentNode = v;
		});
		parentMenu.contentId = opts.id;
		this.#isSub = opts.isSub ?? false;
		this.onkeydown = this.onkeydown.bind(this);
		this.onblur = this.onblur.bind(this);
		this.onfocus = this.onfocus.bind(this);
		this.handleInteractOutside = this.handleInteractOutside.bind(this);
		new MenuSubmenuIntent({
			contentNode: () => this.parentMenu.contentNode,
			triggerNode: () => this.parentMenu.triggerNode,
			parentContentNode: () => this.parentMenu.parentMenu?.contentNode ?? null,
			subContentSelector: () => `[${this.parentMenu.root.getBitsAttr("sub-content")}]`,
			enabled: () => this.parentMenu.opts.open.current && Boolean(this.parentMenu.triggerNode?.hasAttribute(this.parentMenu.root.getBitsAttr("sub-trigger"))),
			onIntentExit: (pointerPoint) => {
				this.parentMenu.opts.open.current = false;
				this.#dispatchPointerMoveToHoveredSubTrigger(pointerPoint);
			},
			setIsPointerInTransit: (value) => {
				this.parentMenu.root.isPointerInTransit = value;
			}
		});
		this.#handleTypeaheadSearch = new DOMTypeahead({
			getActiveElement: () => this.domContext.getActiveElement(),
			getWindow: () => this.domContext.getWindow()
		}).handleTypeaheadSearch;
		this.rovingFocusGroup = new RovingFocusGroup({
			rootNode: boxWith(() => this.parentMenu.contentNode),
			candidateAttr: this.parentMenu.root.getBitsAttr("item"),
			loop: this.opts.loop,
			orientation: boxWith(() => "vertical")
		});
		watch(() => this.parentMenu.contentNode, (contentNode) => {
			if (!contentNode) return;
			const handler = () => {
				afterTick(() => {
					if (!this.parentMenu.root.isUsingKeyboard.current) return;
					this.rovingFocusGroup.focusFirstCandidate();
				});
			};
			return MenuOpenEvent.listen(contentNode, handler);
		});
	}
	#getCandidateNodes() {
		const node = this.parentMenu.contentNode;
		if (!node) return [];
		return Array.from(node.querySelectorAll(`[${this.parentMenu.root.getBitsAttr("item")}]:not([data-disabled])`));
	}
	#isPointerMovingToSubmenu() {
		return this.parentMenu.root.isPointerInTransit;
	}
	#dispatchPointerMoveToHoveredSubTrigger(pointerPoint) {
		if (!pointerPoint) return;
		const parentContentNode = this.parentMenu.parentMenu?.contentNode;
		if (!parentContentNode) return;
		const hoveredNode = this.domContext.getDocument().elementFromPoint(pointerPoint.x, pointerPoint.y);
		if (!isElement(hoveredNode)) return;
		const hoveredSubTrigger = hoveredNode.closest(`[${this.parentMenu.root.getBitsAttr("sub-trigger")}]`);
		if (!hoveredSubTrigger || !parentContentNode.contains(hoveredSubTrigger)) return;
		if (hoveredSubTrigger === this.parentMenu.triggerNode) return;
		hoveredSubTrigger.dispatchEvent(new PointerEvent("pointermove", {
			bubbles: true,
			cancelable: true,
			pointerType: "mouse",
			clientX: pointerPoint.x,
			clientY: pointerPoint.y
		}));
	}
	onCloseAutoFocus = (e) => {
		this.opts.onCloseAutoFocus.current?.(e);
		if (e.defaultPrevented || this.#isSub) return;
		if (this.parentMenu.root.ignoreCloseAutoFocus) {
			e.preventDefault();
			return;
		}
		if (this.parentMenu.triggerNode && isTabbable(this.parentMenu.triggerNode)) {
			e.preventDefault();
			this.parentMenu.triggerNode.focus();
		}
	};
	handleTabKeyDown(e) {
		/**
		* We locate the root `menu`'s trigger by going up the tree until
		* we find a menu that has no parent. This will allow us to focus the next
		* tabbable element before/after the root trigger.
		*/
		let rootMenu = this.parentMenu;
		while (rootMenu.parentMenu !== null) rootMenu = rootMenu.parentMenu;
		if (!rootMenu.triggerNode) return;
		e.preventDefault();
		const nodeToFocus = getTabbableFrom(rootMenu.triggerNode, e.shiftKey ? "prev" : "next");
		if (nodeToFocus) {
			/**
			* We set a flag to ignore the `onCloseAutoFocus` event handler
			* as well as the fallbacks inside the focus scope to prevent
			* race conditions causing focus to fall back to the body even
			* though we're trying to focus the next tabbable element.
			*/
			this.parentMenu.root.ignoreCloseAutoFocus = true;
			rootMenu.onClose();
			afterTick(() => {
				nodeToFocus.focus();
				afterTick(() => {
					this.parentMenu.root.ignoreCloseAutoFocus = false;
				});
			});
		} else this.domContext.getDocument().body.focus();
	}
	onkeydown(e) {
		if (e.defaultPrevented) return;
		if (e.key === "Tab") {
			this.handleTabKeyDown(e);
			return;
		}
		const target = e.target;
		const currentTarget = e.currentTarget;
		if (!isHTMLElement(target) || !isHTMLElement(currentTarget)) return;
		const isKeydownInside = target.closest(`[${this.parentMenu.root.getBitsAttr("content")}]`)?.id === this.parentMenu.contentId.current;
		const isModifierKey = e.ctrlKey || e.altKey || e.metaKey;
		const isCharacterKey = e.key.length === 1;
		if (this.rovingFocusGroup.handleKeydown(target, e)) return;
		if (e.code === "Space") return;
		const candidateNodes = this.#getCandidateNodes();
		if (isKeydownInside) {
			if (!isModifierKey && isCharacterKey) this.#handleTypeaheadSearch(e.key, candidateNodes);
		}
		if (e.target?.id !== this.parentMenu.contentId.current) return;
		if (!FIRST_LAST_KEYS.includes(e.key)) return;
		e.preventDefault();
		if (LAST_KEYS.includes(e.key)) candidateNodes.reverse();
		focusFirst(candidateNodes, { select: false }, () => this.domContext.getActiveElement());
	}
	onblur(e) {
		if (!isElement(e.currentTarget)) return;
		if (!isElement(e.target)) return;
		if (!e.currentTarget.contains?.(e.target)) {
			this.domContext.getWindow().clearTimeout(this.#timer);
			this.search = "";
		}
	}
	onfocus(_) {
		if (!this.parentMenu.root.isUsingKeyboard.current) return;
		afterTick(() => this.rovingFocusGroup.focusFirstCandidate());
	}
	onItemEnter() {
		return this.#isPointerMovingToSubmenu();
	}
	onItemLeave(e) {
		if (e.currentTarget.hasAttribute(this.parentMenu.root.getBitsAttr("sub-trigger"))) return;
		if (this.#isPointerMovingToSubmenu() || this.parentMenu.root.isUsingKeyboard.current) return;
		if (!this.parentMenu.opts.open.current) return;
		this.parentMenu.contentNode?.focus({ preventScroll: true });
		this.rovingFocusGroup.setCurrentTabStopId("");
	}
	onTriggerLeave() {
		if (this.#isPointerMovingToSubmenu()) return true;
		return false;
	}
	handleInteractOutside(e) {
		if (!isElementOrSVGElement(e.target)) return;
		if (isEventTargetWithin(e, this.parentMenu.triggerNode)) {
			e.preventDefault();
			return;
		}
		/**
		* when the menu closes due to an outside pointer interaction (for example,
		* clicking another dropdown trigger), avoid focusing this menu's trigger
		* to prevent stealing focus from the new interaction target.
		*/
		this.parentMenu.root.ignoreCloseAutoFocus = true;
		afterTick(() => {
			this.parentMenu.root.ignoreCloseAutoFocus = false;
		});
	}
	clearPressedItem = () => {
		this.pressedItem = null;
	};
	get shouldRender() {
		return this.parentMenu.contentPresence.shouldRender;
	}
	#snippetProps = derived(() => ({ open: this.parentMenu.opts.open.current }));
	get snippetProps() {
		return this.#snippetProps();
	}
	set snippetProps($$value) {
		return this.#snippetProps($$value);
	}
	#props = derived(() => ({
		id: this.opts.id.current,
		role: "menu",
		"aria-orientation": "vertical",
		[this.parentMenu.root.getBitsAttr("content")]: "",
		"data-state": getDataOpenClosed(this.parentMenu.opts.open.current),
		...getDataTransitionAttrs(this.parentMenu.contentPresence.transitionStatus),
		onkeydown: this.onkeydown,
		onblur: this.onblur,
		onfocus: this.onfocus,
		onpointerdowncapture: this.clearPressedItem,
		dir: this.parentMenu.root.opts.dir.current,
		style: {
			pointerEvents: "auto",
			contain: "layout style"
		},
		...this.attachment
	}));
	get props() {
		return this.#props();
	}
	set props($$value) {
		return this.#props($$value);
	}
	popperProps = { onCloseAutoFocus: (e) => this.onCloseAutoFocus(e) };
};
var MenuItemSharedState = class {
	opts;
	content;
	attachment;
	#isFocused = false;
	constructor(opts, content) {
		this.opts = opts;
		this.content = content;
		this.attachment = attachRef(this.opts.ref);
		this.onpointermove = this.onpointermove.bind(this);
		this.onpointerleave = this.onpointerleave.bind(this);
		this.onfocus = this.onfocus.bind(this);
		this.onblur = this.onblur.bind(this);
	}
	onpointermove(e) {
		if (e.defaultPrevented) return;
		if (!isMouseEvent(e)) return;
		if (this.opts.disabled.current) this.content.onItemLeave(e);
		else {
			if (this.content.onItemEnter()) return;
			const item = e.currentTarget;
			if (!isHTMLElement(item)) return;
			item.focus({ preventScroll: true });
		}
	}
	onpointerleave(e) {
		if (e.defaultPrevented) return;
		if (!isMouseEvent(e)) return;
		this.content.onItemLeave(e);
	}
	onfocus(e) {
		afterTick(() => {
			if (e.defaultPrevented || this.opts.disabled.current) return;
			this.#isFocused = true;
		});
	}
	onblur(e) {
		afterTick(() => {
			if (e.defaultPrevented) return;
			this.#isFocused = false;
		});
	}
	#props = derived(() => ({
		id: this.opts.id.current,
		tabindex: -1,
		role: "menuitem",
		"aria-disabled": boolToStr(this.opts.disabled.current),
		"data-disabled": boolToEmptyStrOrUndef(this.opts.disabled.current),
		"data-highlighted": this.#isFocused ? "" : void 0,
		[this.content.parentMenu.root.getBitsAttr("item")]: "",
		onpointermove: this.onpointermove,
		onpointerleave: this.onpointerleave,
		onfocus: this.onfocus,
		onblur: this.onblur,
		...this.attachment
	}));
	get props() {
		return this.#props();
	}
	set props($$value) {
		return this.#props($$value);
	}
};
var MenuItemState = class MenuItemState {
	static create(opts) {
		const item = new MenuItemSharedState(opts, MenuContentContext.get());
		return new MenuItemState(opts, item);
	}
	opts;
	item;
	root;
	constructor(opts, item) {
		this.opts = opts;
		this.item = item;
		this.root = item.content.parentMenu.root;
		this.onkeydown = this.onkeydown.bind(this);
		this.onclick = this.onclick.bind(this);
		this.onpointerdown = this.onpointerdown.bind(this);
		this.onpointerup = this.onpointerup.bind(this);
	}
	#handleSelect() {
		if (this.item.opts.disabled.current) return;
		const selectEvent = new CustomEvent("menuitemselect", {
			bubbles: true,
			cancelable: true
		});
		this.opts.onSelect.current(selectEvent);
		if (selectEvent.defaultPrevented) {
			this.item.content.parentMenu.root.isUsingKeyboard.current = false;
			return;
		}
		if (this.opts.closeOnSelect.current) this.item.content.parentMenu.root.opts.onClose();
	}
	onkeydown(e) {
		const isTypingAhead = this.item.content.search !== "";
		if (this.item.opts.disabled.current || isTypingAhead && e.key === " ") return;
		if (SELECTION_KEYS.includes(e.key)) {
			if (!isHTMLElement(e.currentTarget)) return;
			e.currentTarget.click();
			/**
			* We prevent default browser behavior for selection keys as they should trigger
			* a selection only:
			* - prevents space from scrolling the page.
			* - if keydown causes focus to move, prevents keydown from firing on the new target.
			*/
			e.preventDefault();
		}
	}
	onclick(_) {
		if (this.item.opts.disabled.current) return;
		this.#handleSelect();
	}
	onpointerup(e) {
		const content = this.item.content;
		const press = content.pressedItem;
		content.pressedItem = null;
		if (e.defaultPrevented) return;
		if (press?.item === this) return;
		const target = press && Math.hypot(e.clientX - press.x, e.clientY - press.y) < 4 ? press.item.item.opts.ref.current : e.currentTarget;
		if (!isHTMLElement(target)) return;
		target.click();
	}
	onpointerdown(e) {
		this.item.content.pressedItem = {
			item: this,
			x: e.clientX,
			y: e.clientY
		};
	}
	#props = derived(() => mergeProps(this.item.props, {
		onclick: this.onclick,
		onpointerdown: this.onpointerdown,
		onpointerup: this.onpointerup,
		onkeydown: this.onkeydown
	}));
	get props() {
		return this.#props();
	}
	set props($$value) {
		return this.#props($$value);
	}
};
var DropdownMenuTriggerState = class DropdownMenuTriggerState {
	static create(opts) {
		return new DropdownMenuTriggerState(opts, MenuMenuContext.get());
	}
	opts;
	parentMenu;
	attachment;
	constructor(opts, parentMenu) {
		this.opts = opts;
		this.parentMenu = parentMenu;
		this.attachment = attachRef(this.opts.ref, (v) => this.parentMenu.triggerNode = v);
	}
	onclick = (e) => {
		/**
		* MacOS VoiceOver sends a click in Safari/Firefox bypassing the keydown event
		* when V0+Space is pressed. Since we already handle the keydown event and the
		* pointerdown events separately, we ignore it if the detail is not 0.
		*/
		if (this.opts.disabled.current || e.detail !== 0) return;
		this.parentMenu.toggleOpen();
		e.preventDefault();
	};
	onpointerdown = (e) => {
		if (this.opts.disabled.current || isDisabledElement(this.opts.ref.current)) return;
		if (e.pointerType === "touch") return e.preventDefault();
		if (e.button === 0 && e.ctrlKey === false) {
			this.parentMenu.toggleOpen();
			if (!this.parentMenu.opts.open.current) e.preventDefault();
		}
	};
	onpointerup = (e) => {
		if (this.opts.disabled.current || isDisabledElement(this.opts.ref.current)) return;
		if (e.pointerType === "touch") {
			e.preventDefault();
			this.parentMenu.toggleOpen();
		}
	};
	onkeydown = (e) => {
		if (this.opts.disabled.current) return;
		if (e.key === " " || e.key === "Enter") {
			this.parentMenu.toggleOpen();
			e.preventDefault();
			return;
		}
		if (e.key === "ArrowDown") {
			this.parentMenu.onOpen();
			e.preventDefault();
		}
	};
	#ariaControls = derived(() => {
		if (this.parentMenu.opts.open.current && this.parentMenu.contentId.current) return this.parentMenu.contentId.current;
	});
	#props = derived(() => ({
		id: this.opts.id.current,
		disabled: this.opts.disabled.current,
		"aria-haspopup": "menu",
		"aria-expanded": boolToStr(this.parentMenu.opts.open.current),
		"aria-controls": this.#ariaControls(),
		"data-disabled": boolToEmptyStrOrUndef(this.opts.disabled.current),
		"data-state": getDataOpenClosed(this.parentMenu.opts.open.current),
		[this.parentMenu.root.getBitsAttr("trigger")]: "",
		onclick: this.onclick,
		onpointerdown: this.onpointerdown,
		onpointerup: this.onpointerup,
		onkeydown: this.onkeydown,
		...this.attachment
	}));
	get props() {
		return this.#props();
	}
	set props($$value) {
		return this.#props($$value);
	}
};
var ContextMenuTriggerState = class ContextMenuTriggerState {
	static create(opts) {
		return new ContextMenuTriggerState(opts, MenuMenuContext.get());
	}
	opts;
	parentMenu;
	attachment;
	#point = {
		x: 0,
		y: 0
	};
	virtualElement = simpleBox({ getBoundingClientRect: () => DOMRect.fromRect({
		width: 0,
		height: 0,
		...this.#point
	}) });
	#longPressTimer = null;
	constructor(opts, parentMenu) {
		this.opts = opts;
		this.parentMenu = parentMenu;
		this.attachment = attachRef(this.opts.ref, (v) => this.parentMenu.triggerNode = v);
		this.oncontextmenu = this.oncontextmenu.bind(this);
		this.onpointerdown = this.onpointerdown.bind(this);
		this.onpointermove = this.onpointermove.bind(this);
		this.onpointercancel = this.onpointercancel.bind(this);
		this.onpointerup = this.onpointerup.bind(this);
		watch(() => this.#point, (point) => {
			this.virtualElement.current = { getBoundingClientRect: () => DOMRect.fromRect({
				width: 0,
				height: 0,
				...point
			}) };
		});
		watch(() => this.opts.disabled.current, (isDisabled) => {
			if (isDisabled) this.#clearLongPressTimer();
		});
	}
	#clearLongPressTimer() {
		if (this.#longPressTimer === null) return;
		getWindow(this.opts.ref.current).clearTimeout(this.#longPressTimer);
	}
	#handleOpen(e) {
		this.#point = {
			x: e.clientX,
			y: e.clientY
		};
		this.parentMenu.onOpen();
	}
	oncontextmenu(e) {
		if (e.defaultPrevented || this.opts.disabled.current) return;
		this.#clearLongPressTimer();
		this.#handleOpen(e);
		e.preventDefault();
		this.parentMenu.contentNode?.focus();
	}
	onpointerdown(e) {
		if (this.opts.disabled.current || isMouseEvent(e)) return;
		this.#clearLongPressTimer();
		this.#longPressTimer = getWindow(this.opts.ref.current).setTimeout(() => this.#handleOpen(e), 700);
	}
	onpointermove(e) {
		if (this.opts.disabled.current || isMouseEvent(e)) return;
		this.#clearLongPressTimer();
	}
	onpointercancel(e) {
		if (this.opts.disabled.current || isMouseEvent(e)) return;
		this.#clearLongPressTimer();
	}
	onpointerup(e) {
		if (this.opts.disabled.current || isMouseEvent(e)) return;
		this.#clearLongPressTimer();
	}
	#props = derived(() => ({
		id: this.opts.id.current,
		disabled: this.opts.disabled.current,
		"data-disabled": boolToEmptyStrOrUndef(this.opts.disabled.current),
		"data-state": getDataOpenClosed(this.parentMenu.opts.open.current),
		[CONTEXT_MENU_TRIGGER_ATTR]: "",
		tabindex: -1,
		onpointerdown: this.onpointerdown,
		onpointermove: this.onpointermove,
		onpointercancel: this.onpointercancel,
		onpointerup: this.onpointerup,
		oncontextmenu: this.oncontextmenu,
		...this.attachment
	}));
	get props() {
		return this.#props();
	}
	set props($$value) {
		return this.#props($$value);
	}
};
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/bits/context-menu/components/context-menu.svelte
function Context_menu$1($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { open = false, dir, onOpenChange = noop, onOpenChangeComplete = noop, children } = $$props;
		const root = MenuRootState.create({
			variant: boxWith(() => "context-menu"),
			dir: resolveDirProp(() => dir),
			onClose: () => {
				open = false;
				onOpenChange?.(false);
			}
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
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/bits/menu/components/menu-item.svelte
function Menu_item($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		const uid = props_id($$renderer);
		let { child, children, ref = null, id = createId(uid), disabled = false, onSelect = noop, closeOnSelect = true, $$slots, $$events, ...restProps } = $$props;
		const itemState = MenuItemState.create({
			id: boxWith(() => id),
			disabled: boxWith(() => disabled),
			onSelect: boxWith(() => onSelect),
			ref: boxWith(() => ref, (v) => ref = v),
			closeOnSelect: boxWith(() => closeOnSelect)
		});
		const mergedProps = derived(() => mergeProps(restProps, itemState.props));
		if (child) {
			$$renderer.push("<!--[0-->");
			child($$renderer, { props: mergedProps() });
			$$renderer.push(`<!---->`);
		} else {
			$$renderer.push(`<!--[-1--><div${attributes({ ...mergedProps() })}>`);
			children?.($$renderer);
			$$renderer.push(`<!----></div>`);
		}
		$$renderer.push(`<!--]-->`);
		bind_props($$props, { ref });
	});
}
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/bits/context-menu/components/context-menu-content.svelte
function Context_menu_content$1($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		const uid = props_id($$renderer);
		let { id = createId(uid), child, children, ref = null, loop = true, onInteractOutside = noop, onCloseAutoFocus = noop, onOpenAutoFocus = noop, preventScroll = true, side = "right", sideOffset = 2, align = "start", onEscapeKeydown = noop, forceMount = false, trapFocus = false, style, $$slots, $$events, ...restProps } = $$props;
		const contentState = MenuContentState.create({
			id: boxWith(() => id),
			loop: boxWith(() => loop),
			ref: boxWith(() => ref, (v) => ref = v),
			onCloseAutoFocus: boxWith(() => onCloseAutoFocus)
		});
		const mergedProps = derived(() => mergeProps(restProps, contentState.props, {
			side,
			sideOffset,
			align,
			onOpenAutoFocus,
			isValidEvent,
			trapFocus,
			loop,
			id,
			ref: contentState.opts.ref,
			preventScroll,
			onInteractOutside: handleInteractOutside,
			onEscapeKeydown: handleEscapeKeydown,
			shouldRender: contentState.shouldRender
		}));
		function handleInteractOutside(e) {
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
		function isValidEvent(e) {
			if ("button" in e && e.button === 2) {
				const target = e.target;
				if (!target) return false;
				return target.closest(`[${CONTEXT_MENU_TRIGGER_ATTR}]`) !== contentState.parentMenu.triggerNode;
			}
			return false;
		}
		if (forceMount) {
			$$renderer.push("<!--[0-->");
			{
				function popper($$renderer, { props, wrapperProps }) {
					const finalProps = mergeProps(props, { style: getFloatingContentCSSVars("context-menu") }, { style });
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
						enabled: contentState.parentMenu.opts.open.current,
						popper,
						$$slots: { popper: true }
					}
				]));
			}
		} else if (!forceMount) {
			$$renderer.push("<!--[1-->");
			{
				function popper($$renderer, { props, wrapperProps }) {
					const finalProps = mergeProps(props, { style: getFloatingContentCSSVars("context-menu") }, { style });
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
						open: contentState.parentMenu.opts.open.current,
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
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/bits/context-menu/components/context-menu-trigger.svelte
function Context_menu_trigger$1($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		const uid = props_id($$renderer);
		let { id = createId(uid), ref = null, child, children, disabled = false, $$slots, $$events, ...restProps } = $$props;
		const triggerState = ContextMenuTriggerState.create({
			id: boxWith(() => id),
			disabled: boxWith(() => disabled),
			ref: boxWith(() => ref, (v) => ref = v)
		});
		const mergedProps = derived(() => mergeProps(restProps, triggerState.props, { style: { pointerEvents: "auto" } }, {
			style: restProps.style,
			tabindex: restProps.tabindex
		}));
		if (Floating_layer_anchor) {
			$$renderer.push("<!--[-->");
			Floating_layer_anchor($$renderer, {
				id,
				virtualEl: triggerState.virtualElement,
				ref: triggerState.opts.ref,
				children: ($$renderer) => {
					if (child) {
						$$renderer.push("<!--[0-->");
						child($$renderer, { props: mergedProps() });
						$$renderer.push(`<!---->`);
					} else {
						$$renderer.push(`<!--[-1--><div${attributes({ ...mergedProps() })}>`);
						children?.($$renderer);
						$$renderer.push(`<!----></div>`);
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
		bind_props($$props, { ref });
	});
}
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/bits/switch/switch.svelte.js
var switchAttrs = createBitsAttrs({
	component: "switch",
	parts: ["root", "thumb"]
});
var SwitchRootContext = new Context("Switch.Root");
var SwitchRootState = class SwitchRootState {
	static create(opts) {
		return SwitchRootContext.set(new SwitchRootState(opts));
	}
	opts;
	attachment;
	constructor(opts) {
		this.opts = opts;
		this.attachment = attachRef(opts.ref);
		this.onkeydown = this.onkeydown.bind(this);
		this.onclick = this.onclick.bind(this);
	}
	#toggle() {
		this.opts.checked.current = !this.opts.checked.current;
	}
	onkeydown(e) {
		if (!(e.key === "Enter" || e.key === " ") || this.opts.disabled.current) return;
		e.preventDefault();
		this.#toggle();
	}
	onclick(_) {
		if (this.opts.disabled.current) return;
		this.#toggle();
	}
	#sharedProps = derived(() => ({
		"data-disabled": boolToEmptyStrOrUndef(this.opts.disabled.current),
		"data-state": getDataChecked(this.opts.checked.current),
		"data-required": boolToEmptyStrOrUndef(this.opts.required.current)
	}));
	get sharedProps() {
		return this.#sharedProps();
	}
	set sharedProps($$value) {
		return this.#sharedProps($$value);
	}
	#snippetProps = derived(() => ({ checked: this.opts.checked.current }));
	get snippetProps() {
		return this.#snippetProps();
	}
	set snippetProps($$value) {
		return this.#snippetProps($$value);
	}
	#props = derived(() => ({
		...this.sharedProps,
		id: this.opts.id.current,
		role: "switch",
		disabled: boolToTrueOrUndef(this.opts.disabled.current),
		"aria-checked": getAriaChecked(this.opts.checked.current, false),
		"aria-required": boolToStr(this.opts.required.current),
		[switchAttrs.root]: "",
		onclick: this.onclick,
		onkeydown: this.onkeydown,
		...this.attachment
	}));
	get props() {
		return this.#props();
	}
	set props($$value) {
		return this.#props($$value);
	}
};
var SwitchInputState = class SwitchInputState {
	static create() {
		return new SwitchInputState(SwitchRootContext.get());
	}
	root;
	#shouldRender = derived(() => this.root.opts.name.current !== void 0);
	get shouldRender() {
		return this.#shouldRender();
	}
	set shouldRender($$value) {
		return this.#shouldRender($$value);
	}
	constructor(root) {
		this.root = root;
	}
	#props = derived(() => ({
		type: "checkbox",
		name: this.root.opts.name.current,
		value: this.root.opts.value.current,
		checked: this.root.opts.checked.current,
		disabled: this.root.opts.disabled.current,
		required: this.root.opts.required.current
	}));
	get props() {
		return this.#props();
	}
	set props($$value) {
		return this.#props($$value);
	}
};
var SwitchThumbState = class SwitchThumbState {
	static create(opts) {
		return new SwitchThumbState(opts, SwitchRootContext.get());
	}
	opts;
	root;
	attachment;
	constructor(opts, root) {
		this.opts = opts;
		this.root = root;
		this.attachment = attachRef(opts.ref);
	}
	#snippetProps = derived(() => ({ checked: this.root.opts.checked.current }));
	get snippetProps() {
		return this.#snippetProps();
	}
	set snippetProps($$value) {
		return this.#snippetProps($$value);
	}
	#props = derived(() => ({
		...this.root.sharedProps,
		id: this.opts.id.current,
		[switchAttrs.thumb]: "",
		...this.attachment
	}));
	get props() {
		return this.#props();
	}
	set props($$value) {
		return this.#props($$value);
	}
};
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/bits/switch/components/switch-input.svelte
function Switch_input($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		const inputState = SwitchInputState.create();
		if (inputState.shouldRender) {
			$$renderer.push("<!--[0-->");
			Hidden_input($$renderer, spread_props([inputState.props]));
		} else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]-->`);
	});
}
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/bits/switch/components/switch.svelte
function Switch$1($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		const uid = props_id($$renderer);
		let { child, children, ref = null, id = createId(uid), disabled = false, required = false, checked = false, value = "on", name = void 0, type = "button", onCheckedChange = noop, $$slots, $$events, ...restProps } = $$props;
		const rootState = SwitchRootState.create({
			checked: boxWith(() => checked, (v) => {
				checked = v;
				onCheckedChange?.(v);
			}),
			disabled: boxWith(() => disabled ?? false),
			required: boxWith(() => required),
			value: boxWith(() => value),
			name: boxWith(() => name),
			id: boxWith(() => id),
			ref: boxWith(() => ref, (v) => ref = v)
		});
		const mergedProps = derived(() => mergeProps(restProps, rootState.props, { type }));
		if (child) {
			$$renderer.push("<!--[0-->");
			child($$renderer, {
				props: mergedProps(),
				...rootState.snippetProps
			});
			$$renderer.push(`<!---->`);
		} else {
			$$renderer.push(`<!--[-1--><button${attributes({ ...mergedProps() })}>`);
			children?.($$renderer, rootState.snippetProps);
			$$renderer.push(`<!----></button>`);
		}
		$$renderer.push(`<!--]--> `);
		Switch_input($$renderer, {});
		$$renderer.push(`<!---->`);
		bind_props($$props, {
			ref,
			checked
		});
	});
}
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/bits/switch/components/switch-thumb.svelte
function Switch_thumb($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		const uid = props_id($$renderer);
		let { child, children, ref = null, id = createId(uid), $$slots, $$events, ...restProps } = $$props;
		const thumbState = SwitchThumbState.create({
			id: boxWith(() => id),
			ref: boxWith(() => ref, (v) => ref = v)
		});
		const mergedProps = derived(() => mergeProps(restProps, thumbState.props));
		if (child) {
			$$renderer.push("<!--[0-->");
			child($$renderer, {
				props: mergedProps(),
				...thumbState.snippetProps
			});
			$$renderer.push(`<!---->`);
		} else {
			$$renderer.push(`<!--[-1--><span${attributes({ ...mergedProps() })}>`);
			children?.($$renderer, thumbState.snippetProps);
			$$renderer.push(`<!----></span>`);
		}
		$$renderer.push(`<!--]-->`);
		bind_props($$props, { ref });
	});
}
// src/lib/components/ui/switch/switch.svelte
function Switch($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { ref = null, class: className, checked = false, size = "default", $$slots, $$events, ...restProps } = $$props;
		let $$settled = true;
		let $$inner_renderer;
		function $$render_inner($$renderer) {
			if (Switch$1) {
				$$renderer.push("<!--[-->");
				Switch$1($$renderer, spread_props([
					{
						"data-slot": "switch",
						"data-size": size,
						class: cn("data-checked:bg-primary data-unchecked:bg-input focus-visible:border-ring focus-visible:ring-ring/50 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:aria-invalid:border-destructive/50 dark:data-unchecked:bg-input/80 shrink-0 rounded-full border border-transparent shadow-xs focus-visible:ring-3 aria-invalid:ring-3 group-has-[:focus-visible]/field-label:ring-0 group-has-[:focus-visible]/field-label:border-transparent data-[size=default]:h-[18.4px] data-[size=default]:w-[32px] data-[size=sm]:h-[14px] data-[size=sm]:w-[24px] peer group/switch relative inline-flex items-center transition-all outline-none after:absolute after:-inset-x-3 after:-inset-y-2 data-disabled:cursor-not-allowed data-disabled:opacity-50", className)
					},
					restProps,
					{
						get ref() {
							return ref;
						},
						set ref($$value) {
							ref = $$value;
							$$settled = false;
						},
						get checked() {
							return checked;
						},
						set checked($$value) {
							checked = $$value;
							$$settled = false;
						},
						children: ($$renderer) => {
							if (Switch_thumb) {
								$$renderer.push("<!--[-->");
								Switch_thumb($$renderer, {
									"data-slot": "switch-thumb",
									class: cn("bg-background dark:data-unchecked:bg-foreground dark:data-checked:bg-primary-foreground rounded-full group-data-[size=default]/switch:size-4 group-data-[size=sm]/switch:size-3 group-data-[size=default]/switch:data-checked:translate-x-[calc(100%_-_2px)] group-data-[size=sm]/switch:data-checked:translate-x-[calc(100%_-_2px)] group-data-[size=default]/switch:data-unchecked:translate-x-0 group-data-[size=sm]/switch:data-unchecked:translate-x-0 pointer-events-none block ring-0 transition-transform", "rtl:data-[state=checked]:translate-x-[calc(-100%)]")
								});
								$$renderer.push("<!--]-->");
							} else {
								$$renderer.push("<!--[!-->");
								$$renderer.push("<!--]-->");
							}
						},
						$$slots: { default: true }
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
		bind_props($$props, {
			ref,
			checked
		});
	});
}
// src/lib/components/ui/badge/badge.svelte
var badgeVariants = tv({
	base: "h-5 gap-1 rounded-4xl border border-transparent px-2 py-0.5 text-xs font-medium transition-all has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&>svg]:size-3! group/badge inline-flex w-fit shrink-0 items-center justify-center overflow-hidden whitespace-nowrap focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 [&>svg]:pointer-events-none",
	variants: { variant: {
		default: "bg-primary text-primary-foreground [a]:hover:bg-primary/80",
		secondary: "bg-secondary text-secondary-foreground [a]:hover:bg-secondary/80",
		destructive: "bg-destructive/10 [a]:hover:bg-destructive/20 focus-visible:ring-destructive/20 dark:focus-visible:ring-destructive/40 text-destructive dark:bg-destructive/20",
		outline: "border-border text-foreground [a]:hover:bg-muted [a]:hover:text-muted-foreground",
		ghost: "hover:bg-muted hover:text-muted-foreground dark:hover:bg-muted/50",
		link: "text-primary underline-offset-4 hover:underline"
	} },
	defaultVariants: { variant: "default" }
});
function Badge($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { ref = null, href, class: className, variant = "default", children, $$slots, $$events, ...restProps } = $$props;
		element($$renderer, href ? "a" : "span", () => {
			$$renderer.push(`${attributes({
				"data-slot": "badge",
				href,
				class: clsx(cn(badgeVariants({ variant }), className)),
				...restProps
			})}`);
		}, () => {
			children?.($$renderer);
			$$renderer.push(`<!---->`);
		});
		bind_props($$props, { ref });
	});
}
// src/lib/state/mainPage.svelte.ts
var mainPage = null;
function registerMainPage(page) {
	mainPage = page;
	return () => {
		if (mainPage === page) mainPage = null;
	};
}
async function usePrompt(text, entryId) {
	await goto("/");
	await /* @__PURE__ */ tick();
	text = withSavedCharacterTags(fromOldSyntax(text));
	if (mainPage) mainPage.overwrite(text);
	else prompt.text = text;
	if (entryId !== null) mainPage?.goToEntry(entryId);
}
// src/lib/android.ts
var androidBridge = () => window.BocchiAndroid;
// src/lib/db/images.ts
var FILTERED_IMAGES = `
    FROM images i
    JOIN generation_image gi ON gi.image_id = i.id
    JOIN generations g ON g.id = gi.generation_id
    LEFT JOIN prompt_candidates pc ON pc.image_id = i.id
    WHERE ($1 = 0 OR i.favourite = 1)
      AND NOT EXISTS (
          SELECT 1 FROM json_each($2) term
          WHERE NOT EXISTS (
              SELECT 1 FROM generation_tag gt JOIN tags t ON t.id = gt.tag_id
              WHERE gt.generation_id = g.id AND t.value LIKE '%' || term.value || '%' ESCAPE '\\'))
      AND NOT EXISTS (
          SELECT 1 FROM json_each($3) term JOIN generation_tag gt ON gt.generation_id = g.id JOIN tags t ON t.id = gt.tag_id
          WHERE t.value LIKE '%' || term.value || '%' ESCAPE '\\')
      AND ($4 IS NULL OR (g.width = $4 AND g.height = $5))`;
var filterParams = (filter) => [
	filter.favourites ? 1 : 0,
	JSON.stringify(filter.include.map((term) => term.replace(/[\\%_]/g, "\\$&"))),
	JSON.stringify(filter.exclude.map((term) => term.replace(/[\\%_]/g, "\\$&"))),
	filter.size?.width ?? null,
	filter.size?.height ?? null
];
var GALLERY_SORTS = [
	{
		value: "date",
		label: "Date"
	},
	{
		value: "settings",
		label: "Settings"
	},
	{
		value: "tags",
		label: "Tags"
	},
	{
		value: "size",
		label: "Size"
	},
	{
		value: "prompts",
		label: "Images"
	}
];
var SORT_COLUMNS = {
	date: ["created_at", "id"],
	settings: ["model_name", "steps"],
	tags: ["tag_count"],
	size: ["width * height"],
	prompts: ["prompt_count"]
};
var MODEL_NAME = `(SELECT value FROM json_tree(g.parameters_json) WHERE key IN ('model', 'unet_name') AND type = 'text' LIMIT 1)`;
var STEPS = `(SELECT value FROM json_tree(g.parameters_json) WHERE key = 'steps' AND type = 'integer' LIMIT 1)`;
var PROMPT_SET = `(SELECT group_concat(tag_id, ',') FROM (
    SELECT gt.tag_id FROM generation_tag gt WHERE gt.generation_id = g.id ORDER BY gt.tag_id))`;
function listImages(filter, sort, descending, offset, limit, includePromptCount = true) {
	const direction = descending ? "DESC" : "ASC";
	const bySettings = sort === "settings";
	const withCounts = includePromptCount || sort === "prompts";
	const order = `${SORT_COLUMNS[sort].map((column) => `${column} ${direction}`).join(", ")}${withCounts ? ", prompt_set" : ""}, id DESC`;
	return db.select(`SELECT *${withCounts ? ", COUNT(*) OVER (PARTITION BY prompt_set) AS prompt_count" : ""} FROM (
             SELECT i.id, gi.generation_id, i.relative_path, i.seed, i.favourite, g.width, g.height, g.prompt_text,
                    COALESCE(g.group_id, g.id) AS entry_id, g.created_at, g.parameters_json,
                    (SELECT COUNT(*) FROM generation_tag gt WHERE gt.generation_id = g.id) AS tag_count,
                    pc.id AS candidate_id, pc.tags_json AS candidate_tags, pc.text AS candidate_text,
                    ${withCounts ? `${PROMPT_SET} AS prompt_set` : "1 AS prompt_count"},
                    ${bySettings ? MODEL_NAME : "NULL"} AS model_name,
                    ${bySettings ? STEPS : "NULL"} AS steps
             ${FILTERED_IMAGES}
         )
         ORDER BY ${order}
         LIMIT $6 OFFSET $7`, [
		...filterParams(filter),
		limit,
		offset
	]);
}
async function countImages(filter) {
	const [row] = await db.select(`SELECT COUNT(*) AS count ${FILTERED_IMAGES}`, filterParams(filter));
	return row.count;
}
async function selectedImages(selection, filter) {
	if (!selection.all) return db.select("SELECT id, relative_path FROM images WHERE id IN (SELECT value FROM json_each($1))", [JSON.stringify(selection.ids)]);
	return db.select(`SELECT i.id, i.relative_path ${FILTERED_IMAGES} AND i.id NOT IN (SELECT value FROM json_each($6))`, [...filterParams(filter), JSON.stringify(selection.ids)]);
}
async function deleteImageRows(ids) {
	const list = JSON.stringify(ids);
	await db.execute(`DELETE FROM generations
         WHERE id IN (SELECT generation_id FROM generation_image WHERE image_id IN (SELECT value FROM json_each($1)))
           AND NOT EXISTS (
               SELECT 1 FROM generation_image gi
               WHERE gi.generation_id = generations.id AND gi.image_id NOT IN (SELECT value FROM json_each($1)))`, [list]);
	await db.execute("DELETE FROM generation_image WHERE image_id IN (SELECT value FROM json_each($1))", [list]);
}
async function setFavourite(id, favourite) {
	await db.execute("UPDATE images SET favourite = $1 WHERE id = $2", [favourite ? 1 : 0, id]);
}
async function toggleFavourite(image) {
	const next = image.favourite ? 0 : 1;
	await setFavourite(image.id, next === 1);
	image.favourite = next;
}
async function selectedEntries(selection, filter) {
	const columns = "i.id, g.prompt_text, g.parameters_json, g.width, g.height, pc.tags_json AS candidate_tags, pc.text AS candidate_text";
	if (!selection.all) return db.select(`SELECT ${columns} FROM images i
             JOIN generation_image gi ON gi.image_id = i.id
             JOIN generations g ON g.id = gi.generation_id
             LEFT JOIN prompt_candidates pc ON pc.image_id = i.id
             WHERE i.id IN (SELECT value FROM json_each($1))
             ORDER BY i.id DESC`, [JSON.stringify(selection.ids)]);
	return db.select(`SELECT ${columns} ${FILTERED_IMAGES} AND i.id NOT IN (SELECT value FROM json_each($6)) ORDER BY i.id DESC`, [...filterParams(filter), JSON.stringify(selection.ids)]);
}
async function imageSource(imageId) {
	const [row] = await db.select(`SELECT g.id AS generation_id, COALESCE(g.group_id, g.id) AS entry_id, g.prompt_text, i.seed
         FROM images i
         JOIN generation_image gi ON gi.image_id = i.id
         JOIN generations g ON g.id = gi.generation_id
         WHERE i.id = $1`, [imageId]);
	return row;
}
// src/lib/state/account.svelte.ts
var account = {
	usage: null,
	error: ""
};
async function refreshAccount() {
	account.error = "";
	if (!settings.apiKey) {
		account.usage = null;
		return;
	}
	try {
		account.usage = await getAnlas(settings.apiKey);
	} catch (e) {
		account.usage = null;
		account.error = e instanceof Error ? e.message : String(e);
	}
}
// src/lib/images.ts
var base = appDataDir();
async function imageUrl(relativePath) {
	return convertFileSrc(await join(await base, relativePath));
}
async function copyImage(relativePath) {
	const android = androidBridge();
	if (android) return android.copyImage(await join(await base, relativePath));
	const bytes = await readFile(relativePath, { baseDir: BaseDirectory.AppData });
	let blob = new Blob([bytes], { type: relativePath.endsWith(".png") ? "image/png" : "application/octet-stream" });
	if (blob.type !== "image/png") {
		const bitmap = await createImageBitmap(blob);
		try {
			const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
			canvas.getContext("2d").drawImage(bitmap, 0, 0);
			blob = await canvas.convertToBlob({ type: "image/png" });
		} finally {
			bitmap.close();
		}
	}
	await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
}
async function saveImage(relativePath, fileName) {
	const android = androidBridge();
	if (android) return android.saveToGallery(await join(await base, relativePath));
	const path = await save({ defaultPath: fileName });
	if (!path) return false;
	await copyFile(relativePath, path, { fromPathBaseDir: BaseDirectory.AppData });
	return true;
}
// src/lib/state/history.svelte.ts
var PAGE_SIZE = 30;
var withSrc = async (image) => ({
	...image,
	src: image.relative_path ? await imageUrl(image.relative_path) : ""
});
var fileName = (path) => path.split("/").pop() ?? path;
function pagedFeed(fetchPage) {
	const feed = {
		items: [],
		loading: false,
		done: false
	};
	let version = 0;
	async function loadMore() {
		if (feed.loading || feed.done) return;
		const loadingVersion = version;
		feed.loading = true;
		try {
			const items = await fetchPage(feed.items.length, PAGE_SIZE);
			if (loadingVersion !== version) return;
			feed.items.push(...items);
			feed.done = items.length < PAGE_SIZE;
		} finally {
			if (loadingVersion === version) feed.loading = false;
		}
	}
	async function replaceItems(limit) {
		const reloadVersion = ++version;
		feed.loading = true;
		try {
			const items = await fetchPage(0, limit);
			if (reloadVersion !== version) return;
			feed.items = items;
			feed.done = items.length < limit;
		} finally {
			if (reloadVersion === version) feed.loading = false;
		}
	}
	const reload = () => replaceItems(PAGE_SIZE);
	const refresh = () => replaceItems(Math.max(feed.items.length, PAGE_SIZE));
	return {
		feed,
		loadMore,
		reload,
		refresh
	};
}
async function fetchHistory(offset, limit) {
	const rows = await listGenerations(offset, limit);
	return Promise.all(rows.map(async (row) => ({
		...row,
		images: await Promise.all(row.images.map(async (image) => ({
			...image,
			src: await imageUrl(image.relative_path),
			fileName: fileName(image.relative_path)
		})))
	})));
}
var historyFeed = pagedFeed(fetchHistory);
var history = historyFeed.feed;
var loadMoreHistory = historyFeed.loadMore;
var historySelection = {
	entryId: null,
	enlargedImageId: null
};
async function reloadHistory() {
	historySelection.entryId = null;
	historySelection.enlargedImageId = null;
	await historyFeed.reload();
	historySelection.entryId = history.items[0]?.id ?? null;
}
var galleryDirty = { value: false };
async function addNewestHistory() {
	const [entry] = await fetchHistory(0, 1);
	if (entry && entry.id !== history.items[0]?.id) {
		history.items.unshift(entry);
		galleryDirty.value = true;
	}
}
var refreshHistory = historyFeed.refresh;
var defaultGalleryFilter = () => ({
	favourites: false,
	include: "",
	exclude: "",
	size: null
});
var galleryFilter = defaultGalleryFilter();
var galleryView = await persisted("gallery-view.json", {
	rows: false,
	merge: false,
	columns: null,
	sortBy: "date",
	sortDescending: true
});
function sortGalleryBy(column) {
	if (galleryView.sortBy === column) galleryView.sortDescending = !galleryView.sortDescending;
	else Object.assign(galleryView, {
		sortBy: column,
		sortDescending: column !== "settings"
	});
}
var resetGalleryFilter = () => Object.assign(galleryFilter, defaultGalleryFilter());
var galleryTarget = { imageId: null };
async function seeInGallery(imageId) {
	resetGalleryFilter();
	galleryTarget.imageId = imageId;
	await goto("/history");
}
function galleryQuery() {
	return {
		favourites: galleryFilter.favourites,
		include: parseTags(galleryFilter.include),
		exclude: parseTags(galleryFilter.exclude),
		size: galleryFilter.size
	};
}
var gallery = pagedFeed(async (offset, limit) => Promise.all((await listImages(galleryQuery(), galleryView.sortBy, galleryView.sortDescending, offset, limit, galleryView.rows || galleryView.sortBy === "prompts")).map(withSrc)));
async function deleteImages(selection) {
	const images = await selectedImages(selection, galleryQuery());
	await deleteImageRows(images.map((image) => image.id));
	for (const { relative_path } of images) if (relative_path && await exists(relative_path, { baseDir: BaseDirectory.AppData })) await remove(relative_path, { baseDir: BaseDirectory.AppData });
	await Promise.all([gallery.reload(), reloadHistory()]);
	return images.length;
}
// src/lib/components/ui/context-menu/context-menu-portal.svelte
function Context_menu_portal($$renderer, $$props) {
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
// src/lib/components/ui/context-menu/context-menu-content.svelte
function Context_menu_content($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { ref = null, portalProps, class: className, $$slots, $$events, ...restProps } = $$props;
		let $$settled = true;
		let $$inner_renderer;
		function $$render_inner($$renderer) {
			Context_menu_portal($$renderer, spread_props([portalProps, {
				children: ($$renderer) => {
					if (Context_menu_content$1) {
						$$renderer.push("<!--[-->");
						Context_menu_content$1($$renderer, spread_props([
							{
								"data-slot": "context-menu-content",
								class: cn("data-open:animate-in data-closed:animate-out data-closed:fade-out-0 data-open:fade-in-0 data-closed:zoom-out-95 data-open:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 ring-foreground/10 bg-popover text-popover-foreground min-w-36 rounded-md p-1 shadow-md ring-1 duration-100 z-50 max-h-(--bits-context-menu-content-available-height) origin-(--bits-context-menu-content-transform-origin) overflow-x-hidden overflow-y-auto", className)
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
// src/lib/components/ui/context-menu/context-menu-item.svelte
function Context_menu_item($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { ref = null, class: className, inset, variant = "default", $$slots, $$events, ...restProps } = $$props;
		let $$settled = true;
		let $$inner_renderer;
		function $$render_inner($$renderer) {
			if (Menu_item) {
				$$renderer.push("<!--[-->");
				Menu_item($$renderer, spread_props([
					{
						"data-slot": "context-menu-item",
						"data-inset": inset,
						"data-variant": variant,
						class: cn("focus:bg-accent focus:text-accent-foreground data-[variant=destructive]:text-destructive data-[variant=destructive]:focus:bg-destructive/10 dark:data-[variant=destructive]:focus:bg-destructive/20 data-[variant=destructive]:focus:text-destructive data-[variant=destructive]:*:[svg]:text-destructive focus:*:[svg]:text-accent-foreground gap-2 rounded-sm px-2 py-1.5 text-sm data-inset:pl-8 [&_svg:not([class*='size-'])]:size-4 group/context-menu-item relative flex cursor-default items-center outline-hidden select-none data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0", className)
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
// src/lib/components/ui/context-menu/context-menu-trigger.svelte
function Context_menu_trigger($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { ref = null, class: className, $$slots, $$events, ...restProps } = $$props;
		let $$settled = true;
		let $$inner_renderer;
		function $$render_inner($$renderer) {
			if (Context_menu_trigger$1) {
				$$renderer.push("<!--[-->");
				Context_menu_trigger$1($$renderer, spread_props([
					{
						"data-slot": "context-menu-trigger",
						class: cn("select-none", className)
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
// src/lib/components/ui/context-menu/context-menu.svelte
function Context_menu($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { open = false, children, $$slots, $$events, ...restProps } = $$props;
		let $$settled = true;
		let $$inner_renderer;
		function $$render_inner($$renderer) {
			if (Context_menu$1) {
				$$renderer.push("<!--[-->");
				Context_menu$1($$renderer, spread_props([restProps, {
					get open() {
						return open;
					},
					set open($$value) {
						open = $$value;
						$$settled = false;
					},
					children: ($$renderer) => {
						children?.($$renderer);
						$$renderer.push(`<!----> `);
						$$renderer.push("<!--[-1-->");
						$$renderer.push(`<!--]-->`);
					},
					$$slots: { default: true }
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
// src/lib/components/ui/collapsible/collapsible-content.svelte
function Collapsible_content($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { ref = null, $$slots, $$events, ...restProps } = $$props;
		let $$settled = true;
		let $$inner_renderer;
		function $$render_inner($$renderer) {
			if (Collapsible_content$1) {
				$$renderer.push("<!--[-->");
				Collapsible_content$1($$renderer, spread_props([
					{ "data-slot": "collapsible-content" },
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
// src/lib/components/ui/collapsible/collapsible-trigger.svelte
function Collapsible_trigger($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { ref = null, $$slots, $$events, ...restProps } = $$props;
		let $$settled = true;
		let $$inner_renderer;
		function $$render_inner($$renderer) {
			if (Collapsible_trigger$1) {
				$$renderer.push("<!--[-->");
				Collapsible_trigger$1($$renderer, spread_props([
					{ "data-slot": "collapsible-trigger" },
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
// src/lib/components/ui/collapsible/collapsible.svelte
function Collapsible($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { ref = null, open = false, $$slots, $$events, ...restProps } = $$props;
		let $$settled = true;
		let $$inner_renderer;
		function $$render_inner($$renderer) {
			if (Collapsible$1) {
				$$renderer.push("<!--[-->");
				Collapsible$1($$renderer, spread_props([
					{ "data-slot": "collapsible" },
					restProps,
					{
						get ref() {
							return ref;
						},
						set ref($$value) {
							ref = $$value;
							$$settled = false;
						},
						get open() {
							return open;
						},
						set open($$value) {
							open = $$value;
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
		bind_props($$props, {
			ref,
			open
		});
	});
}
// src/lib/components/SeedField.svelte
function SeedField($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { seed = void 0, lastSeed, name, placeholder = "Random" } = $$props;
		let $$settled = true;
		let $$inner_renderer;
		function $$render_inner($$renderer) {
			$$renderer.push(`<div class="flex">`);
			Input($$renderer, {
				class: "h-8 rounded-r-none",
				type: "number",
				name,
				placeholder,
				get value() {
					return seed;
				},
				set value($$value) {
					seed = $$value;
					$$settled = false;
				}
			});
			$$renderer.push(`<!----> `);
			Button($$renderer, {
				type: "button",
				variant: seed !== null ? "secondary" : "outline",
				size: "sm",
				class: "-ml-px rounded-l-none",
				title: seed !== null ? "Back to a random seed" : "Use last generation's seed",
				disabled: seed === null && lastSeed === void 0,
				onclick: () => seed = seed !== null ? null : lastSeed ?? null,
				children: ($$renderer) => {
					$$renderer.push(`<!---->🌱`);
				},
				$$slots: { default: true }
			});
			$$renderer.push(`<!----></div>`);
		}
		do {
			$$settled = true;
			$$inner_renderer = $$renderer.copy();
			$$render_inner($$inner_renderer);
		} while (!$$settled);
		$$renderer.subsume($$inner_renderer);
		bind_props($$props, { seed });
	});
}
// src/lib/components/SliderField.svelte
function SliderField($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { label, value = void 0, min, max, step = 1 } = $$props;
		let $$settled = true;
		let $$inner_renderer;
		function $$render_inner($$renderer) {
			$$renderer.push(`<div class="flex flex-col gap-1"><span class="text-sm font-semibold">${escape_html(label)}</span> <div class="flex items-center gap-2">`);
			Input($$renderer, {
				type: "number",
				name: label,
				class: "h-8 w-16 text-center",
				min,
				max,
				step,
				get value() {
					return value;
				},
				set value($$value) {
					value = $$value;
					$$settled = false;
				}
			});
			$$renderer.push(`<!----> `);
			Slider($$renderer, {
				type: "single",
				class: "flex-1",
				min,
				max,
				step,
				get value() {
					return value;
				},
				set value($$value) {
					value = $$value;
					$$settled = false;
				}
			});
			$$renderer.push(`<!----></div></div>`);
		}
		do {
			$$settled = true;
			$$inner_renderer = $$renderer.copy();
			$$render_inner($$inner_renderer);
		} while (!$$settled);
		$$renderer.subsume($$inner_renderer);
		bind_props($$props, { value });
	});
}
// src/lib/components/GenerationSettings.svelte
function GenerationSettings($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { params = void 0, medium, model, lastSeed, onreset } = $$props;
		const isDesktop = new MediaQuery("min-width: 768px");
		const PLAIN_GUIDE = { labels: {} };
		const comfy = derived(() => comfyModel(model));
		const guides = derived(() => comfy()?.architecture === "anima" ? {
			samplers: ANIMA_SAMPLERS,
			schedulers: ANIMA_SCHEDULERS
		} : {
			samplers: PLAIN_GUIDE,
			schedulers: PLAIN_GUIDE
		});
		let $$settled = true;
		let $$inner_renderer;
		function $$render_inner($$renderer) {
			$$renderer.push(`<div class="relative flex flex-col gap-3">`);
			Button($$renderer, {
				variant: "ghost",
				size: "xs",
				class: "absolute -top-0.5 right-0",
				type: "button",
				title: "Reset steps, CFG and sampler to the model's defaults",
				onclick: onreset,
				children: ($$renderer) => {
					$$renderer.push(`<!---->↺ Reset`);
				},
				$$slots: { default: true }
			});
			$$renderer.push(`<!----> `);
			if (!medium) {
				$$renderer.push("<!--[0-->");
				SliderField($$renderer, {
					label: "Steps",
					min: 1,
					max: 50,
					get value() {
						return params.steps;
					},
					set value($$value) {
						params.steps = $$value;
						$$settled = false;
					}
				});
			} else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--> `);
			SliderField($$renderer, {
				label: comfy() ? "CFG" : "Prompt Guidance",
				min: 0,
				max: 10,
				step: .1,
				get value() {
					return params.scale;
				},
				set value($$value) {
					params.scale = $$value;
					$$settled = false;
				}
			});
			$$renderer.push(`<!----> <div class="flex gap-2"><div class="flex min-w-0 flex-1 flex-col gap-1"><span class="text-sm font-semibold">Seed</span> `);
			SeedField($$renderer, {
				lastSeed,
				name: "seed",
				get seed() {
					return params.seed;
				},
				set seed($$value) {
					params.seed = $$value;
					$$settled = false;
				}
			});
			$$renderer.push(`<!----></div> `);
			if (!medium) {
				$$renderer.push(`<!--[0--><div class="flex min-w-0 flex-1 flex-col gap-1"><span class="text-sm font-semibold">Sampler</span> `);
				SelectMenu($$renderer, {
					options: comfy() ? comfyChoices(comfyOptions.samplers, params.sampler, guides().samplers) : SAMPLERS,
					side: isDesktop.current ? "right" : "bottom",
					class: "w-full",
					get value() {
						return params.sampler;
					},
					set value($$value) {
						params.sampler = $$value;
						$$settled = false;
					}
				});
				$$renderer.push(`<!----></div>`);
			} else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--></div> `);
			if (comfy()) {
				$$renderer.push(`<!--[0--><div class="flex flex-col gap-1"><span class="text-sm font-semibold">Scheduler</span> `);
				SelectMenu($$renderer, {
					options: comfyChoices(comfyOptions.schedulers, params.scheduler, guides().schedulers),
					class: "w-full",
					get value() {
						return params.scheduler;
					},
					set value($$value) {
						params.scheduler = $$value;
						$$settled = false;
					}
				});
				$$renderer.push(`<!----></div> `);
				if (comfyOptions.error) $$renderer.push(`<!--[0--><span class="text-xs text-destructive">⚠️ ${escape_html(comfyOptions.error)}</span>`);
				else $$renderer.push("<!--[-1-->");
				$$renderer.push(`<!--]--> `);
				if (Collapsible) {
					$$renderer.push("<!--[-->");
					Collapsible($$renderer, {
						class: "rounded-lg border",
						children: ($$renderer) => {
							if (Collapsible_trigger) {
								$$renderer.push("<!--[-->");
								Collapsible_trigger($$renderer, {
									class: "flex w-full items-center justify-between px-3 py-2 text-sm font-semibold",
									children: ($$renderer) => {
										$$renderer.push(`<!---->EasyCache${escape_html(params.easyCache.enabled ? " · on" : "")} <span class="opacity-60">▾</span>`);
									},
									$$slots: { default: true }
								});
								$$renderer.push("<!--]-->");
							} else {
								$$renderer.push("<!--[!-->");
								$$renderer.push("<!--]-->");
							}
							$$renderer.push(` `);
							if (Collapsible_content) {
								$$renderer.push("<!--[-->");
								Collapsible_content($$renderer, {
									class: "flex flex-col gap-3 px-3 pb-3",
									children: ($$renderer) => {
										$$renderer.push(`<label class="flex items-center justify-between gap-2 text-sm">Skip steps that barely change, only helps with 20+ steps `);
										Switch($$renderer, {
											get checked() {
												return params.easyCache.enabled;
											},
											set checked($$value) {
												params.easyCache.enabled = $$value;
												$$settled = false;
											}
										});
										$$renderer.push(`<!----></label> `);
										SliderField($$renderer, {
											label: "Reuse threshold",
											min: 0,
											max: 1,
											step: .01,
											get value() {
												return params.easyCache.reuseThreshold;
											},
											set value($$value) {
												params.easyCache.reuseThreshold = $$value;
												$$settled = false;
											}
										});
										$$renderer.push(`<!----> `);
										SliderField($$renderer, {
											label: "Start",
											min: 0,
											max: 1,
											step: .01,
											get value() {
												return params.easyCache.startPercent;
											},
											set value($$value) {
												params.easyCache.startPercent = $$value;
												$$settled = false;
											}
										});
										$$renderer.push(`<!----> `);
										SliderField($$renderer, {
											label: "End",
											min: 0,
											max: 1,
											step: .01,
											get value() {
												return params.easyCache.endPercent;
											},
											set value($$value) {
												params.easyCache.endPercent = $$value;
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
			} else if (!medium) {
				$$renderer.push("<!--[1-->");
				SliderField($$renderer, {
					label: "Prompt Guidance Rescale",
					min: 0,
					max: 1,
					step: .02,
					get value() {
						return params.cfg_rescale;
					},
					set value($$value) {
						params.cfg_rescale = $$value;
						$$settled = false;
					}
				});
			} else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--></div>`);
		}
		do {
			$$settled = true;
			$$inner_renderer = $$renderer.copy();
			$$render_inner($$inner_renderer);
		} while (!$$settled);
		$$renderer.subsume($$inner_renderer);
		bind_props($$props, { params });
	});
}
// src/lib/state/references.svelte.ts
var DEFAULT_STRENGTH = {
	base: .7,
	character: 1
};
var UPLOAD_DIR = "references";
var referenceImages = await persisted("references.json", {
	base: null,
	character: null
});
async function release(reference) {
	if (!reference?.path.startsWith(`${UPLOAD_DIR}/`)) return;
	await remove(reference.path, { baseDir: BaseDirectory.AppData }).catch(() => {});
}
async function fittedSize(path) {
	const bitmap = await createImageBitmap(new Blob([await readFile(path, { baseDir: BaseDirectory.AppData })]));
	const { width, height } = bitmap;
	bitmap.close();
	const scale = Math.sqrt(generationSettings.size.width * generationSettings.size.height / (width * height));
	const fitted = (side) => Math.max(64, Math.round(side * scale / 64) * 64);
	return {
		width: fitted(width),
		height: fitted(height)
	};
}
async function setReference(kind, path) {
	const previous = referenceImages[kind];
	if (kind === "base") {
		const size = await fittedSize(path);
		generationSettings.size = size;
		generationSettings.samples = Math.min(generationSettings.samples, maxSamples(size.width, size.height, !!animaModel(generationSettings.model)));
	}
	referenceImages[kind] = {
		path,
		strength: previous?.strength ?? DEFAULT_STRENGTH[kind]
	};
	if (previous?.path !== path) await release(previous);
}
async function clearReference(kind) {
	const previous = referenceImages[kind];
	referenceImages[kind] = null;
	await release(previous);
}
// src/lib/components/ImageMenu.svelte
function savedImageActions(imageId, relativePath) {
	async function use(mode) {
		const source = await imageSource(imageId);
		const record = mode === "text" ? null : (await getGenerationDetails(source.generation_id)).record;
		await usePrompt(record ? withRecordLoras(record, source.prompt_text) : source.prompt_text, source.entry_id);
		if (record) restoreGenerationSettings(record, mode === "seed", source.seed);
	}
	return [
		{
			label: "📋 Copy prompt",
			onclick: async () => navigator.clipboard.writeText((await imageSource(imageId)).prompt_text)
		},
		{
			label: "🖼️ Copy image",
			onclick: () => copyImage(relativePath)
		},
		{
			label: "Text",
			onclick: () => use("text")
		},
		{
			label: "Text + settings",
			onclick: () => use("settings")
		},
		{
			label: "Text + settings + seed",
			onclick: () => use("seed")
		},
		{
			label: "🍆 See in gallery",
			onclick: () => seeInGallery(imageId)
		},
		...referenceActions(relativePath)
	];
}
function referenceActions(relativePath) {
	const use = (kind, label) => async () => {
		await setReference(kind, relativePath);
		toast.success(`Set as the ${label} image`);
	};
	return [{
		label: "🖼️ Use for Image2Image",
		onclick: use("base", "Image2Image")
	}, {
		label: "👤 Use as Precise Reference",
		onclick: use("character", "Precise Reference")
	}];
}
function ImageMenu($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { actions, mouseOnly = false, children } = $$props;
		const touch = matchMedia("(pointer: coarse)").matches;
		if (Context_menu) {
			$$renderer.push("<!--[-->");
			Context_menu($$renderer, {
				children: ($$renderer) => {
					{
						function child($$renderer, { props }) {
							$$renderer.push(`<div${attributes({
								...props,
								class: "contents"
							})}>`);
							children($$renderer);
							$$renderer.push(`<!----></div>`);
						}
						if (Context_menu_trigger) {
							$$renderer.push("<!--[-->");
							Context_menu_trigger($$renderer, {
								disabled: !actions?.length || mouseOnly && touch,
								child,
								$$slots: { child: true }
							});
							$$renderer.push("<!--]-->");
						} else {
							$$renderer.push("<!--[!-->");
							$$renderer.push("<!--]-->");
						}
					}
					$$renderer.push(` `);
					if (Context_menu_content) {
						$$renderer.push("<!--[-->");
						Context_menu_content($$renderer, {
							class: "min-w-48",
							children: ($$renderer) => {
								$$renderer.push(`<!--[-->`);
								const each_array = ensure_array_like(actions ?? []);
								for (let $$index = 0, $$length = each_array.length; $$index < $$length; $$index++) {
									let action = each_array[$$index];
									if (Context_menu_item) {
										$$renderer.push("<!--[-->");
										Context_menu_item($$renderer, {
											disabled: action.disabled,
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
	});
}
// src/lib/components/ImageIcons.svelte
function ImageIcons($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { favourite, shown = false, inline = false, onfavourite, ondownload, oncopy, ondelete } = $$props;
		const visibility = derived(() => shown ? "opacity-100" : "opacity-0 pointer-coarse:opacity-100 group-hover:opacity-100 focus-visible:opacity-100");
		$$renderer.push(`<div${attr_class(clsx(["flex items-center gap-2 text-lg leading-none", !inline && "absolute right-2 bottom-2 z-10"]))} role="presentation">`);
		if (favourite !== void 0 && onfavourite) $$renderer.push(`<!--[0--><button${attr_class(clsx(["transition-opacity", favourite ? "opacity-100" : ["grayscale", visibility()]]))}${attr("title", favourite ? "Remove from favourites" : "Add to favourites")}>💖</button>`);
		else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--> `);
		if (ondownload) $$renderer.push(`<!--[0--><button${attr_class(clsx(["transition-opacity", visibility()]))} title="Download">${escape_html("💾")}</button>`);
		else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--> `);
		if (oncopy) $$renderer.push(`<!--[0--><button${attr_class(clsx(["transition-opacity", visibility()]))} title="Copy image">${escape_html("📋")}</button>`);
		else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--> `);
		if (ondelete) $$renderer.push(`<!--[0--><button${attr_class(clsx(["transition-opacity", visibility()]))} title="Delete this image">${escape_html("🗑️")}</button>`);
		else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--></div>`);
	});
}
// src/lib/components/ZoomableImage.svelte
function ZoomableImage($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { src, size, zoomed = false, ontap, onzoomstart, overlay } = $$props;
		let containerWidth = 0;
		let containerHeight = 0;
		const fitScale = derived(() => Math.min(containerWidth / size.width, containerHeight / size.height) || 0);
		const fittedWidth = derived(() => size.width * fitScale());
		const fittedHeight = derived(() => size.height * fitScale());
		let scale = 1;
		let x = 0;
		let y = 0;
		function resetZoom() {
			scale = 1;
			x = 0;
			y = 0;
		}
		$$renderer.push(`<div${attr_class(clsx([
			"grid size-full place-items-center overflow-hidden select-none",
			zoomed && "touch-none",
			zoomed && "cursor-grab"
		]))} role="application" aria-label="Zoomable image"><img${attr("src", src)} alt="" draggable="false" loading="lazy" decoding="async"${attr("width", size.width)}${attr("height", size.height)}${attr_class(clsx(["max-w-none [grid-area:1/1]", zoomed && "will-change-transform"]))}${attr_style("", {
			width: `${stringify(fittedWidth())}px`,
			height: `${stringify(fittedHeight())}px`,
			transform: `translate(${stringify(x)}px, ${stringify(y)}px) scale(${stringify(scale)})`
		})}/> `);
		if (overlay) {
			$$renderer.push(`<!--[0--><div class="relative [grid-area:1/1]"${attr_style("", {
				width: `${stringify(fittedWidth())}px`,
				height: `${stringify(fittedHeight())}px`
			})}>`);
			overlay($$renderer);
			$$renderer.push(`<!----></div>`);
		} else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--></div>`);
		bind_props($$props, {
			zoomed,
			resetZoom
		});
	});
}
// src/lib/components/ResolutionPicker.svelte
function ResolutionPicker($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { size = void 0, allowAny = false } = $$props;
		const ORIENTATIONS = [
			{
				id: "landscape",
				label: "H"
			},
			{
				id: "portrait",
				label: "V"
			},
			{
				id: "square",
				label: "S"
			}
		];
		const PRESETS = Object.entries(RESOLUTIONS).flatMap(([category, sizes]) => Object.entries(sizes).map(([orientation, s]) => ({
			category,
			orientation,
			...s
		})));
		const preset = derived(() => size && PRESETS.find((p) => p.width === size.width && p.height === size.height));
		const category = derived(() => !size ? "" : preset()?.category ?? "Custom");
		const orientation = derived(() => preset()?.orientation ?? null);
		function pickCategory(value) {
			if (!value) size = null;
			else if (value === "Custom") size = size;
			else {
				const sizes = RESOLUTIONS[value];
				size = { ...sizes[orientation() ?? "portrait"] ?? sizes.portrait };
			}
		}
		function pickOrientation(o) {
			if (preset()) size = { ...RESOLUTIONS[preset().category][o] };
		}
		$$renderer.push(`<div class="flex flex-col gap-2"><div class="flex items-center justify-between"><span class="text-sm font-semibold">Resolution</span> <span class="flex items-center text-sm opacity-70"><!--[-->`);
		const each_array = ensure_array_like(["width", "height"]);
		for (let i = 0, $$length = each_array.length; i < $$length; i++) {
			let key = each_array[i];
			if (i) $$renderer.push(`<!--[0--><span class="px-1">×</span>`);
			else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--> <input type="number"${attr("name", key)} step="64"${attr_class(clsx(["w-12 bg-transparent [appearance:textfield] focus:outline-none [&::-webkit-inner-spin-button]:appearance-none", i ? "text-left" : "text-right"]))} placeholder="any"${attr("value", size?.[key] ?? "")}/>`);
		}
		$$renderer.push(`<!--]--></span></div> <div class="flex gap-1">`);
		SelectMenu($$renderer, {
			value: category(),
			options: [
				...allowAny ? [{
					value: "",
					label: "Any size"
				}] : [],
				...Object.keys(RESOLUTIONS).map((c) => ({
					value: c,
					label: c
				})),
				{
					value: "Custom",
					label: "Custom"
				}
			],
			class: "flex-1",
			onchange: pickCategory
		});
		$$renderer.push(`<!----> <div class="flex gap-1"><!--[-->`);
		const each_array_1 = ensure_array_like(ORIENTATIONS);
		for (let $$index_1 = 0, $$length = each_array_1.length; $$index_1 < $$length; $$index_1++) {
			let o = each_array_1[$$index_1];
			Button($$renderer, {
				variant: orientation() === o.id ? "default" : "outline",
				size: "icon-sm",
				title: o.id,
				disabled: !preset() || !RESOLUTIONS[preset().category][o.id],
				onclick: () => pickOrientation(o.id),
				children: ($$renderer) => {
					$$renderer.push(`<!---->${escape_html(o.label)}`);
				},
				$$slots: { default: true }
			});
		}
		$$renderer.push(`<!--]--></div></div></div>`);
		bind_props($$props, { size });
	});
}
// src/lib/components/ModelBar.svelte
function ModelBar($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { model, effort = void 0, mode = void 0, loras, onmodelchange, onloraschange } = $$props;
		const hasEffort = derived(() => MODELS.some((m) => m.id === model && m.mediumId));
		const comfy = derived(() => !!comfyModel(model));
		const modelOptions = derived(() => {
			const choices = animaChoices(comfyOptions.models);
			const picked = comfyModel(model);
			if (picked && !choices.some((choice) => choice.value === model)) choices.unshift({
				value: model,
				label: picked.label
			});
			return [...MODELS.map((m) => ({
				value: m.id,
				label: m.label
			})), ...choices.map((choice) => {
				const guide = comfyModel(choice.value)?.guide;
				return {
					value: choice.value,
					label: `${choice.label} (ComfyUI)`,
					oninfo: guide && (() => showGuide(choice.label, guide))
				};
			})];
		});
		const pickedGuide = derived(() => {
			const picked = comfyModel(model);
			return picked?.guide ? {
				label: picked.label,
				guide: picked.guide
			} : null;
		});
		let guideShown = null;
		let guideOpen = false;
		function showGuide(label, guide) {
			guideShown = {
				label,
				guide
			};
			guideOpen = true;
		}
		const loraAlias = (file) => loraAliases[fileBaseName(file)] || void 0;
		const loraLabel = (file) => loraAlias(file) ?? loraName(fileBaseName(file));
		let loraSearch = "";
		let loraOrder = [];
		const usedAt = (file) => loraLastUsed[fileBaseName(file)] ?? 0;
		const seenAt = (file) => loraFirstSeen[fileBaseName(file)] ?? 0;
		const orderLoras = () => {
			const recent = comfyOptions.loras.toSorted((first, second) => usedAt(second) - usedAt(first) || seenAt(second) - seenAt(first) || loraLabel(first).localeCompare(loraLabel(second)));
			loraOrder = [.../* @__PURE__ */ new Set([...loras.map((lora) => lora.file), ...recent])];
		};
		const loraOptions = derived(() => {
			const search = loraSearch.trim().toLowerCase();
			const listed = /* @__PURE__ */ new Set([...loras.map((lora) => lora.file), ...comfyOptions.loras]);
			return [.../* @__PURE__ */ new Set([...loraOrder.filter((file) => listed.has(file)), ...listed])].map((file) => ({
				file,
				name: loraName(fileBaseName(file)),
				label: loraLabel(file)
			})).filter((option) => option.name.toLowerCase().includes(search) || option.label.toLowerCase().includes(search));
		});
		const loraSummary = derived(() => loras.map((lora) => loraAlias(lora.file) ?? loraName(fileBaseName(lora.file)).split(/[-_\s]+/).find(Boolean) ?? lora.file).join(", ") || "No LoRA");
		const touch = matchMedia("(pointer: coarse)").matches;
		let loraPopoverOpen = false;
		let loraDialogOpen = false;
		let askingComfy = false;
		const loraListStatus = derived(() => comfyOptions.loras.length ? null : askingComfy ? "Asking ComfyUI for its LoRAs…" : comfyOptions.error ? `ComfyUI didn't list its LoRAs: ${comfyOptions.error}` : comfyOptions.server ? "ComfyUI has no LoRAs" : "No ComfyUI server is reachable");
		function setLorasOpen(open) {
			if (open) {
				orderLoras();
				askingComfy = true;
				refreshComfyOptions().finally(() => askingComfy = false);
			}
			if (!touch) loraPopoverOpen = open;
			else if (open) loraDialogOpen = true;
		}
		let aliasFile = null;
		let aliasOpen = false;
		let aliasInput = "";
		function startAlias(file) {
			aliasFile = file;
			aliasInput = loraAlias(file) ?? "";
			aliasOpen = true;
		}
		function toggleLora(file) {
			const picked = loras.some((lora) => lora.file === file);
			onloraschange(picked ? loras.filter((lora) => lora.file !== file) : [...loras, {
				file,
				strength: loraStrengths[file] ?? 1
			}]);
		}
		function setStrength(lora, strength) {
			if (typeof strength !== "number" || Number.isNaN(strength)) return;
			loraStrengths[lora.file] = strength;
			onloraschange(loras.map((each) => each === lora ? {
				...lora,
				strength
			} : each));
		}
		function loraList($$renderer, listClass) {
			Input($$renderer, {
				class: "h-8",
				name: "loraSearch",
				autocomplete: "off",
				placeholder: "Search LoRAs",
				get value() {
					return loraSearch;
				},
				set value($$value) {
					loraSearch = $$value;
					$$settled = false;
				}
			});
			$$renderer.push(`<!----> <div${attr_class(clsx(["flex flex-col gap-1 overflow-y-auto", listClass]))}><!--[-->`);
			const each_array = ensure_array_like(loraOptions());
			for (let $$index = 0, $$length = each_array.length; $$index < $$length; $$index++) {
				let option = each_array[$$index];
				const picked = loras.find((lora) => lora.file === option.file);
				if (Context_menu) {
					$$renderer.push("<!--[-->");
					Context_menu($$renderer, {
						children: ($$renderer) => {
							{
								function child($$renderer, { props }) {
									$$renderer.push(`<label${attributes({
										...props,
										class: "flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm select-none [-webkit-touch-callout:none] hover:bg-muted"
									})}>`);
									Checkbox($$renderer, {
										checked: !!picked,
										onCheckedChange: () => toggleLora(option.file)
									});
									$$renderer.push(`<!----> <span class="min-w-0 flex-1 truncate"${attr("title", option.name)}>${escape_html(option.label)}</span> `);
									if (picked) {
										$$renderer.push("<!--[0-->");
										var bind_get = () => picked.strength;
										var bind_set = (strength) => setStrength(picked, strength);
										Input($$renderer, {
											class: "h-7 w-16 shrink-0 px-1.5 text-center",
											type: "number",
											name: "loraStrength",
											"aria-label": `${stringify(option.label)} strength`,
											min: "0",
											max: "2",
											step: "0.05",
											get value() {
												return bind_get();
											},
											set value($$value) {
												bind_set($$value);
											}
										});
									} else $$renderer.push("<!--[-1-->");
									$$renderer.push(`<!--]--></label>`);
								}
								if (Context_menu_trigger) {
									$$renderer.push("<!--[-->");
									Context_menu_trigger($$renderer, {
										child,
										$$slots: { child: true }
									});
									$$renderer.push("<!--]-->");
								} else {
									$$renderer.push("<!--[!-->");
									$$renderer.push("<!--]-->");
								}
							}
							$$renderer.push(` `);
							if (Context_menu_content) {
								$$renderer.push("<!--[-->");
								Context_menu_content($$renderer, {
									class: "min-w-44",
									children: ($$renderer) => {
										if (Context_menu_item) {
											$$renderer.push("<!--[-->");
											Context_menu_item($$renderer, {
												onSelect: () => startAlias(option.file),
												children: ($$renderer) => {
													$$renderer.push(`<!---->✏️ Set alias`);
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
						},
						$$slots: { default: true }
					});
					$$renderer.push("<!--]-->");
				} else {
					$$renderer.push("<!--[!-->");
					$$renderer.push("<!--]-->");
				}
			}
			$$renderer.push(`<!--]--> `);
			if (loraListStatus() || !loraOptions().length) $$renderer.push(`<!--[0--><span class="px-2 py-1.5 text-sm opacity-60">${escape_html(loraListStatus() ?? "No LoRA matches")}</span>`);
			else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--></div>`);
		}
		let $$settled = true;
		let $$inner_renderer;
		function $$render_inner($$renderer) {
			$$renderer.push(`<div class="flex items-center gap-1">`);
			SelectMenu($$renderer, {
				value: model,
				options: modelOptions(),
				class: "flex-1",
				onchange: onmodelchange,
				onopen: refreshComfyOptions
			});
			$$renderer.push(`<!----> `);
			if (pickedGuide()) {
				$$renderer.push("<!--[0-->");
				const guide = pickedGuide();
				Button($$renderer, {
					variant: "outline",
					size: "icon-sm",
					title: `About ${stringify(guide.label)}`,
					onclick: () => showGuide(guide.label, guide.guide),
					children: ($$renderer) => {
						Info($$renderer, { class: "size-4" });
					},
					$$slots: { default: true }
				});
			} else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--> `);
			if (comfy()) {
				$$renderer.push("<!--[0-->");
				var bind_get_1 = () => loraPopoverOpen;
				var bind_set_1 = setLorasOpen;
				if (Popover) {
					$$renderer.push("<!--[-->");
					Popover($$renderer, {
						get open() {
							return bind_get_1();
						},
						set open($$value) {
							bind_set_1($$value);
						},
						children: ($$renderer) => {
							if (Popover_trigger) {
								$$renderer.push("<!--[-->");
								Popover_trigger($$renderer, {
									class: cn(buttonVariants({
										variant: "outline",
										size: "sm"
									}), "min-w-0 flex-1 justify-between"),
									title: loras.map((lora) => `${loraLabel(lora.file)} · ${lora.strength}`).join("\n") || "LoRA",
									children: ($$renderer) => {
										$$renderer.push(`<span class="truncate">${escape_html(loraSummary())}</span> ▾`);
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
									class: "flex w-72 flex-col gap-1 p-2",
									trapFocus: false,
									children: ($$renderer) => {
										loraList($$renderer, "max-h-72");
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
				if (touch) {
					$$renderer.push("<!--[0-->");
					Dialog($$renderer, {
						title: "LoRAs",
						menu: true,
						get open() {
							return loraDialogOpen;
						},
						set open($$value) {
							loraDialogOpen = $$value;
							$$settled = false;
						},
						children: ($$renderer) => {
							loraList($$renderer, "max-h-[60dvh]");
						},
						$$slots: { default: true }
					});
				} else $$renderer.push("<!--[-1-->");
				$$renderer.push(`<!--]-->`);
			} else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--> `);
			if (hasEffort()) {
				$$renderer.push("<!--[0-->");
				Button($$renderer, {
					variant: "outline",
					size: "sm",
					title: "Effort",
					onclick: () => effort = effort === "high" ? "medium" : "high",
					children: ($$renderer) => {
						$$renderer.push(`<!---->${escape_html(effort === "high" ? "🔥 High" : "🌙 Medium")}`);
					},
					$$slots: { default: true }
				});
			} else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--> `);
			if (!comfy()) {
				$$renderer.push("<!--[0-->");
				Button($$renderer, {
					variant: "outline",
					size: "sm",
					title: "Mode",
					onclick: () => mode = mode === "anime" ? "furry" : "anime",
					children: ($$renderer) => {
						$$renderer.push(`<!---->${escape_html(MODES[mode].label)}`);
					},
					$$slots: { default: true }
				});
			} else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--></div> `);
			Dialog($$renderer, {
				title: `ⓘ ${stringify(guideShown?.label ?? "Model")}`,
				focusesField: false,
				get open() {
					return guideOpen;
				},
				set open($$value) {
					guideOpen = $$value;
					$$settled = false;
				},
				children: ($$renderer) => {
					if (guideShown) {
						$$renderer.push(`<!--[0--><div class="flex max-h-[60dvh] flex-col gap-2 overflow-y-auto text-sm"><span class="font-medium">Prompting</span> <ul class="list-disc pl-5 opacity-80"><!--[-->`);
						const each_array_1 = ensure_array_like(guideShown.guide.tips);
						for (let $$index_1 = 0, $$length = each_array_1.length; $$index_1 < $$length; $$index_1++) {
							let tip = each_array_1[$$index_1];
							$$renderer.push(`<li>${escape_html(tip)}</li>`);
						}
						$$renderer.push(`<!--]--></ul> <span class="font-medium">Settings</span> <ul class="list-disc pl-5 opacity-80"><!--[-->`);
						const each_array_2 = ensure_array_like(guideShown.guide.settings);
						for (let $$index_2 = 0, $$length = each_array_2.length; $$index_2 < $$length; $$index_2++) {
							let setting = each_array_2[$$index_2];
							$$renderer.push(`<li>${escape_html(setting)}</li>`);
						}
						$$renderer.push(`<!--]--></ul></div> `);
						Button($$renderer, {
							variant: "outline",
							onclick: () => openUrl(guideShown.guide.link),
							children: ($$renderer) => {
								$$renderer.push(`<!---->🔗 Model card`);
							},
							$$slots: { default: true }
						});
						$$renderer.push(`<!---->`);
					} else $$renderer.push("<!--[-1-->");
					$$renderer.push(`<!--]-->`);
				},
				$$slots: { default: true }
			});
			$$renderer.push(`<!----> `);
			Dialog($$renderer, {
				title: `✏️ Alias for ${stringify(aliasFile ? loraName(fileBaseName(aliasFile)) : "LoRA")}`,
				get open() {
					return aliasOpen;
				},
				set open($$value) {
					aliasOpen = $$value;
					$$settled = false;
				},
				children: ($$renderer) => {
					$$renderer.push(`<form class="flex flex-col gap-3">`);
					Input($$renderer, {
						class: "w-full",
						name: "loraAlias",
						autocomplete: "off",
						placeholder: "Empty uses the file name",
						get value() {
							return aliasInput;
						},
						set value($$value) {
							aliasInput = $$value;
							$$settled = false;
						}
					});
					$$renderer.push(`<!----> `);
					Button($$renderer, {
						type: "submit",
						children: ($$renderer) => {
							$$renderer.push(`<!---->Save`);
						},
						$$slots: { default: true }
					});
					$$renderer.push(`<!----></form>`);
				},
				$$slots: { default: true }
			});
			$$renderer.push(`<!---->`);
		}
		do {
			$$settled = true;
			$$inner_renderer = $$renderer.copy();
			$$render_inner($$inner_renderer);
		} while (!$$settled);
		$$renderer.subsume($$inner_renderer);
		bind_props($$props, {
			effort,
			mode
		});
	});
}
// src/lib/components/PresetMenus.svelte
function PresetMenus($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { model, quality = void 0, ucPreset = void 0 } = $$props;
		const qualityOptions = derived(() => qualityPresets(model));
		const ucOptions = derived(() => ucPresets(model));
		const currentQuality = derived(() => findPreset(qualityOptions(), quality));
		const currentUc = derived(() => findPreset(ucOptions(), ucPreset));
		let $$settled = true;
		let $$inner_renderer;
		function $$render_inner($$renderer) {
			var bind_get = () => currentQuality()?.id ?? quality;
			var bind_set = (id) => quality = id;
			var bind_get_1 = () => currentUc()?.id ?? ucPreset;
			var bind_set_1 = (id) => ucPreset = id;
			SelectMenu($$renderer, {
				get value() {
					return bind_get();
				},
				set value($$value) {
					bind_set($$value);
				},
				options: qualityOptions().map((preset) => ({
					value: preset.id,
					label: `Quality: ${preset.label}`
				})),
				class: "max-w-40",
				minimal: true,
				title: currentQuality()?.tags || "No quality tags"
			});
			$$renderer.push(`<!----> `);
			SelectMenu($$renderer, {
				get value() {
					return bind_get_1();
				},
				set value($$value) {
					bind_set_1($$value);
				},
				options: ucOptions().map((preset) => ({
					value: preset.id,
					label: `UC: ${preset.label}`
				})),
				class: "max-w-40",
				minimal: true,
				title: currentUc()?.tags || "No UC preset tags"
			});
			$$renderer.push(`<!---->`);
		}
		do {
			$$settled = true;
			$$inner_renderer = $$renderer.copy();
			$$render_inner($$inner_renderer);
		} while (!$$settled);
		$$renderer.subsume($$inner_renderer);
		bind_props($$props, {
			quality,
			ucPreset
		});
	});
}
export { imageUrl as A, toggleFavourite as B, galleryView as C, refreshHistory as D, loadMoreHistory as E, countImages as F, Menu_item as G, usePrompt as H, deleteImageRows as I, MenuMenuState as J, DropdownMenuTriggerState as K, selectedEntries as L, account as M, refreshAccount as N, sortGalleryBy as O, GALLERY_SORTS as P, selectedImages as R, galleryQuery as S, historySelection as T, Badge as U, registerMainPage as V, Switch as W, MenuRootState as Y, Context_menu_content as _, ImageIcons as a, gallery as b, savedImageActions as c, GenerationSettings as d, SliderField as f, Context_menu_item as g, Context_menu_trigger as h, ZoomableImage as i, saveImage as j, copyImage as k, clearReference as l, Context_menu as m, ModelBar as n, ImageMenu as o, SeedField as p, MenuContentState as q, ResolutionPicker as r, referenceActions as s, PresetMenus as t, referenceImages as u, addNewestHistory as v, history as w, galleryFilter as x, deleteImages as y, setFavourite as z };
