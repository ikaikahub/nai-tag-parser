import { C as attr, E as escape_html, I as snapshot, U as run, _ as spread_props, c as attr_class, d as await_block, f as bind_props, g as props_id, h as ensure_array_like, l as attr_style, o as tick, p as derived, u as attributes, v as stringify, w as clsx } from "./internal.js";
import { $ as fromStored, $t as bareTag, Bt as fileBaseName, C as MODELS, E as anlasCost, Et as maxSamples, Fr as MediaQuery, Gn as createId, H as withDropdownLoras, I as comfyOptions, Jn as AnimationsComplete, Kt as characterTags, Lt as animaChoices, Mr as IsMounted, Nr as watch, Nt as settings, O as resolveModel, P as anyComfyServerReachable, Pr as Context, Q as characterCount, R as comfyUnavailable, Rn as debounce, Rr as mergeProps, Rt as animaModel, S as MEDIUM_PARAMS, T as SAMPLERS, Tr as DOMContext, U as withoutTurboLora, Un as resolveDirProp, Ur as boxWith, Vt as loraName, Zt as parsePrompt, _ as GenerationProgress, an as parseTags, at as removeOverlay, b as formatSeconds, bt as setupFor, d as runGeneration, ft as generationSettings, hn as cn, i as Spinner, it as prepareOverlayItems, jt as comfyAddresses, lt as toStored, n as BaseSidebar, nt as overlayStore, o as comfyPasses, ot as saveSuggestion, p as timingModel, pn as Button, pt as isTurboModel, qr as simpleBox, r as CollapseTab, rt as overlaySuggestions, st as setOverlayText, v as estimateGenerationSeconds, vt as prompt, wr as attachRef, xt as switchModel, yr as createBitsAttrs, yt as resetModelSettings, z as handleUnreachable, zt as comfyModel } from "./check.js";
import { A as imageUrl, B as toggleFavourite, E as loadMoreHistory, M as account, N as refreshAccount, T as historySelection, U as Badge, _ as Context_menu_content, a as ImageIcons, c as savedImageActions, d as GenerationSettings, f as SliderField, g as Context_menu_item, h as Context_menu_trigger, i as ZoomableImage, j as saveImage, k as copyImage, l as clearReference, m as Context_menu, n as ModelBar, o as ImageMenu, r as ResolutionPicker, t as PresetMenus, u as referenceImages, v as addNewestHistory, w as history, y as deleteImages } from "./PresetMenus.js";
import { a as Dialog, n as PromptEditor } from "./SelectMenu.js";
import { o as Input, s as SvelteResizeObserver } from "./checkbox.js";
import "./state.js";
import "@tauri-apps/api/event";
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/bits/utilities/presence-layer/presence.svelte.js
var Presence = class {
	opts;
	present;
	#afterAnimations;
	#isPresent = false;
	#hasMounted = false;
	#transitionStatus = void 0;
	#transitionFrame = null;
	constructor(opts) {
		this.opts = opts;
		this.present = this.opts.open;
		this.#isPresent = opts.open.current;
		this.#afterAnimations = new AnimationsComplete({
			ref: this.opts.ref,
			afterTick: this.opts.open
		});
		watch(() => this.present.current, (isOpen) => {
			if (!this.#hasMounted) {
				this.#hasMounted = true;
				return;
			}
			this.#clearTransitionFrame();
			if (isOpen) this.#isPresent = true;
			this.#transitionStatus = isOpen ? "starting" : "ending";
			if (isOpen) this.#transitionFrame = window.requestAnimationFrame(() => {
				this.#transitionFrame = null;
				if (this.present.current) this.#transitionStatus = void 0;
			});
			this.#afterAnimations.run(() => {
				if (isOpen !== this.present.current) return;
				if (!isOpen) this.#isPresent = false;
				this.#transitionStatus = void 0;
			});
		});
	}
	#_isPresent = derived(() => {
		return this.#isPresent;
	});
	get isPresent() {
		return this.#_isPresent();
	}
	set isPresent($$value) {
		return this.#_isPresent($$value);
	}
	get transitionStatus() {
		return this.#transitionStatus;
	}
	#clearTransitionFrame() {
		if (this.#transitionFrame === null) return;
		window.cancelAnimationFrame(this.#transitionFrame);
		this.#transitionFrame = null;
	}
};
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/bits/utilities/presence-layer/presence-layer.svelte
function Presence_layer($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { open, forceMount, presence, ref } = $$props;
		const presenceState = new Presence({
			open: boxWith(() => open),
			ref: run(() => ref)
		});
		if (forceMount || open || presenceState.isPresent) {
			$$renderer.push("<!--[0-->");
			presence?.($$renderer, {
				present: presenceState.isPresent,
				transitionStatus: presenceState.transitionStatus
			});
			$$renderer.push(`<!---->`);
		} else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]-->`);
	});
}
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/internal/clamp.js
/**
* Clamps a number between a minimum and maximum value.
*/
function clamp(n, min, max) {
	return Math.min(max, Math.max(min, n));
}
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/internal/state-machine.js
var StateMachine = class {
	state;
	#machine;
	constructor(initialState, machine) {
		this.state = simpleBox(initialState);
		this.#machine = machine;
		this.dispatch = this.dispatch.bind(this);
	}
	#reducer(event) {
		return this.#machine[this.state.current][event] ?? this.state.current;
	}
	dispatch(event) {
		this.state.current = this.#reducer(event);
	}
};
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/bits/scroll-area/scroll-area.svelte.js
var scrollAreaAttrs = createBitsAttrs({
	component: "scroll-area",
	parts: [
		"root",
		"viewport",
		"corner",
		"thumb",
		"scrollbar"
	]
});
var ScrollAreaRootContext = new Context("ScrollArea.Root");
var ScrollAreaScrollbarContext = new Context("ScrollArea.Scrollbar");
var ScrollAreaScrollbarVisibleContext = new Context("ScrollArea.ScrollbarVisible");
var ScrollAreaScrollbarAxisContext = new Context("ScrollArea.ScrollbarAxis");
var ScrollAreaScrollbarSharedContext = new Context("ScrollArea.ScrollbarShared");
var ScrollAreaRootState = class ScrollAreaRootState {
	static create(opts) {
		return ScrollAreaRootContext.set(new ScrollAreaRootState(opts));
	}
	opts;
	attachment;
	scrollAreaNode = null;
	viewportNode = null;
	contentNode = null;
	scrollbarXNode = null;
	scrollbarYNode = null;
	cornerWidth = 0;
	cornerHeight = 0;
	scrollbarXEnabled = false;
	scrollbarYEnabled = false;
	domContext;
	constructor(opts) {
		this.opts = opts;
		this.attachment = attachRef(opts.ref, (v) => this.scrollAreaNode = v);
		this.domContext = new DOMContext(opts.ref);
	}
	#props = derived(() => ({
		id: this.opts.id.current,
		dir: this.opts.dir.current,
		style: {
			position: "relative",
			"--bits-scroll-area-corner-height": `${this.cornerHeight}px`,
			"--bits-scroll-area-corner-width": `${this.cornerWidth}px`
		},
		[scrollAreaAttrs.root]: "",
		...this.attachment
	}));
	get props() {
		return this.#props();
	}
	set props($$value) {
		return this.#props($$value);
	}
};
var ScrollAreaViewportState = class ScrollAreaViewportState {
	static create(opts) {
		return new ScrollAreaViewportState(opts, ScrollAreaRootContext.get());
	}
	opts;
	root;
	attachment;
	#contentRef = simpleBox(null);
	contentAttachment = attachRef(this.#contentRef, (v) => this.root.contentNode = v);
	constructor(opts, root) {
		this.opts = opts;
		this.root = root;
		this.attachment = attachRef(opts.ref, (v) => this.root.viewportNode = v);
	}
	#props = derived(() => ({
		id: this.opts.id.current,
		style: {
			overflowX: this.root.scrollbarXEnabled ? "scroll" : "hidden",
			overflowY: this.root.scrollbarYEnabled ? "scroll" : "hidden"
		},
		[scrollAreaAttrs.viewport]: "",
		...this.attachment
	}));
	get props() {
		return this.#props();
	}
	set props($$value) {
		return this.#props($$value);
	}
	#contentProps = derived(() => ({
		id: `${this.opts.id.current}-content`,
		"data-scroll-area-content": "",
		style: { minWidth: this.root.scrollbarXEnabled ? "fit-content" : void 0 },
		...this.contentAttachment
	}));
	get contentProps() {
		return this.#contentProps();
	}
	set contentProps($$value) {
		return this.#contentProps($$value);
	}
};
var ScrollAreaScrollbarState = class ScrollAreaScrollbarState {
	static create(opts) {
		return ScrollAreaScrollbarContext.set(new ScrollAreaScrollbarState(opts, ScrollAreaRootContext.get()));
	}
	opts;
	root;
	#isHorizontal = derived(() => this.opts.orientation.current === "horizontal");
	get isHorizontal() {
		return this.#isHorizontal();
	}
	set isHorizontal($$value) {
		return this.#isHorizontal($$value);
	}
	hasThumb = false;
	constructor(opts, root) {
		this.opts = opts;
		this.root = root;
		watch(() => this.isHorizontal, (isHorizontal) => {
			if (isHorizontal) {
				this.root.scrollbarXEnabled = true;
				return () => {
					this.root.scrollbarXEnabled = false;
				};
			} else {
				this.root.scrollbarYEnabled = true;
				return () => {
					this.root.scrollbarYEnabled = false;
				};
			}
		});
	}
};
var ScrollAreaScrollbarHoverState = class ScrollAreaScrollbarHoverState {
	static create() {
		return new ScrollAreaScrollbarHoverState(ScrollAreaScrollbarContext.get());
	}
	scrollbar;
	root;
	isVisible = false;
	constructor(scrollbar) {
		this.scrollbar = scrollbar;
		this.root = scrollbar.root;
	}
	#props = derived(() => ({ "data-state": this.isVisible ? "visible" : "hidden" }));
	get props() {
		return this.#props();
	}
	set props($$value) {
		return this.#props($$value);
	}
};
var ScrollAreaScrollbarScrollState = class ScrollAreaScrollbarScrollState {
	static create() {
		return new ScrollAreaScrollbarScrollState(ScrollAreaScrollbarContext.get());
	}
	scrollbar;
	root;
	machine = new StateMachine("hidden", {
		hidden: { SCROLL: "scrolling" },
		scrolling: {
			SCROLL_END: "idle",
			POINTER_ENTER: "interacting"
		},
		interacting: {
			SCROLL: "interacting",
			POINTER_LEAVE: "idle"
		},
		idle: {
			HIDE: "hidden",
			SCROLL: "scrolling",
			POINTER_ENTER: "interacting"
		}
	});
	#isHidden = derived(() => this.machine.state.current === "hidden");
	get isHidden() {
		return this.#isHidden();
	}
	set isHidden($$value) {
		return this.#isHidden($$value);
	}
	constructor(scrollbar) {
		this.scrollbar = scrollbar;
		this.root = scrollbar.root;
		debounce(() => this.machine.dispatch("SCROLL_END"), 100);
		this.onpointerenter = this.onpointerenter.bind(this);
		this.onpointerleave = this.onpointerleave.bind(this);
	}
	onpointerenter(_) {
		this.machine.dispatch("POINTER_ENTER");
	}
	onpointerleave(_) {
		this.machine.dispatch("POINTER_LEAVE");
	}
	#props = derived(() => ({
		"data-state": this.machine.state.current === "hidden" ? "hidden" : "visible",
		onpointerenter: this.onpointerenter,
		onpointerleave: this.onpointerleave
	}));
	get props() {
		return this.#props();
	}
	set props($$value) {
		return this.#props($$value);
	}
};
var ScrollAreaScrollbarAutoState = class ScrollAreaScrollbarAutoState {
	static create() {
		return new ScrollAreaScrollbarAutoState(ScrollAreaScrollbarContext.get());
	}
	scrollbar;
	root;
	isVisible = false;
	constructor(scrollbar) {
		this.scrollbar = scrollbar;
		this.root = scrollbar.root;
		let isOverflowing = false;
		const measure = () => {
			const viewportNode = this.root.viewportNode;
			if (!viewportNode) return;
			isOverflowing = this.scrollbar.isHorizontal ? viewportNode.offsetWidth < viewportNode.scrollWidth : viewportNode.offsetHeight < viewportNode.scrollHeight;
		};
		const handleResize = () => {
			this.isVisible = isOverflowing;
		};
		new SvelteResizeObserver(() => this.root.viewportNode, handleResize, measure);
		new SvelteResizeObserver(() => this.root.contentNode, handleResize, measure);
	}
	#props = derived(() => ({ "data-state": this.isVisible ? "visible" : "hidden" }));
	get props() {
		return this.#props();
	}
	set props($$value) {
		return this.#props($$value);
	}
};
var ScrollAreaScrollbarVisibleState = class ScrollAreaScrollbarVisibleState {
	static create() {
		return ScrollAreaScrollbarVisibleContext.set(new ScrollAreaScrollbarVisibleState(ScrollAreaScrollbarContext.get()));
	}
	scrollbar;
	root;
	thumbNode = null;
	pointerOffset = 0;
	sizes = {
		content: 0,
		viewport: 0,
		scrollbar: {
			size: 0,
			paddingStart: 0,
			paddingEnd: 0
		}
	};
	#thumbRatio = derived(() => getThumbRatio(this.sizes.viewport, this.sizes.content));
	get thumbRatio() {
		return this.#thumbRatio();
	}
	set thumbRatio($$value) {
		return this.#thumbRatio($$value);
	}
	#hasThumb = derived(() => Boolean(this.thumbRatio > 0 && this.thumbRatio < 1));
	get hasThumb() {
		return this.#hasThumb();
	}
	set hasThumb($$value) {
		return this.#hasThumb($$value);
	}
	prevTransformStyle = "";
	constructor(scrollbar) {
		this.scrollbar = scrollbar;
		this.root = scrollbar.root;
	}
	setSizes(sizes) {
		this.sizes = sizes;
	}
	getScrollPosition(pointerPos, dir) {
		return getScrollPositionFromPointer({
			pointerPos,
			pointerOffset: this.pointerOffset,
			sizes: this.sizes,
			dir
		});
	}
	onThumbPointerUp() {
		this.pointerOffset = 0;
	}
	onThumbPointerDown(pointerPos) {
		this.pointerOffset = pointerPos;
	}
	xOnThumbPositionChange() {
		if (!(this.root.viewportNode && this.thumbNode)) return;
		const scrollPos = this.root.viewportNode.scrollLeft;
		const transformStyle = `translate3d(${getThumbOffsetFromScroll({
			scrollPos,
			sizes: this.sizes,
			dir: this.root.opts.dir.current
		})}px, 0, 0)`;
		this.thumbNode.style.transform = transformStyle;
		this.prevTransformStyle = transformStyle;
	}
	xOnWheelScroll(scrollPos) {
		if (!this.root.viewportNode) return;
		this.root.viewportNode.scrollLeft = scrollPos;
	}
	xOnDragScroll(pointerPos) {
		if (!this.root.viewportNode) return;
		this.root.viewportNode.scrollLeft = this.getScrollPosition(pointerPos, this.root.opts.dir.current);
	}
	yOnThumbPositionChange() {
		if (!(this.root.viewportNode && this.thumbNode)) return;
		const scrollPos = this.root.viewportNode.scrollTop;
		const transformStyle = `translate3d(0, ${getThumbOffsetFromScroll({
			scrollPos,
			sizes: this.sizes
		})}px, 0)`;
		this.thumbNode.style.transform = transformStyle;
		this.prevTransformStyle = transformStyle;
	}
	yOnWheelScroll(scrollPos) {
		if (!this.root.viewportNode) return;
		this.root.viewportNode.scrollTop = scrollPos;
	}
	yOnDragScroll(pointerPos) {
		if (!this.root.viewportNode) return;
		this.root.viewportNode.scrollTop = this.getScrollPosition(pointerPos, this.root.opts.dir.current);
	}
};
var ScrollAreaScrollbarXState = class ScrollAreaScrollbarXState {
	static create(opts) {
		return ScrollAreaScrollbarAxisContext.set(new ScrollAreaScrollbarXState(opts, ScrollAreaScrollbarVisibleContext.get()));
	}
	opts;
	scrollbarVis;
	root;
	scrollbar;
	attachment;
	computedStyle;
	constructor(opts, scrollbarVis) {
		this.opts = opts;
		this.scrollbarVis = scrollbarVis;
		this.root = scrollbarVis.root;
		this.scrollbar = scrollbarVis.scrollbar;
		this.attachment = attachRef(this.scrollbar.opts.ref, (v) => this.root.scrollbarXNode = v);
	}
	onThumbPointerDown = (pointerPos) => {
		this.scrollbarVis.onThumbPointerDown(pointerPos.x);
	};
	onDragScroll = (pointerPos) => {
		this.scrollbarVis.xOnDragScroll(pointerPos.x);
	};
	onThumbPointerUp = () => {
		this.scrollbarVis.onThumbPointerUp();
	};
	onThumbPositionChange = () => {
		this.scrollbarVis.xOnThumbPositionChange();
	};
	onWheelScroll = (e, maxScrollPos) => {
		if (!this.root.viewportNode) return;
		const scrollPos = this.root.viewportNode.scrollLeft + e.deltaX;
		this.scrollbarVis.xOnWheelScroll(scrollPos);
		if (isScrollingWithinScrollbarBounds(scrollPos, maxScrollPos)) e.preventDefault();
	};
	onResize = () => {
		if (!(this.scrollbar.opts.ref.current && this.root.viewportNode && this.computedStyle)) return;
		this.scrollbarVis.setSizes({
			content: this.root.viewportNode.scrollWidth,
			viewport: this.root.viewportNode.offsetWidth,
			scrollbar: {
				size: this.scrollbar.opts.ref.current.clientWidth,
				paddingStart: toInt(this.computedStyle.paddingLeft),
				paddingEnd: toInt(this.computedStyle.paddingRight)
			}
		});
	};
	#thumbSize = derived(() => {
		return getThumbSize(this.scrollbarVis.sizes);
	});
	get thumbSize() {
		return this.#thumbSize();
	}
	set thumbSize($$value) {
		return this.#thumbSize($$value);
	}
	#props = derived(() => ({
		id: this.scrollbar.opts.id.current,
		"data-orientation": "horizontal",
		style: {
			bottom: 0,
			left: this.root.opts.dir.current === "rtl" ? "var(--bits-scroll-area-corner-width)" : 0,
			right: this.root.opts.dir.current === "ltr" ? "var(--bits-scroll-area-corner-width)" : 0,
			"--bits-scroll-area-thumb-width": `${this.thumbSize}px`
		},
		...this.attachment
	}));
	get props() {
		return this.#props();
	}
	set props($$value) {
		return this.#props($$value);
	}
};
var ScrollAreaScrollbarYState = class ScrollAreaScrollbarYState {
	static create(opts) {
		return ScrollAreaScrollbarAxisContext.set(new ScrollAreaScrollbarYState(opts, ScrollAreaScrollbarVisibleContext.get()));
	}
	opts;
	scrollbarVis;
	root;
	scrollbar;
	attachment;
	computedStyle;
	constructor(opts, scrollbarVis) {
		this.opts = opts;
		this.scrollbarVis = scrollbarVis;
		this.root = scrollbarVis.root;
		this.scrollbar = scrollbarVis.scrollbar;
		this.attachment = attachRef(this.scrollbar.opts.ref, (v) => this.root.scrollbarYNode = v);
		this.onThumbPointerDown = this.onThumbPointerDown.bind(this);
		this.onDragScroll = this.onDragScroll.bind(this);
		this.onThumbPointerUp = this.onThumbPointerUp.bind(this);
		this.onThumbPositionChange = this.onThumbPositionChange.bind(this);
		this.onWheelScroll = this.onWheelScroll.bind(this);
		this.onResize = this.onResize.bind(this);
	}
	onThumbPointerDown(pointerPos) {
		this.scrollbarVis.onThumbPointerDown(pointerPos.y);
	}
	onDragScroll(pointerPos) {
		this.scrollbarVis.yOnDragScroll(pointerPos.y);
	}
	onThumbPointerUp() {
		this.scrollbarVis.onThumbPointerUp();
	}
	onThumbPositionChange() {
		this.scrollbarVis.yOnThumbPositionChange();
	}
	onWheelScroll(e, maxScrollPos) {
		if (!this.root.viewportNode) return;
		const scrollPos = this.root.viewportNode.scrollTop + e.deltaY;
		this.scrollbarVis.yOnWheelScroll(scrollPos);
		if (isScrollingWithinScrollbarBounds(scrollPos, maxScrollPos)) e.preventDefault();
	}
	onResize() {
		if (!(this.scrollbar.opts.ref.current && this.root.viewportNode && this.computedStyle)) return;
		this.scrollbarVis.setSizes({
			content: this.root.viewportNode.scrollHeight,
			viewport: this.root.viewportNode.offsetHeight,
			scrollbar: {
				size: this.scrollbar.opts.ref.current.clientHeight,
				paddingStart: toInt(this.computedStyle.paddingTop),
				paddingEnd: toInt(this.computedStyle.paddingBottom)
			}
		});
	}
	#thumbSize = derived(() => {
		return getThumbSize(this.scrollbarVis.sizes);
	});
	get thumbSize() {
		return this.#thumbSize();
	}
	set thumbSize($$value) {
		return this.#thumbSize($$value);
	}
	#props = derived(() => ({
		id: this.scrollbar.opts.id.current,
		"data-orientation": "vertical",
		style: {
			top: 0,
			right: this.root.opts.dir.current === "ltr" ? 0 : void 0,
			left: this.root.opts.dir.current === "rtl" ? 0 : void 0,
			bottom: "var(--bits-scroll-area-corner-height)",
			"--bits-scroll-area-thumb-height": `${this.thumbSize}px`
		},
		...this.attachment
	}));
	get props() {
		return this.#props();
	}
	set props($$value) {
		return this.#props($$value);
	}
};
var ScrollAreaScrollbarSharedState = class ScrollAreaScrollbarSharedState {
	static create() {
		return ScrollAreaScrollbarSharedContext.set(new ScrollAreaScrollbarSharedState(ScrollAreaScrollbarAxisContext.get()));
	}
	scrollbarState;
	root;
	scrollbarVis;
	scrollbar;
	rect = null;
	prevWebkitUserSelect = "";
	handleResize;
	handleThumbPositionChange;
	handleWheelScroll;
	handleThumbPointerDown;
	handleThumbPointerUp;
	#maxScrollPos = derived(() => this.scrollbarVis.sizes.content - this.scrollbarVis.sizes.viewport);
	get maxScrollPos() {
		return this.#maxScrollPos();
	}
	set maxScrollPos($$value) {
		return this.#maxScrollPos($$value);
	}
	constructor(scrollbarState) {
		this.scrollbarState = scrollbarState;
		this.root = scrollbarState.root;
		this.scrollbarVis = scrollbarState.scrollbarVis;
		this.scrollbar = scrollbarState.scrollbarVis.scrollbar;
		this.handleResize = () => this.scrollbarState.onResize();
		this.handleThumbPositionChange = this.scrollbarState.onThumbPositionChange;
		this.handleWheelScroll = this.scrollbarState.onWheelScroll;
		this.handleThumbPointerDown = this.scrollbarState.onThumbPointerDown;
		this.handleThumbPointerUp = this.scrollbarState.onThumbPointerUp;
		new SvelteResizeObserver(() => this.scrollbar.opts.ref.current, this.handleResize);
		new SvelteResizeObserver(() => this.root.contentNode, this.handleResize);
		this.onpointerdown = this.onpointerdown.bind(this);
		this.onpointermove = this.onpointermove.bind(this);
		this.onpointerup = this.onpointerup.bind(this);
		this.onlostpointercapture = this.onlostpointercapture.bind(this);
	}
	handleDragScroll(e) {
		if (!this.rect) return;
		const x = e.clientX - this.rect.left;
		const y = e.clientY - this.rect.top;
		this.scrollbarState.onDragScroll({
			x,
			y
		});
	}
	#cleanupPointerState() {
		if (this.rect === null) return;
		this.root.domContext.getDocument().body.style.webkitUserSelect = this.prevWebkitUserSelect;
		if (this.root.viewportNode) this.root.viewportNode.style.scrollBehavior = "";
		this.rect = null;
	}
	onpointerdown(e) {
		if (e.button !== 0) return;
		e.target.setPointerCapture(e.pointerId);
		this.rect = this.scrollbar.opts.ref.current?.getBoundingClientRect() ?? null;
		this.prevWebkitUserSelect = this.root.domContext.getDocument().body.style.webkitUserSelect;
		this.root.domContext.getDocument().body.style.webkitUserSelect = "none";
		if (this.root.viewportNode) this.root.viewportNode.style.scrollBehavior = "auto";
		this.handleDragScroll(e);
	}
	onpointermove(e) {
		this.handleDragScroll(e);
	}
	onpointerup(e) {
		const target = e.target;
		if (target.hasPointerCapture(e.pointerId)) target.releasePointerCapture(e.pointerId);
		this.#cleanupPointerState();
	}
	onlostpointercapture(_) {
		this.#cleanupPointerState();
	}
	#props = derived(() => mergeProps({
		...this.scrollbarState.props,
		style: {
			position: "absolute",
			...this.scrollbarState.props.style
		},
		[scrollAreaAttrs.scrollbar]: "",
		onpointerdown: this.onpointerdown,
		onpointermove: this.onpointermove,
		onpointerup: this.onpointerup,
		onlostpointercapture: this.onlostpointercapture
	}));
	get props() {
		return this.#props();
	}
	set props($$value) {
		return this.#props($$value);
	}
};
var ScrollAreaThumbImplState = class ScrollAreaThumbImplState {
	static create(opts) {
		return new ScrollAreaThumbImplState(opts, ScrollAreaScrollbarSharedContext.get());
	}
	opts;
	scrollbarState;
	attachment;
	#root;
	#removeUnlinkedScrollListener;
	#stopUnlinkedScrollListener = () => {
		if (this.#removeUnlinkedScrollListener) {
			this.#removeUnlinkedScrollListener();
			this.#removeUnlinkedScrollListener = void 0;
		}
	};
	#debounceScrollEnd = debounce(this.#stopUnlinkedScrollListener, 100);
	constructor(opts, scrollbarState) {
		this.opts = opts;
		this.scrollbarState = scrollbarState;
		this.#root = scrollbarState.root;
		this.attachment = attachRef(this.opts.ref, (v) => this.scrollbarState.scrollbarVis.thumbNode = v);
		this.onpointerdowncapture = this.onpointerdowncapture.bind(this);
		this.onpointerup = this.onpointerup.bind(this);
	}
	onpointerdowncapture(e) {
		const thumb = e.target;
		if (!thumb) return;
		const thumbRect = thumb.getBoundingClientRect();
		const x = e.clientX - thumbRect.left;
		const y = e.clientY - thumbRect.top;
		this.scrollbarState.handleThumbPointerDown({
			x,
			y
		});
	}
	onpointerup(_) {
		this.scrollbarState.handleThumbPointerUp();
	}
	#props = derived(() => ({
		id: this.opts.id.current,
		"data-state": this.scrollbarState.scrollbarVis.hasThumb ? "visible" : "hidden",
		style: {
			width: "var(--bits-scroll-area-thumb-width)",
			height: "var(--bits-scroll-area-thumb-height)",
			transform: this.scrollbarState.scrollbarVis.prevTransformStyle
		},
		onpointerdowncapture: this.onpointerdowncapture,
		onpointerup: this.onpointerup,
		[scrollAreaAttrs.thumb]: "",
		...this.attachment
	}));
	get props() {
		return this.#props();
	}
	set props($$value) {
		return this.#props($$value);
	}
};
var ScrollAreaCornerImplState = class ScrollAreaCornerImplState {
	static create(opts) {
		return new ScrollAreaCornerImplState(opts, ScrollAreaRootContext.get());
	}
	opts;
	root;
	attachment;
	#width = 0;
	#height = 0;
	#hasSize = derived(() => Boolean(this.#width && this.#height));
	get hasSize() {
		return this.#hasSize();
	}
	set hasSize($$value) {
		return this.#hasSize($$value);
	}
	constructor(opts, root) {
		this.opts = opts;
		this.root = root;
		this.attachment = attachRef(this.opts.ref);
		new SvelteResizeObserver(() => this.root.scrollbarXNode, () => {
			const height = this.root.scrollbarXNode?.offsetHeight || 0;
			this.root.cornerHeight = height;
			this.#height = height;
		});
		new SvelteResizeObserver(() => this.root.scrollbarYNode, () => {
			const width = this.root.scrollbarYNode?.offsetWidth || 0;
			this.root.cornerWidth = width;
			this.#width = width;
		});
	}
	#props = derived(() => ({
		id: this.opts.id.current,
		style: {
			width: this.#width,
			height: this.#height,
			position: "absolute",
			right: this.root.opts.dir.current === "ltr" ? 0 : void 0,
			left: this.root.opts.dir.current === "rtl" ? 0 : void 0,
			bottom: 0
		},
		[scrollAreaAttrs.corner]: "",
		...this.attachment
	}));
	get props() {
		return this.#props();
	}
	set props($$value) {
		return this.#props($$value);
	}
};
function toInt(value) {
	return value ? Number.parseInt(value, 10) : 0;
}
function getThumbRatio(viewportSize, contentSize) {
	const ratio = viewportSize / contentSize;
	return Number.isNaN(ratio) ? 0 : ratio;
}
function getThumbSize(sizes) {
	const ratio = getThumbRatio(sizes.viewport, sizes.content);
	const scrollbarPadding = sizes.scrollbar.paddingStart + sizes.scrollbar.paddingEnd;
	const thumbSize = (sizes.scrollbar.size - scrollbarPadding) * ratio;
	return Math.max(thumbSize, 18);
}
function getScrollPositionFromPointer({ pointerPos, pointerOffset, sizes, dir = "ltr" }) {
	const thumbSizePx = getThumbSize(sizes);
	const thumbCenter = thumbSizePx / 2;
	const offset = pointerOffset || thumbCenter;
	const thumbOffsetFromEnd = thumbSizePx - offset;
	const minPointerPos = sizes.scrollbar.paddingStart + offset;
	const maxPointerPos = sizes.scrollbar.size - sizes.scrollbar.paddingEnd - thumbOffsetFromEnd;
	const maxScrollPos = sizes.content - sizes.viewport;
	const scrollRange = dir === "ltr" ? [0, maxScrollPos] : [maxScrollPos * -1, 0];
	return linearScale([minPointerPos, maxPointerPos], scrollRange)(pointerPos);
}
function getThumbOffsetFromScroll({ scrollPos, sizes, dir = "ltr" }) {
	const thumbSizePx = getThumbSize(sizes);
	const scrollbarPadding = sizes.scrollbar.paddingStart + sizes.scrollbar.paddingEnd;
	const scrollbar = sizes.scrollbar.size - scrollbarPadding;
	const maxScrollPos = sizes.content - sizes.viewport;
	const maxThumbPos = scrollbar - thumbSizePx;
	const scrollClampRange = dir === "ltr" ? [0, maxScrollPos] : [maxScrollPos * -1, 0];
	const scrollWithoutMomentum = clamp(scrollPos, scrollClampRange[0], scrollClampRange[1]);
	return linearScale([0, maxScrollPos], [0, maxThumbPos])(scrollWithoutMomentum);
}
function linearScale(input, output) {
	return (value) => {
		if (input[0] === input[1] || output[0] === output[1]) return output[0];
		const ratio = (output[1] - output[0]) / (input[1] - input[0]);
		return output[0] + ratio * (value - input[0]);
	};
}
function isScrollingWithinScrollbarBounds(scrollPos, maxScrollPos) {
	return scrollPos > 0 && scrollPos < maxScrollPos;
}
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/bits/scroll-area/components/scroll-area.svelte
function Scroll_area$1($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		const uid = props_id($$renderer);
		let { ref = null, id = createId(uid), type = "hover", dir, scrollHideDelay = 600, children, child, $$slots, $$events, ...restProps } = $$props;
		const rootState = ScrollAreaRootState.create({
			type: boxWith(() => type),
			dir: resolveDirProp(() => dir),
			scrollHideDelay: boxWith(() => scrollHideDelay),
			id: boxWith(() => id),
			ref: boxWith(() => ref, (v) => ref = v)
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
		bind_props($$props, { ref });
	});
}
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/bits/scroll-area/components/scroll-area-viewport.svelte
function Scroll_area_viewport($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		const uid = props_id($$renderer);
		let { ref = null, id = createId(uid), children, $$slots, $$events, ...restProps } = $$props;
		const viewportState = ScrollAreaViewportState.create({
			id: boxWith(() => id),
			ref: boxWith(() => ref, (v) => ref = v)
		});
		const mergedProps = derived(() => mergeProps(restProps, viewportState.props));
		const mergedContentProps = derived(() => mergeProps({}, viewportState.contentProps));
		$$renderer.push(`<div${attributes({ ...mergedProps() })}><div${attributes({ ...mergedContentProps() })}>`);
		children?.($$renderer);
		$$renderer.push(`<!----></div></div>`);
		bind_props($$props, { ref });
	});
}
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/bits/scroll-area/components/scroll-area-scrollbar-shared.svelte
function Scroll_area_scrollbar_shared($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { child, children, $$slots, $$events, ...restProps } = $$props;
		const scrollbarSharedState = ScrollAreaScrollbarSharedState.create();
		const mergedProps = derived(() => mergeProps(restProps, scrollbarSharedState.props));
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
	});
}
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/bits/scroll-area/components/scroll-area-scrollbar-x.svelte
function Scroll_area_scrollbar_x($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { $$slots, $$events, ...restProps } = $$props;
		const isMounted = new IsMounted();
		const scrollbarXState = ScrollAreaScrollbarXState.create({ mounted: boxWith(() => isMounted.current) });
		const mergedProps = derived(() => mergeProps(restProps, scrollbarXState.props));
		Scroll_area_scrollbar_shared($$renderer, spread_props([mergedProps()]));
	});
}
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/bits/scroll-area/components/scroll-area-scrollbar-y.svelte
function Scroll_area_scrollbar_y($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { $$slots, $$events, ...restProps } = $$props;
		const isMounted = new IsMounted();
		const scrollbarYState = ScrollAreaScrollbarYState.create({ mounted: boxWith(() => isMounted.current) });
		const mergedProps = derived(() => mergeProps(restProps, scrollbarYState.props));
		Scroll_area_scrollbar_shared($$renderer, spread_props([mergedProps()]));
	});
}
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/bits/scroll-area/components/scroll-area-scrollbar-visible.svelte
function Scroll_area_scrollbar_visible($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { $$slots, $$events, ...restProps } = $$props;
		if (ScrollAreaScrollbarVisibleState.create().scrollbar.opts.orientation.current === "horizontal") {
			$$renderer.push("<!--[0-->");
			Scroll_area_scrollbar_x($$renderer, spread_props([restProps]));
		} else {
			$$renderer.push("<!--[-1-->");
			Scroll_area_scrollbar_y($$renderer, spread_props([restProps]));
		}
		$$renderer.push(`<!--]-->`);
	});
}
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/bits/scroll-area/components/scroll-area-scrollbar-auto.svelte
function Scroll_area_scrollbar_auto($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { forceMount = false, $$slots, $$events, ...restProps } = $$props;
		const scrollbarAutoState = ScrollAreaScrollbarAutoState.create();
		const mergedProps = derived(() => mergeProps(restProps, scrollbarAutoState.props));
		{
			function presence($$renderer) {
				Scroll_area_scrollbar_visible($$renderer, spread_props([mergedProps()]));
			}
			Presence_layer($$renderer, {
				open: forceMount || scrollbarAutoState.isVisible,
				ref: scrollbarAutoState.scrollbar.opts.ref,
				presence,
				$$slots: { presence: true }
			});
		}
	});
}
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/bits/scroll-area/components/scroll-area-scrollbar-scroll.svelte
function Scroll_area_scrollbar_scroll($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { forceMount = false, $$slots, $$events, ...restProps } = $$props;
		const scrollbarScrollState = ScrollAreaScrollbarScrollState.create();
		const mergedProps = derived(() => mergeProps(restProps, scrollbarScrollState.props));
		{
			function presence($$renderer) {
				Scroll_area_scrollbar_visible($$renderer, spread_props([mergedProps()]));
			}
			Presence_layer($$renderer, spread_props([mergedProps(), {
				open: forceMount || !scrollbarScrollState.isHidden,
				ref: scrollbarScrollState.scrollbar.opts.ref,
				presence,
				$$slots: { presence: true }
			}]));
		}
	});
}
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/bits/scroll-area/components/scroll-area-scrollbar-hover.svelte
function Scroll_area_scrollbar_hover($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { forceMount = false, $$slots, $$events, ...restProps } = $$props;
		const scrollbarHoverState = ScrollAreaScrollbarHoverState.create();
		const scrollbarAutoState = ScrollAreaScrollbarAutoState.create();
		const mergedProps = derived(() => mergeProps(restProps, scrollbarHoverState.props, scrollbarAutoState.props, { "data-state": scrollbarHoverState.isVisible ? "visible" : "hidden" }));
		const open = derived(() => forceMount || scrollbarHoverState.isVisible && scrollbarAutoState.isVisible);
		{
			function presence($$renderer) {
				Scroll_area_scrollbar_visible($$renderer, spread_props([mergedProps()]));
			}
			Presence_layer($$renderer, {
				open: open(),
				ref: scrollbarAutoState.scrollbar.opts.ref,
				presence,
				$$slots: { presence: true }
			});
		}
	});
}
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/bits/scroll-area/components/scroll-area-scrollbar.svelte
function Scroll_area_scrollbar$1($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		const uid = props_id($$renderer);
		let { ref = null, id = createId(uid), orientation, $$slots, $$events, ...restProps } = $$props;
		const scrollbarState = ScrollAreaScrollbarState.create({
			orientation: boxWith(() => orientation),
			id: boxWith(() => id),
			ref: boxWith(() => ref, (v) => ref = v)
		});
		const type = derived(() => scrollbarState.root.opts.type.current);
		if (type() === "hover") {
			$$renderer.push("<!--[0-->");
			Scroll_area_scrollbar_hover($$renderer, spread_props([restProps, { id }]));
		} else if (type() === "scroll") {
			$$renderer.push("<!--[1-->");
			Scroll_area_scrollbar_scroll($$renderer, spread_props([restProps, { id }]));
		} else if (type() === "auto") {
			$$renderer.push("<!--[2-->");
			Scroll_area_scrollbar_auto($$renderer, spread_props([restProps, { id }]));
		} else if (type() === "always") {
			$$renderer.push("<!--[3-->");
			Scroll_area_scrollbar_visible($$renderer, spread_props([restProps, { id }]));
		} else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]-->`);
		bind_props($$props, { ref });
	});
}
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/bits/scroll-area/components/scroll-area-thumb-impl.svelte
function Scroll_area_thumb_impl($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { ref = null, id, child, children, present, $$slots, $$events, ...restProps } = $$props;
		const isMounted = new IsMounted();
		const thumbState = ScrollAreaThumbImplState.create({
			id: boxWith(() => id),
			ref: boxWith(() => ref, (v) => ref = v),
			mounted: boxWith(() => isMounted.current)
		});
		const mergedProps = derived(() => mergeProps(restProps, thumbState.props, { style: { hidden: !present } }));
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
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/bits/scroll-area/components/scroll-area-thumb.svelte
function Scroll_area_thumb($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		const uid = props_id($$renderer);
		let { id = createId(uid), ref = null, forceMount = false, $$slots, $$events, ...restProps } = $$props;
		const scrollbarState = ScrollAreaScrollbarVisibleContext.get();
		let $$settled = true;
		let $$inner_renderer;
		function $$render_inner($$renderer) {
			{
				function presence($$renderer, { present }) {
					Scroll_area_thumb_impl($$renderer, spread_props([restProps, {
						id,
						present,
						get ref() {
							return ref;
						},
						set ref($$value) {
							ref = $$value;
							$$settled = false;
						}
					}]));
				}
				Presence_layer($$renderer, {
					open: forceMount || scrollbarState.hasThumb,
					ref: scrollbarState.scrollbar.opts.ref,
					presence,
					$$slots: { presence: true }
				});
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
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/bits/scroll-area/components/scroll-area-corner-impl.svelte
function Scroll_area_corner_impl($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { ref = null, id, children, child, $$slots, $$events, ...restProps } = $$props;
		const cornerState = ScrollAreaCornerImplState.create({
			id: boxWith(() => id),
			ref: boxWith(() => ref, (v) => ref = v)
		});
		const mergedProps = derived(() => mergeProps(restProps, cornerState.props));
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
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/bits/scroll-area/components/scroll-area-corner.svelte
function Scroll_area_corner($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		const uid = props_id($$renderer);
		let { ref = null, id = createId(uid), $$slots, $$events, ...restProps } = $$props;
		const scrollAreaState = ScrollAreaRootContext.get();
		const hasBothScrollbarsVisible = derived(() => Boolean(scrollAreaState.scrollbarXNode && scrollAreaState.scrollbarYNode));
		const hasCorner = derived(() => scrollAreaState.opts.type.current !== "scroll" && hasBothScrollbarsVisible());
		let $$settled = true;
		let $$inner_renderer;
		function $$render_inner($$renderer) {
			if (hasCorner()) {
				$$renderer.push("<!--[0-->");
				Scroll_area_corner_impl($$renderer, spread_props([restProps, {
					id,
					get ref() {
						return ref;
					},
					set ref($$value) {
						ref = $$value;
						$$settled = false;
					}
				}]));
			} else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]-->`);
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
// src/lib/components/CreateOverlay.svelte
var opener = null;
function openCreateOverlay(selected = null) {
	opener?.(selected);
}
function CreateOverlay($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		const TYPES = [
			{
				value: "template",
				label: "Template"
			},
			{
				value: "female",
				label: "Girl"
			},
			{
				value: "male",
				label: "Boy"
			},
			{
				value: "other",
				label: "Other gender"
			},
			{
				value: "tags",
				label: "Tags"
			}
		];
		let dialogOpen = false;
		let nameInput = "";
		let nameField = null;
		let tagsInput = "";
		let tagsSelection = {
			start: 0,
			end: 0
		};
		let type = "tags";
		const trimmedName = derived(() => nameInput.trim());
		const nameTaken = derived(() => overlayStore.overlays.some((overlay) => overlay.name === trimmedName()));
		let source = "";
		let categories = /* @__PURE__ */ new Map();
		const suggestions = derived(() => overlaySuggestions(source, categories));
		function pickSuggestion(suggestion) {
			nameInput = suggestion.name;
			tagsInput = suggestion.tags;
			tagsSelection = {
				start: tagsInput.length,
				end: tagsInput.length
			};
			type = suggestion.type;
		}
		let $$settled = true;
		let $$inner_renderer;
		function $$render_inner($$renderer) {
			Dialog($$renderer, {
				title: "🧩 Add overlay",
				get open() {
					return dialogOpen;
				},
				set open($$value) {
					dialogOpen = $$value;
					$$settled = false;
				},
				children: ($$renderer) => {
					$$renderer.push(`<form class="flex flex-col gap-3">`);
					if (suggestions().length) {
						$$renderer.push(`<!--[0--><div class="flex flex-col gap-1"><span class="text-xs opacity-60">From the prompt</span> <div class="flex flex-wrap gap-1"><!--[-->`);
						const each_array = ensure_array_like(suggestions());
						for (let $$index = 0, $$length = each_array.length; $$index < $$length; $$index++) {
							let suggestion = each_array[$$index];
							Button($$renderer, {
								variant: "outline",
								size: "xs",
								type: "button",
								onclick: () => pickSuggestion(suggestion),
								children: ($$renderer) => {
									$$renderer.push(`<!---->➕ ${escape_html(suggestion.name)}`);
								},
								$$slots: { default: true }
							});
						}
						$$renderer.push(`<!--]--></div></div>`);
					} else $$renderer.push("<!--[-1-->");
					$$renderer.push(`<!--]--> `);
					Input($$renderer, {
						class: "w-full",
						name: "overlayName",
						autocomplete: "off",
						placeholder: "Name",
						get ref() {
							return nameField;
						},
						set ref($$value) {
							nameField = $$value;
							$$settled = false;
						},
						get value() {
							return nameInput;
						},
						set value($$value) {
							nameInput = $$value;
							$$settled = false;
						}
					});
					$$renderer.push(`<!----> `);
					if (nameTaken()) $$renderer.push(`<!--[0--><span class="text-xs opacity-70">Another overlay already has this name, this one gets a number</span>`);
					else $$renderer.push("<!--[-1-->");
					$$renderer.push(`<!--]--> <div class="flex flex-wrap gap-x-4 gap-y-2"><!--[-->`);
					const each_array_1 = ensure_array_like(TYPES);
					for (let $$index_1 = 0, $$length = each_array_1.length; $$index_1 < $$length; $$index_1++) {
						let option = each_array_1[$$index_1];
						$$renderer.push(`<label class="flex cursor-pointer items-center gap-2 text-sm"><input type="radio" name="overlayType" class="size-4 accent-primary"${attr("checked", type === option.value, true)}/> ${escape_html(option.label)}</label>`);
					}
					$$renderer.push(`<!--]--></div> <div class="flex flex-col gap-3">`);
					PromptEditor($$renderer, {
						placeholder: "Tags",
						get value() {
							return tagsInput;
						},
						set value($$value) {
							tagsInput = $$value;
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
					$$renderer.push(`<!----> <span class="text-xs opacity-60">Enter saves, Shift+Enter starts a new line</span></div> `);
					Button($$renderer, {
						type: "submit",
						disabled: !trimmedName() || !tagsInput.trim(),
						children: ($$renderer) => {
							$$renderer.push(`<!---->Create`);
						},
						$$slots: { default: true }
					});
					$$renderer.push(`<!----></form>`);
				},
				$$slots: { default: true }
			});
		}
		do {
			$$settled = true;
			$$inner_renderer = $$renderer.copy();
			$$render_inner($$inner_renderer);
		} while (!$$settled);
		$$renderer.subsume($$inner_renderer);
	});
}
// src/lib/components/ui/scroll-area/scroll-area-scrollbar.svelte
function Scroll_area_scrollbar($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { ref = null, class: className, orientation = "vertical", children, $$slots, $$events, ...restProps } = $$props;
		let $$settled = true;
		let $$inner_renderer;
		function $$render_inner($$renderer) {
			if (Scroll_area_scrollbar$1) {
				$$renderer.push("<!--[-->");
				Scroll_area_scrollbar$1($$renderer, spread_props([
					{
						"data-slot": "scroll-area-scrollbar",
						"data-orientation": orientation,
						orientation,
						class: cn("data-horizontal:h-2.5 data-horizontal:flex-col data-horizontal:border-t data-horizontal:border-t-transparent data-vertical:h-full data-vertical:w-2.5 data-vertical:border-l data-vertical:border-l-transparent flex touch-none p-px transition-colors select-none", className)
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
						children: ($$renderer) => {
							children?.($$renderer);
							$$renderer.push(`<!----> `);
							if (Scroll_area_thumb) {
								$$renderer.push("<!--[-->");
								Scroll_area_thumb($$renderer, {
									"data-slot": "scroll-area-thumb",
									class: "rounded-full relative flex-1 bg-border"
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
		bind_props($$props, { ref });
	});
}
// src/lib/components/ui/scroll-area/scroll-area.svelte
function Scroll_area($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { ref = null, viewportRef = null, class: className, orientation = "vertical", scrollbarXClasses = "", scrollbarYClasses = "", children, $$slots, $$events, ...restProps } = $$props;
		let $$settled = true;
		let $$inner_renderer;
		function $$render_inner($$renderer) {
			if (Scroll_area$1) {
				$$renderer.push("<!--[-->");
				Scroll_area$1($$renderer, spread_props([
					{
						"data-slot": "scroll-area",
						class: cn("relative", className)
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
						children: ($$renderer) => {
							if (Scroll_area_viewport) {
								$$renderer.push("<!--[-->");
								Scroll_area_viewport($$renderer, {
									"data-slot": "scroll-area-viewport",
									class: "size-full rounded-[inherit] transition-[color,box-shadow] outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-1",
									get ref() {
										return viewportRef;
									},
									set ref($$value) {
										viewportRef = $$value;
										$$settled = false;
									},
									children: ($$renderer) => {
										children?.($$renderer);
										$$renderer.push(`<!---->`);
									},
									$$slots: { default: true }
								});
								$$renderer.push("<!--]-->");
							} else {
								$$renderer.push("<!--[!-->");
								$$renderer.push("<!--]-->");
							}
							$$renderer.push(` `);
							if (orientation === "vertical" || orientation === "both") {
								$$renderer.push("<!--[0-->");
								Scroll_area_scrollbar($$renderer, {
									orientation: "vertical",
									class: scrollbarYClasses
								});
							} else $$renderer.push("<!--[-1-->");
							$$renderer.push(`<!--]--> `);
							if (orientation === "horizontal" || orientation === "both") {
								$$renderer.push("<!--[0-->");
								Scroll_area_scrollbar($$renderer, {
									orientation: "horizontal",
									class: scrollbarXClasses
								});
							} else $$renderer.push("<!--[-1-->");
							$$renderer.push(`<!--]--> `);
							if (Scroll_area_corner) {
								$$renderer.push("<!--[-->");
								Scroll_area_corner($$renderer, {});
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
			viewportRef
		});
	});
}
// src/lib/components/OverlayBox.svelte
function OverlayBox($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { text, onedit } = $$props;
		let categories = /* @__PURE__ */ new Map();
		derived(() => parsePrompt(text).blocks.flatMap((block) => parseTags(block.positive)).map(bareTag));
		const suggestions = derived(() => overlaySuggestions(text, categories));
		const GENDER_EMOJI = {
			female: "♀️",
			male: "♂️",
			other: "⚧️"
		};
		const CHIP_LABEL = ["flex min-w-0 items-center gap-1.5 rounded-md border px-2.5 py-1 text-sm", "cursor-pointer border-foreground/20 select-none [-webkit-touch-callout:none]"];
		let target = null;
		let deleteArmed = false;
		function onMenuOpen(open, overlay) {
			if (!open) return;
			target = overlay;
			deleteArmed = false;
		}
		let renameOpen = false;
		let nameInput = "";
		const trimmedName = derived(() => nameInput.trim());
		const nameTaken = derived(() => overlayStore.overlays.some((overlay) => overlay !== target && overlay.name === trimmedName()));
		let editOpen = false;
		let tagsInput = "";
		let tagsSelection = {
			start: 0,
			end: 0
		};
		function startRename() {
			nameInput = target?.name ?? "";
			renameOpen = true;
		}
		function startEdit() {
			tagsInput = fromStored(target?.text ?? "");
			tagsSelection = {
				start: tagsInput.length,
				end: tagsInput.length
			};
			editOpen = true;
		}
		function pressDelete(e) {
			if (!deleteArmed) {
				e.preventDefault();
				deleteArmed = true;
				return;
			}
			if (target) removeOverlay(target);
		}
		function saveTags() {
			if (!target) return;
			const tags = tagsInput.trim();
			setOverlayText(target, toStored(target.kind === "character" ? characterTags(tags) : tags));
			editOpen = false;
		}
		const overlayItems = derived(() => prepareOverlayItems(text, parsePrompt(text).spans));
		let order = [];
		const GROUPS = [
			{
				kind: "character",
				label: "Characters"
			},
			{
				kind: "template",
				label: "Templates"
			},
			{
				kind: "tags",
				label: "Tags"
			}
		];
		const groups = derived(() => {
			const sorted = overlayItems().toSorted((first, second) => order.indexOf(first.overlay.id) - order.indexOf(second.overlay.id));
			return GROUPS.map((group) => ({
				...group,
				items: sorted.filter((item) => item.overlay.kind === group.kind)
			})).filter((group) => group.items.length);
		});
		const anyTemplateOn = derived(() => overlayItems().some((item) => item.overlay.kind === "template" && item.on));
		function chip($$renderer, { overlay, displayText, tagCount, changes, on }) {
			if (Context_menu) {
				$$renderer.push("<!--[-->");
				Context_menu($$renderer, {
					onOpenChange: (open) => onMenuOpen(open, overlay),
					children: ($$renderer) => {
						{
							function child($$renderer, { props }) {
								$$renderer.push(`<label${attributes({
									...props,
									class: clsx(CHIP_LABEL)
								})}><span class="flex min-w-0 flex-1 items-center gap-1.5"${attr("title", displayText)}><span class="min-w-0 truncate">${escape_html(overlay.name)}</span> `);
								if (overlay.gender) $$renderer.push(`<!--[0--><span>${escape_html(GENDER_EMOJI[overlay.gender])}</span>`);
								else $$renderer.push("<!--[-1-->");
								$$renderer.push(`<!--]--> <span class="shrink-0 text-xs opacity-60">${escape_html(tagCount)}`);
								if (changes?.added) $$renderer.push(`<!--[0--> +${escape_html(changes.added)}`);
								else $$renderer.push("<!--[-1-->");
								$$renderer.push(`<!--]-->`);
								if (changes?.removed) $$renderer.push(`<!--[0--> −${escape_html(changes.removed)}`);
								else $$renderer.push("<!--[-1-->");
								$$renderer.push(`<!--]--></span></span> `);
								if (changes && (changes.added || changes.removed)) $$renderer.push(`<!--[0--><button type="button" class="shrink-0 cursor-pointer rounded border border-primary/50 px-1.5 text-xs text-primary hover:bg-primary/10">Update</button>`);
								else $$renderer.push("<!--[-1-->");
								$$renderer.push(`<!--]--> <input${attr("type", overlay.kind === "template" ? "radio" : "checkbox")}${attr("name", overlay.kind === "template" ? "template" : void 0)} class="ml-1 size-4 accent-primary"${attr("aria-label", `Use ${stringify(overlay.name)}`)}${attr("checked", on, true)}/></label>`);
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
											onSelect: startRename,
											children: ($$renderer) => {
												$$renderer.push(`<!---->✏️ Rename`);
											},
											$$slots: { default: true }
										});
										$$renderer.push("<!--]-->");
									} else {
										$$renderer.push("<!--[!-->");
										$$renderer.push("<!--]-->");
									}
									$$renderer.push(` `);
									if (Context_menu_item) {
										$$renderer.push("<!--[-->");
										Context_menu_item($$renderer, {
											onSelect: startEdit,
											children: ($$renderer) => {
												$$renderer.push(`<!---->🏷️ Edit tags`);
											},
											$$slots: { default: true }
										});
										$$renderer.push("<!--]-->");
									} else {
										$$renderer.push("<!--[!-->");
										$$renderer.push("<!--]-->");
									}
									$$renderer.push(` `);
									if (Context_menu_item) {
										$$renderer.push("<!--[-->");
										Context_menu_item($$renderer, {
											variant: "destructive",
											onSelect: pressDelete,
											children: ($$renderer) => {
												$$renderer.push(`<!---->🗑️ ${escape_html(deleteArmed ? "Delete?" : "Delete")}`);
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
		let $$settled = true;
		let $$inner_renderer;
		function $$render_inner($$renderer) {
			$$renderer.push(`<div class="flex flex-col gap-1"><div class="flex flex-wrap gap-1">`);
			Button($$renderer, {
				variant: "outline",
				size: "xs",
				title: "Save tags as a character, template or tags overlay",
				onclick: () => openCreateOverlay(),
				children: ($$renderer) => {
					$$renderer.push(`<!---->➕ Add overlay`);
				},
				$$slots: { default: true }
			});
			$$renderer.push(`<!----> <!--[-->`);
			const each_array = ensure_array_like(suggestions());
			for (let $$index = 0, $$length = each_array.length; $$index < $$length; $$index++) {
				let suggestion = each_array[$$index];
				Button($$renderer, {
					variant: "outline",
					size: "xs",
					title: "Save as an overlay and use it in the prompt",
					onclick: () => onedit(saveSuggestion(text, suggestion)),
					children: ($$renderer) => {
						$$renderer.push(`<!---->💾 ${escape_html(suggestion.name)}`);
					},
					$$slots: { default: true }
				});
			}
			$$renderer.push(`<!--]--></div> `);
			if (overlayStore.overlays.length) {
				$$renderer.push("<!--[0-->");
				Scroll_area($$renderer, {
					type: "auto",
					class: "pr-3 [&>[data-slot=scroll-area-viewport]]:max-h-(--list-height)",
					style: `--list-height: ${stringify(settings.overlayListHeight)}px`,
					children: ($$renderer) => {
						$$renderer.push(`<div class="flex flex-col gap-1"><!--[-->`);
						const each_array_1 = ensure_array_like(groups());
						for (let $$index_2 = 0, $$length = each_array_1.length; $$index_2 < $$length; $$index_2++) {
							let group = each_array_1[$$index_2];
							if (groups().length > 1) $$renderer.push(`<!--[0--><span class="text-xs opacity-60">${escape_html(group.label)}</span>`);
							else $$renderer.push("<!--[-1-->");
							$$renderer.push(`<!--]--> <div class="grid grid-cols-2 gap-1">`);
							if (group.kind === "template") $$renderer.push(`<!--[0--><label${attr_class(clsx(CHIP_LABEL))}><span class="min-w-0 flex-1 truncate opacity-60">None</span> <input type="radio" name="template" class="ml-1 size-4 accent-primary" aria-label="Use no template"${attr("checked", !anyTemplateOn(), true)}/></label>`);
							else $$renderer.push("<!--[-1-->");
							$$renderer.push(`<!--]--> <!--[-->`);
							const each_array_2 = ensure_array_like(group.items);
							for (let $$index_1 = 0, $$length = each_array_2.length; $$index_1 < $$length; $$index_1++) {
								let item = each_array_2[$$index_1];
								chip($$renderer, item);
							}
							$$renderer.push(`<!--]--></div>`);
						}
						$$renderer.push(`<!--]--></div>`);
					},
					$$slots: { default: true }
				});
				$$renderer.push(`<!----> <div class="group cursor-row-resize touch-none py-1" role="separator" aria-orientation="horizontal" title="Drag to resize the overlay list"><div class="h-1 rounded-full bg-muted group-hover:bg-primary"></div></div>`);
			} else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--></div> `);
			Dialog($$renderer, {
				title: "✏️ Rename overlay",
				get open() {
					return renameOpen;
				},
				set open($$value) {
					renameOpen = $$value;
					$$settled = false;
				},
				children: ($$renderer) => {
					$$renderer.push(`<form class="flex flex-col gap-3">`);
					Input($$renderer, {
						class: "w-full",
						name: "overlayName",
						autocomplete: "off",
						get value() {
							return nameInput;
						},
						set value($$value) {
							nameInput = $$value;
							$$settled = false;
						}
					});
					$$renderer.push(`<!----> `);
					if (nameTaken()) $$renderer.push(`<!--[0--><span class="text-xs opacity-70">Another overlay already has this name</span>`);
					else $$renderer.push("<!--[-1-->");
					$$renderer.push(`<!--]--> `);
					Button($$renderer, {
						type: "submit",
						disabled: !trimmedName() || nameTaken(),
						children: ($$renderer) => {
							$$renderer.push(`<!---->Save`);
						},
						$$slots: { default: true }
					});
					$$renderer.push(`<!----></form>`);
				},
				$$slots: { default: true }
			});
			$$renderer.push(`<!----> `);
			Dialog($$renderer, {
				title: `🏷️ Edit ${stringify(target?.name ?? "overlay")}`,
				get open() {
					return editOpen;
				},
				set open($$value) {
					editOpen = $$value;
					$$settled = false;
				},
				children: ($$renderer) => {
					$$renderer.push(`<div class="flex flex-col gap-3">`);
					PromptEditor($$renderer, {
						placeholder: "Tags",
						get value() {
							return tagsInput;
						},
						set value($$value) {
							tagsInput = $$value;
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
					$$renderer.push(`<!----> <span class="text-xs opacity-60">Enter saves, Shift+Enter starts a new line</span> `);
					Button($$renderer, {
						onpointerdown: (e) => e.preventDefault(),
						onclick: saveTags,
						children: ($$renderer) => {
							$$renderer.push(`<!---->Save`);
						},
						$$slots: { default: true }
					});
					$$renderer.push(`<!----></div>`);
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
	});
}
// src/lib/components/ReferenceImages.svelte
function ReferenceImages($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		const CARDS = [{
			kind: "base",
			title: "🖼️ Image2Image",
			description: "Redraws an image. Strength is how much of it changes",
			max: 1,
			step: .01
		}, {
			kind: "character",
			title: "👤 Precise Reference",
			description: "Keeps a character from an image",
			max: 2,
			step: .05
		}];
		const missingIpAdapter = derived(() => !!comfyOptions.server && !comfyOptions.ipAdapters.length);
		let $$settled = true;
		let $$inner_renderer;
		function $$render_inner($$renderer) {
			$$renderer.push(`<input type="file" accept="image/*" class="hidden"/> <div class="flex flex-col gap-2"><span class="text-sm font-semibold">Reference images</span> <!--[-->`);
			const each_array = ensure_array_like(CARDS);
			for (let $$index = 0, $$length = each_array.length; $$index < $$length; $$index++) {
				let card = each_array[$$index];
				const reference = referenceImages[card.kind];
				$$renderer.push(`<div class="flex flex-col gap-3 rounded-lg border px-3 py-2"><div class="flex items-center gap-2">`);
				if (reference) {
					$$renderer.push("<!--[0-->");
					await_block($$renderer, imageUrl(reference.path), () => {}, (src) => {
						$$renderer.push(`<img${attr("src", src)} alt="" class="size-10 shrink-0 rounded-md object-cover"/>`);
					});
					$$renderer.push(`<!--]-->`);
				} else $$renderer.push("<!--[-1-->");
				$$renderer.push(`<!--]--> <div class="flex min-w-0 flex-1 flex-col"><span class="text-sm font-semibold">${escape_html(card.title)}</span> <span class="text-xs opacity-60">${escape_html(card.description)}</span></div> `);
				Button($$renderer, {
					variant: "outline",
					size: "icon-sm",
					title: "Upload an image",
					onclick: () => (card.kind, void 0),
					children: ($$renderer) => {
						$$renderer.push(`<!---->📤`);
					},
					$$slots: { default: true }
				});
				$$renderer.push(`<!----> `);
				if (reference) {
					$$renderer.push("<!--[0-->");
					Button($$renderer, {
						variant: "ghost",
						size: "icon-sm",
						title: "Remove",
						onclick: () => clearReference(card.kind),
						children: ($$renderer) => {
							$$renderer.push(`<!---->✕`);
						},
						$$slots: { default: true }
					});
				} else $$renderer.push("<!--[-1-->");
				$$renderer.push(`<!--]--></div> `);
				if (reference) {
					$$renderer.push("<!--[0-->");
					var bind_get = () => reference.strength;
					var bind_set = (strength) => referenceImages[card.kind] = {
						...reference,
						strength
					};
					SliderField($$renderer, {
						label: "Strength",
						get value() {
							return bind_get();
						},
						set value($$value) {
							bind_set($$value);
						},
						min: 0,
						max: card.max,
						step: card.step
					});
				} else $$renderer.push("<!--[-1-->");
				$$renderer.push(`<!--]--> `);
				if (card.kind === "character" && missingIpAdapter()) $$renderer.push(`<!--[0--><span class="text-xs opacity-60">Needs the Anima IP-Adapter nodes and weights on the ComfyUI server</span>`);
				else $$renderer.push("<!--[-1-->");
				$$renderer.push(`<!--]--></div>`);
			}
			$$renderer.push(`<!--]--></div>`);
		}
		do {
			$$settled = true;
			$$inner_renderer = $$renderer.copy();
			$$render_inner($$inner_renderer);
		} while (!$$settled);
		$$renderer.subsume($$inner_renderer);
	});
}
// src/lib/components/HistoryPanel.svelte
function HistoryPanel($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { pending, now, onselect, onselectpending } = $$props;
		$$renderer.push(`<div class="flex h-full w-28 shrink-0 flex-col gap-1 overflow-y-auto border-l border-border bg-card p-1"><!--[-->`);
		const each_array = ensure_array_like(pending);
		for (let $$index = 0, $$length = each_array.length; $$index < $$length; $$index++) {
			let job = each_array[$$index];
			const preview = job.previews.find((each) => each.src !== null)?.src ?? null;
			const fraction = job.progress.fraction(now);
			$$renderer.push(`<button class="relative grid shrink-0 place-items-center overflow-hidden rounded-lg border-2 border-transparent bg-muted" title="Generating"${attr_style("", { "aspect-ratio": `${stringify(job.size.width)} / ${stringify(job.size.height)}` })}>`);
			if (preview) $$renderer.push(`<!--[0--><img${attr("src", preview)} alt="" decoding="async"${attr_class(clsx(["absolute inset-0 size-full object-cover opacity-70", settings.blurStreamed && "blur-sm"]))}/>`);
			else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--> `);
			Spinner($$renderer, { class: "relative size-5 opacity-80" });
			$$renderer.push(`<!----> `);
			if (fraction !== null) $$renderer.push(`<!--[0--><span class="absolute bottom-0 left-0 h-1 bg-primary/70 transition-[width] duration-100 ease-linear"${attr_style("", { width: `${stringify(fraction * 100)}%` })}></span>`);
			else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--></button>`);
		}
		$$renderer.push(`<!--]--> <!--[-->`);
		const each_array_1 = ensure_array_like(history.items);
		for (let $$index_1 = 0, $$length = each_array_1.length; $$index_1 < $$length; $$index_1++) {
			let entry = each_array_1[$$index_1];
			ImageMenu($$renderer, {
				actions: savedImageActions(entry.images[0].id, entry.images[0].relative_path),
				children: ($$renderer) => {
					$$renderer.push(`<button${attr("title", entry.prompt_text)}${attr_class(clsx(["relative shrink-0 overflow-hidden rounded-lg border-2", historySelection.entryId === entry.id ? "border-primary" : "border-transparent"]))}><img${attr("src", entry.images[0].src)} alt="" loading="lazy"${attr("width", entry.width)}${attr("height", entry.height)} class="h-auto w-full"/> `);
					if (entry.images.length > 1) {
						$$renderer.push("<!--[0-->");
						Badge($$renderer, {
							variant: "secondary",
							class: "absolute right-0.5 bottom-0.5",
							children: ($$renderer) => {
								$$renderer.push(`<!---->x${escape_html(entry.images.length)}`);
							},
							$$slots: { default: true }
						});
					} else $$renderer.push("<!--[-1-->");
					$$renderer.push(`<!--]--> `);
					if (entry.images.some((image) => image.favourite)) $$renderer.push(`<!--[0--><span class="absolute top-0.5 right-0.5 text-xs leading-none" title="Has a favourite">💖</span>`);
					else $$renderer.push("<!--[-1-->");
					$$renderer.push(`<!--]--></button>`);
				},
				$$slots: { default: true }
			});
		}
		$$renderer.push(`<!--]--> `);
		if (history.loading) {
			$$renderer.push("<!--[0-->");
			Spinner($$renderer, { class: "size-6 mx-auto" });
		} else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--></div>`);
	});
}
// src/lib/components/GenerationView.svelte
function GenerationView($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { images, size, prompt, pending = false, focusedId = null, slideDirection = 0, onfocus, onswipe } = $$props;
		const GAP = 8;
		let containerWidth = 0;
		let containerHeight = 0;
		const showsOne = derived(() => images.length === 1 || images.some((image) => image.id === focusedId));
		const cells = derived(() => {
			const aspect = size.width / size.height;
			const availableWidth = -16;
			const availableHeight = -16;
			let best = {
				columns: 1,
				cellWidth: 0
			};
			for (let columns = 1; columns <= images.length; columns++) {
				const rowCount = Math.ceil(images.length / columns);
				const cellWidth = Math.min((availableWidth - GAP * (columns - 1)) / columns, (availableHeight - GAP * (rowCount - 1)) / rowCount * aspect);
				if (cellWidth > best.cellWidth) best = {
					columns,
					cellWidth
				};
			}
			const cellWidth = Math.max(Math.floor(best.cellWidth), 0);
			const cellHeight = Math.floor(cellWidth / aspect);
			const rowCount = Math.ceil(images.length / best.columns);
			const firstRowSize = images.length - (rowCount - 1) * best.columns;
			const gridTop = (containerHeight - rowCount * cellHeight - (rowCount - 1) * GAP) / 2;
			const boxes = /* @__PURE__ */ new Map();
			images.forEach((image, index) => {
				const row = index < firstRowSize ? 0 : 1 + Math.floor((index - firstRowSize) / best.columns);
				const column = row === 0 ? index : (index - firstRowSize) % best.columns;
				const rowSize = row === 0 ? firstRowSize : Math.min(best.columns, images.length - firstRowSize - (row - 1) * best.columns);
				const rowLeft = (containerWidth - rowSize * cellWidth - (rowSize - 1) * GAP) / 2;
				boxes.set(image.id, {
					left: rowLeft + column * (cellWidth + GAP),
					top: gridTop + row * (cellHeight + GAP),
					width: cellWidth,
					height: cellHeight
				});
			});
			return boxes;
		});
		const fullBox = derived(() => ({
			left: GAP,
			top: GAP,
			width: -16,
			height: -16
		}));
		function boxOf(image) {
			if (pending || !showsOne()) return cells().get(image.id);
			return images.length === 1 || image.id === focusedId ? fullBox() : void 0;
		}
		let zoomables = {};
		function toggleFocus(image) {
			if (images.length === 1) return;
			if (focusedId === image.id) {
				zoomables[image.id]?.resetZoom();
				onfocus?.(null);
			} else onfocus?.(image.id);
		}
		$$renderer.push(`<div class="relative size-full"><!--[-->`);
		const each_array = ensure_array_like(images);
		for (let $$index = 0, $$length = each_array.length; $$index < $$length; $$index++) {
			let image = each_array[$$index];
			const box = boxOf(image);
			const focused = image.id === focusedId;
			$$renderer.push(`<div${attr_class(clsx([
				"group absolute",
				!box && "hidden",
				focused && "touch-none"
			]))} role="presentation"${attr_style("", {
				left: `${stringify(box?.left ?? 0)}px`,
				top: `${stringify(box?.top ?? 0)}px`,
				width: `${stringify(box?.width ?? 0)}px`,
				height: `${stringify(box?.height ?? 0)}px`
			})}>`);
			if (pending) {
				$$renderer.push(`<!--[0--><div class="grid size-full place-items-center overflow-hidden"${attr("title", prompt)}>`);
				if (image.src) $$renderer.push(`<!--[0--><img${attr("src", image.src)} alt="" draggable="false" decoding="async"${attr_class(clsx(["size-full object-contain", settings.blurStreamed && "blur-lg"]))}/>`);
				else {
					$$renderer.push("<!--[-1-->");
					Spinner($$renderer, { class: "size-6" });
				}
				$$renderer.push(`<!--]--></div>`);
			} else if (image.src) {
				$$renderer.push("<!--[1-->");
				ImageMenu($$renderer, {
					actions: image.relative_path ? savedImageActions(image.id, image.relative_path) : void 0,
					children: ($$renderer) => {
						$$renderer.push(`<div${attr_class(clsx(["size-full", images.length > 1 && (image.id === focusedId ? "cursor-zoom-out" : "cursor-zoom-in")]))}${attr("title", prompt)}>`);
						{
							function overlay($$renderer) {
								ImageIcons($$renderer, {
									favourite: image.favourite,
									shown: showsOne(),
									onfavourite: () => toggleFavourite(image),
									ondownload: image.relative_path && image.fileName ? () => saveImage(image.relative_path, image.fileName) : void 0,
									oncopy: image.relative_path ? () => copyImage(image.relative_path) : void 0,
									ondelete: image.favourite !== void 0 ? () => deleteImages({
										all: false,
										ids: [image.id]
									}) : void 0
								});
							}
							ZoomableImage($$renderer, {
								src: image.src,
								size,
								ontap: () => toggleFocus(image),
								onzoomstart: () => images.length > 1 && focusedId !== image.id && onfocus?.(image.id),
								overlay,
								$$slots: { overlay: true }
							});
						}
						$$renderer.push(`<!----></div>`);
					},
					$$slots: { default: true }
				});
			} else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--></div>`);
		}
		$$renderer.push(`<!--]--></div>`);
	});
}
// src/lib/components/ImageSettings.svelte
function ImageSettings($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { size = void 0, samples = void 0, limit } = $$props;
		const max = derived(() => limit(size));
		function setSize(next) {
			if (!next) return;
			size = next;
			samples = Math.min(samples, limit(next));
		}
		let $$settled = true;
		let $$inner_renderer;
		function $$render_inner($$renderer) {
			var bind_get = () => size;
			var bind_set = setSize;
			$$renderer.push(`<div class="flex flex-col gap-2">`);
			ResolutionPicker($$renderer, {
				get size() {
					return bind_get();
				},
				set size($$value) {
					bind_set($$value);
				}
			});
			$$renderer.push(`<!----> `);
			SliderField($$renderer, {
				label: "Number of images",
				min: 1,
				max: max(),
				get value() {
					return samples;
				},
				set value($$value) {
					samples = $$value;
					$$settled = false;
				}
			});
			$$renderer.push(`<!----></div>`);
		}
		do {
			$$settled = true;
			$$inner_renderer = $$renderer.copy();
			$$render_inner($$inner_renderer);
		} while (!$$settled);
		$$renderer.subsume($$inner_renderer);
		bind_props($$props, {
			size,
			samples
		});
	});
}
// src/lib/components/PromptPreview.svelte
function PromptPreview($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { open = void 0 } = $$props;
		let $$settled = true;
		let $$inner_renderer;
		function $$render_inner($$renderer) {
			Dialog($$renderer, {
				title: "Prompt that will be sent",
				get open() {
					return open;
				},
				set open($$value) {
					open = $$value;
					$$settled = false;
				},
				children: ($$renderer) => {
					$$renderer.push("<!--[-1-->");
					$$renderer.push(`<!--]-->`);
				},
				$$slots: { default: true }
			});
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
// src/lib/components/GenerationInfo.svelte
function GenerationInfo($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { setup, size, seed, seconds } = $$props;
		const comfy = derived(() => !!animaModel(setup.model));
		const modelLabel = derived(() => comfy() ? animaChoices(comfyOptions.models).find((choice) => choice.value === setup.model)?.label ?? animaModel(setup.model).label : MODELS.find((model) => model.id === setup.model)?.label ?? setup.model);
		const sampling = derived(() => comfy() ? `${setup.params.sampler} · ${setup.params.scheduler}` : SAMPLERS.find((sampler) => sampler.value === setup.params.sampler)?.label ?? setup.params.sampler);
		const parts = derived(() => [
			modelLabel(),
			...setup.loras.map((lora) => `${loraName(fileBaseName(lora.file))} ${lora.strength}`),
			sampling(),
			`${setup.params.steps} steps`,
			`CFG ${setup.params.scale}`,
			seed === null ? "random seed" : `seed ${seed}`,
			`${size.width}×${size.height}`,
			seconds !== null && formatSeconds(seconds)
		]);
		$$renderer.push(`<p class="truncate px-2 py-1 text-center text-xs text-muted-foreground"${attr("title", parts().filter(Boolean).join("\n"))}>${escape_html(parts().filter(Boolean).join(" · "))}</p>`);
	});
}
// src/routes/+page.svelte
function _page($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		const isDesktop = new MediaQuery("min-width: 768px");
		let previewOpen = false;
		let selection = {
			start: 0,
			end: 0
		};
		const model = derived(() => resolveModel(generationSettings.model, generationSettings.effort));
		const medium = derived(() => model() !== generationSettings.model);
		const cost = derived(() => anlasCost({
			model: model(),
			...generationSettings.size,
			steps: medium() ? MEDIUM_PARAMS.steps : generationSettings.params.steps,
			samples: generationSettings.samples,
			account: account.usage
		}));
		const comfy = derived(() => !!comfyModel(generationSettings.model));
		const canGenerate = derived(() => comfy() ? comfyAddresses().length > 0 : cost() !== null && !!settings.apiKey);
		const estimatedSeconds = derived(() => estimateGenerationSeconds(timingModel(generationSettings.model, generationSettings.effort, comfyOptions.server), {
			steps: medium() ? MEDIUM_PARAMS.steps : generationSettings.params.steps,
			...generationSettings.size,
			samples: generationSettings.samples,
			passes: comfy() ? comfyPasses(generationSettings.params.scale) : 1
		}, comfy() ? generationSettings.model : void 0));
		const estimate = derived(() => estimatedSeconds() === null ? "" : ` · ~${formatSeconds(estimatedSeconds())}`);
		let jobs = [];
		let nextJobId = 0;
		let novelAiQueue = Promise.resolve();
		let now = 0;
		const currentJob = derived(() => jobs[0]);
		const newestJob = derived(() => jobs.at(-1));
		const reversedJobs = derived(() => jobs.toReversed());
		const canCancel = derived(() => !!newestJob() && (newestJob().comfy || !newestJob().progress.running));
		let viewedJobId = null;
		const viewedJob = derived(() => jobs.find((job) => job.id === viewedJobId));
		derived(() => {
			const images = history.items.find((entry) => entry.id === void 0)?.images;
			return (images?.find((image) => image.id === focused?.imageId) ?? images?.[0])?.seed ?? null;
		});
		const feedAxis = derived(() => isDesktop.current ? {
			start: "scrollTop",
			size: "clientHeight",
			total: "scrollHeight",
			edge: "top"
		} : {
			start: "scrollLeft",
			size: "clientWidth",
			total: "scrollWidth",
			edge: "left"
		});
		function scrollToEntry(id) {
			historySelection.entryId = id;
			`${id}`;
		}
		let focused = null;
		function stepImage(direction) {
			const index = history.items.findIndex((entry) => entry.id === historySelection.entryId);
			const entry = history.items[index];
			if (!entry) return stepHistory(direction);
			const edgeIndex = (images) => direction === 1 ? 0 : images.length - 1;
			if (entry.images.length > 1) {
				const current = focused?.entryId === entry.id ? entry.images.findIndex((image) => image.id === focused?.imageId) : -1;
				const next = current === -1 ? edgeIndex(entry.images) : current + direction;
				if (next >= 0 && next < entry.images.length) {
					focused = {
						entryId: entry.id,
						imageId: entry.images[next].id,
						direction: current === -1 ? 0 : direction
					};
					return;
				}
			}
			const nextEntry = history.items[index + direction];
			focused = nextEntry && nextEntry.images.length > 1 ? {
				entryId: nextEntry.id,
				imageId: nextEntry.images[edgeIndex(nextEntry.images)].id,
				direction: 0
			} : null;
			stepHistory(direction);
		}
		function stepHistory(direction) {
			const index = history.items.findIndex((entry) => entry.id === historySelection.entryId) + direction;
			const next = history.items[index];
			if (next) scrollToEntry(next.id);
			else if (index < 0 && jobs.length);
			if (index >= history.items.length - 5) loadMoreHistory();
		}
		let drawerOpen = false;
		let error = "";
		function generateImage() {
			if (!canGenerate()) return;
			drawerOpen = false;
			error = "";
			const size = { ...generationSettings.size };
			const job = {
				id: nextJobId++,
				options: {
					promptText: prompt.text,
					size,
					samples: generationSettings.samples,
					setup: setupFor(generationSettings.model),
					references: comfy() ? snapshot(referenceImages) : void 0,
					shuffle: generationSettings.shuffleTags
				},
				comfy: comfy(),
				size,
				controller: new AbortController(),
				progress: new GenerationProgress(estimatedSeconds(), generationSettings.params.steps),
				previews: Array.from({ length: generationSettings.samples }, (_, id) => ({
					id,
					src: null
				}))
			};
			feedAxis().edge;
			jobs.push(job);
			const queued = jobs[jobs.length - 1];
			if (!settings.scrollWhenFinished) (/* @__PURE__ */ tick()).then(() => void 0);
			if (queued.comfy) runJob(queued);
			else novelAiQueue = novelAiQueue.then(() => runJob(queued));
		}
		async function runJob(job) {
			const signal = job.controller.signal;
			if (signal.aborted) return removeJob(job);
			if (job.comfy && !await anyComfyServerReachable()) {
				comfyUnavailable.open = true;
				return removeJob(job);
			}
			job.progress.start(now = performance.now());
			let finishedId;
			try {
				await runGeneration({
					signal,
					onpreview: settings.streamGeneration ? (image, index) => {
						const slot = job.previews[index];
						if (!slot) return;
						const previous = slot.src;
						slot.src = image instanceof Blob ? URL.createObjectURL(image) : `data:${imageMime(image)};base64,${image}`;
						if (previous?.startsWith("blob:")) URL.revokeObjectURL(previous);
					} : void 0,
					onprogress: job.progress.onprogress,
					onstage: job.progress.onstage
				}, job.options);
				refreshAccount();
				await addNewestHistory();
				finishedId = history.items[0]?.id;
			} catch (e) {
				if (!signal.aborted && !handleUnreachable(e)) error = e instanceof Error ? e.message : String(e);
			} finally {
				removeJob(job);
			}
			if (settings.scrollWhenFinished && finishedId !== void 0) (/* @__PURE__ */ tick()).then(() => scrollToEntry(finishedId));
		}
		function editPrompt(text) {
			if (text === prompt.text) return;
			prompt.text = text;
		}
		function changeModel(model) {
			switchModel(model);
			if (isTurboModel(model)) editPrompt(withoutTurboLora(prompt.text));
		}
		function removeJob(job) {
			for (const preview of job.previews) if (preview.src?.startsWith("blob:")) URL.revokeObjectURL(preview.src);
			const index = jobs.findIndex((queued) => queued.id === job.id);
			if (index !== -1) jobs.splice(index, 1);
		}
		function cancelNewest() {
			const job = newestJob();
			if (!job || !canCancel()) return;
			job.controller.abort();
			if (!job.progress.running) removeJob(job);
		}
		const imageMime = (base64) => base64.startsWith("/9j/") ? "image/jpeg" : base64.startsWith("iVBOR") ? "image/png" : "image/webp";
		let $$settled = true;
		let $$inner_renderer;
		function $$render_inner($$renderer) {
			$$renderer.push(`<div class="flex h-full">`);
			{
				function footer($$renderer) {
					$$renderer.push(`<div class="flex gap-2">`);
					Button($$renderer, {
						variant: generationSettings.shuffleTags ? "default" : "outline",
						size: "icon",
						title: "Shuffle the order of the general tags in each line for every generation. The prompt box isn't changed, the order that was sent is in the image's Text",
						"aria-pressed": generationSettings.shuffleTags,
						onclick: () => generationSettings.shuffleTags = !generationSettings.shuffleTags,
						children: ($$renderer) => {
							$$renderer.push(`<!---->🔀`);
						},
						$$slots: { default: true }
					});
					$$renderer.push(`<!----> `);
					Button($$renderer, {
						class: "relative min-w-0 flex-1 overflow-hidden",
						disabled: !canGenerate(),
						title: currentJob() ? "Queue another generation with the prompt and settings as they are now" : void 0,
						onclick: generateImage,
						children: ($$renderer) => {
							if (currentJob()) {
								$$renderer.push("<!--[0-->");
								const progress = currentJob().progress.fraction(now);
								const status = currentJob().progress.status(now);
								if (progress !== null) $$renderer.push(`<!--[0--><span class="absolute inset-y-0 left-0 bg-primary/40 transition-[width] duration-100 ease-linear"${attr_style("", { width: `${stringify(progress * 100)}%` })}></span>`);
								else $$renderer.push("<!--[-1-->");
								$$renderer.push(`<!--]--> `);
								Spinner($$renderer, { class: "relative" });
								$$renderer.push(`<!----> <span class="relative">Generating${escape_html(status ? ` · ${status}` : "…")}${escape_html(jobs.length > 1 ? ` · +${jobs.length - 1} queued` : "")}</span>`);
							} else if (comfy()) $$renderer.push(`<!--[1-->${escape_html(comfyAddresses().length ? `Generate · ComfyUI${estimate()}` : "No ComfyUI server set")}`);
							else if (!settings.apiKey) $$renderer.push(`<!--[2-->No API key set`);
							else $$renderer.push(`<!--[-1-->Generate · ${escape_html(cost() === null ? "Too large" : `${cost() === 0 ? "Free" : `${cost()} Anlas`}${estimate()}`)}`);
							$$renderer.push(`<!--]-->`);
						},
						$$slots: { default: true }
					});
					$$renderer.push(`<!----> `);
					if (comfy() || canCancel()) {
						$$renderer.push("<!--[0-->");
						Button($$renderer, {
							variant: "destructive",
							title: "Cancel the most recently queued generation",
							disabled: !canCancel(),
							onclick: cancelNewest,
							children: ($$renderer) => {
								$$renderer.push(`<!---->Cancel`);
							},
							$$slots: { default: true }
						});
					} else $$renderer.push("<!--[-1-->");
					$$renderer.push(`<!--]--></div>`);
				}
				BaseSidebar($$renderer, {
					icon: "🪶",
					title: "prompt",
					get open() {
						return drawerOpen;
					},
					set open($$value) {
						drawerOpen = $$value;
						$$settled = false;
					},
					footer,
					children: ($$renderer) => {
						OverlayBox($$renderer, {
							text: prompt.text,
							onedit: editPrompt
						});
						$$renderer.push(`<!----> `);
						PromptEditor($$renderer, {
							placeholder: "Tags",
							countTags: characterCount(prompt.text),
							get value() {
								return prompt.text;
							},
							set value($$value) {
								prompt.text = $$value;
								$$settled = false;
							},
							get selection() {
								return selection;
							},
							set selection($$value) {
								selection = $$value;
								$$settled = false;
							}
						});
						$$renderer.push(`<!----> <div class="flex items-center gap-1">`);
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
						$$renderer.push(`<!----> <div class="ml-auto flex">`);
						Button($$renderer, {
							variant: "ghost",
							size: "icon-xs",
							title: "Undo",
							onpointerdown: (e) => e.preventDefault(),
							onclick: () => void 0,
							children: ($$renderer) => {
								$$renderer.push(`<!---->⏪`);
							},
							$$slots: { default: true }
						});
						$$renderer.push(`<!----> `);
						Button($$renderer, {
							variant: "ghost",
							size: "icon-xs",
							title: "Redo",
							onpointerdown: (e) => e.preventDefault(),
							onclick: () => void 0,
							children: ($$renderer) => {
								$$renderer.push(`<!---->⏩`);
							},
							$$slots: { default: true }
						});
						$$renderer.push(`<!----></div> <button class="ml-auto cursor-pointer text-xs underline decoration-dotted opacity-50 hover:opacity-80">show full prompt</button></div> `);
						ModelBar($$renderer, {
							model: generationSettings.model,
							loras: generationSettings.loras,
							onmodelchange: changeModel,
							onloraschange: (loras) => editPrompt(withDropdownLoras(prompt.text, loras)),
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
						ImageSettings($$renderer, {
							limit: (size) => maxSamples(size.width, size.height, comfy()),
							get size() {
								return generationSettings.size;
							},
							set size($$value) {
								generationSettings.size = $$value;
								$$settled = false;
							},
							get samples() {
								return generationSettings.samples;
							},
							set samples($$value) {
								generationSettings.samples = $$value;
								$$settled = false;
							}
						});
						$$renderer.push(`<!----> `);
						GenerationSettings($$renderer, {
							medium: medium(),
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
						$$renderer.push(`<!----> `);
						if (comfy()) {
							$$renderer.push("<!--[0-->");
							ReferenceImages($$renderer, {});
						} else $$renderer.push("<!--[-1-->");
						$$renderer.push(`<!--]-->`);
					},
					$$slots: {
						footer: true,
						default: true
					}
				});
			}
			$$renderer.push(`<!----> <section class="flex h-full min-w-0 flex-1 max-md:pb-15"><div class="relative flex min-w-0 flex-1 flex-col">`);
			if (viewedJob()?.options.setup) {
				$$renderer.push("<!--[0-->");
				GenerationInfo($$renderer, {
					setup: viewedJob().options.setup,
					size: viewedJob().size,
					seed: viewedJob().options.setup.params.seed,
					seconds: null
				});
			} else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--> `);
			if (history.items.length || jobs.length) {
				$$renderer.push(`<!--[0--><div${attr_class(clsx([
					"flex min-h-0 flex-1 snap-mandatory [overflow-anchor:none] [scrollbar-width:none]",
					isDesktop.current ? "snap-y flex-col gap-[10dvh] overflow-y-auto" : "snap-x gap-4 overflow-x-auto",
					focused && !isDesktop.current && "overflow-hidden!"
				]))}><!--[-->`);
				const each_array = ensure_array_like(reversedJobs());
				for (let $$index = 0, $$length = each_array.length; $$index < $$length; $$index++) {
					let job = each_array[$$index];
					const status = job.progress.status(now);
					$$renderer.push(`<div class="relative h-full w-full shrink-0 snap-start snap-always"${attr("data-job", job.id)}>`);
					GenerationView($$renderer, {
						pending: true,
						size: job.size,
						images: job.previews,
						prompt: job.options.promptText
					});
					$$renderer.push(`<!----> `);
					if (status) {
						$$renderer.push("<!--[0-->");
						Badge($$renderer, {
							variant: "secondary",
							class: "absolute top-3 left-1/2 -translate-x-1/2 text-sm whitespace-nowrap",
							children: ($$renderer) => {
								$$renderer.push(`<!---->${escape_html(status)}`);
							},
							$$slots: { default: true }
						});
					} else $$renderer.push("<!--[-1-->");
					$$renderer.push(`<!--]--></div>`);
				}
				$$renderer.push(`<!--]--> <!--[-->`);
				const each_array_1 = ensure_array_like(history.items);
				for (let $$index_1 = 0, $$length = each_array_1.length; $$index_1 < $$length; $$index_1++) {
					let entry = each_array_1[$$index_1];
					$$renderer.push(`<div class="h-full w-full shrink-0 snap-start snap-always"${attr("data-id", entry.id)}>`);
					GenerationView($$renderer, {
						images: entry.images,
						size: entry,
						prompt: entry.prompt_text,
						focusedId: focused?.entryId === entry.id ? focused.imageId : null,
						slideDirection: focused?.entryId === entry.id ? focused.direction : 0,
						onfocus: (imageId) => focused = imageId === null ? null : {
							entryId: entry.id,
							imageId,
							direction: 0
						},
						onswipe: stepImage
					});
					$$renderer.push(`<!----></div>`);
				}
				$$renderer.push(`<!--]--></div>`);
			} else $$renderer.push(`<!--[-1--><p class="grid flex-1 place-items-center opacity-50">No generations yet!</p>`);
			$$renderer.push(`<!--]--> `);
			$$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--> `);
			if (error) $$renderer.push(`<!--[0--><div class="absolute inset-x-2 bottom-2 rounded-lg border border-destructive/40 bg-destructive/15 p-3 text-sm text-destructive">${escape_html(error)}</div>`);
			else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--></div> <div class="relative z-20 h-full">`);
			CollapseTab($$renderer, {
				side: "left",
				title: settings.historyOpen ? "Hide history" : "Show history",
				onclick: () => settings.historyOpen = !settings.historyOpen,
				children: ($$renderer) => {
					$$renderer.push(`<!---->🕘`);
				},
				$$slots: { default: true }
			});
			$$renderer.push(`<!----> `);
			if (settings.historyOpen) {
				$$renderer.push(`<!--[0--><div class="h-full">`);
				HistoryPanel($$renderer, {
					pending: reversedJobs(),
					now,
					onselect: scrollToEntry,
					onselectpending: (id) => (`${id}`, void 0)
				});
				$$renderer.push(`<!----></div>`);
			} else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--></div></section></div> `);
			PromptPreview($$renderer, {
				get open() {
					return previewOpen;
				},
				set open($$value) {
					previewOpen = $$value;
					$$settled = false;
				}
			});
			$$renderer.push(`<!---->`);
		}
		do {
			$$settled = true;
			$$inner_renderer = $$renderer.copy();
			$$render_inner($$inner_renderer);
		} while (!$$settled);
		$$renderer.subsume($$inner_renderer);
	});
}
export { CreateOverlay as n, _page as t };
