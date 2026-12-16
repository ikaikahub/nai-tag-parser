import { C as attr, E as escape_html, I as snapshot, S as setContext, U as run, _ as spread_props, b as getContext, c as attr_class, f as bind_props, h as ensure_array_like, l as attr_style, p as derived, u as attributes, v as stringify, w as clsx } from "../../chunks/internal.js";
import { $ as fromStored, A as imagelessPromptTexts, B as probeComfyServers, Ct as withLoraList, Gt as buildPrompt, Ht as normalizeServerAddress, I as comfyOptions, L as comfyServerStatus, Lr as SvelteSet, N as saveGeneration, Nt as settings, Pt as persisted, R as comfyUnavailable, St as withDefaultParams, Ut as fromOldSyntax, V as refreshComfyOptions, Vt as loraName, X as addChunkOverlays, Z as changedOverlays, a as buildGeneration, an as parseTags, cn as SonnerState, ct as takeOverlayVersion, dn as cn$1, dt as withSavedCharacterTags, en as renameSpans, et as importOverlays, fn as Icon, ft as generationSettings, hn as cn, in as joinTags, j as isComfyRecord, jt as comfyAddresses, mt as loraAliases, nt as overlayStore, on as tagKey, pn as Button, sn as Loader_circle, tn as tagKeys, tt as overlayAdditions, un as toastState, ut as withNewSyntax, vt as prompt, zt as comfyModel } from "../../chunks/check.js";
import { M as account, N as refreshAccount, U as Badge, W as Switch, z as setFavourite } from "../../chunks/PresetMenus.js";
import { a as Dialog, i as Info, r as PromptText } from "../../chunks/SelectMenu.js";
import { a as Popover_content, i as Popover_trigger, o as Input, r as Popover } from "../../chunks/checkbox.js";
import { t as _page } from "../../chunks/_page.js";
import { n as CreateOverlay, t as _page$1 } from "../../chunks/_page2.js";
import { r as asset, t as page } from "../../chunks/state.js";
import "../../chunks/promptGenerator.svelte.js";
import { t as _page$2 } from "../../chunks/_page3.js";
import { t as _page$3 } from "../../chunks/_page4.js";
import { getVersion } from "@tauri-apps/api/app";
import { openUrl } from "@tauri-apps/plugin-opener";
import { relaunch } from "@tauri-apps/plugin-process";
import { check } from "@tauri-apps/plugin-updater";
import "@tauri-apps/api/event";
import { invoke } from "@tauri-apps/api/core";
import { open, save } from "@tauri-apps/plugin-dialog";
import { readTextFile, writeTextFile } from "@tauri-apps/plugin-fs";
// src/lib/components/ui/kbd/kbd.svelte
function Kbd($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { ref = null, class: className, children, $$slots, $$events, ...restProps } = $$props;
		$$renderer.push(`<kbd${attributes({
			"data-slot": "kbd",
			class: clsx(cn("bg-muted text-muted-foreground in-data-[slot=tooltip-content]:bg-background/20 in-data-[slot=tooltip-content]:text-background dark:in-data-[slot=tooltip-content]:bg-background/10 h-5 w-fit min-w-5 gap-1 rounded-sm px-1 font-sans text-xs font-medium [&_svg:not([class*='size-'])]:size-3 pointer-events-none inline-flex items-center justify-center select-none", className)),
			...restProps
		})}>`);
		children?.($$renderer);
		$$renderer.push(`<!----></kbd>`);
		bind_props($$props, { ref });
	});
}
// node_modules/.pnpm/svelte-sonner@1.2.3_svelte@5.57.3/node_modules/svelte-sonner/dist/Loader.svelte
var bars = Array(12).fill(0);
function Loader($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { visible, class: className } = $$props;
		$$renderer.push(`<div${attr_class(clsx(["sonner-loading-wrapper", className].filter(Boolean).join(" ")))}${attr("data-visible", visible)}><div class="sonner-spinner"><!--[-->`);
		const each_array = ensure_array_like(bars);
		for (let i = 0, $$length = each_array.length; i < $$length; i++) {
			each_array[i];
			$$renderer.push(`<div class="sonner-loading-bar"></div>`);
		}
		$$renderer.push(`<!--]--></div></div>`);
	});
}
// node_modules/.pnpm/svelte-sonner@1.2.3_svelte@5.57.3/node_modules/svelte-sonner/dist/internal/ctx.js
var Context = class {
	#name;
	#key;
	constructor(name) {
		this.#name = name;
		this.#key = Symbol(name);
	}
	get() {
		const context = getContext(this.#key);
		if (context === void 0) throw new Error(`Context "${this.#name}" not found`);
		return context;
	}
	set(context) {
		return setContext(this.#key, context);
	}
};
new Context("richColorsContext");
var sonnerContext = new Context("<Toaster/>");
// node_modules/.pnpm/svelte-sonner@1.2.3_svelte@5.57.3/node_modules/svelte-sonner/dist/types.js
function isAction(action) {
	return action.label !== void 0;
}
// node_modules/.pnpm/svelte-sonner@1.2.3_svelte@5.57.3/node_modules/svelte-sonner/dist/internal/use-document-hidden.svelte.js
function useDocumentHidden() {
	let current = typeof document !== "undefined" ? document.hidden : false;
	return { get current() {
		return current;
	} };
}
// node_modules/.pnpm/svelte-sonner@1.2.3_svelte@5.57.3/node_modules/svelte-sonner/dist/Toast.svelte
var TOAST_LIFETIME$1 = 4e3;
var GAP$1 = 14;
var TIME_BEFORE_UNMOUNT = 200;
var DEFAULT_TOAST_CLASSES = {
	toast: "",
	title: "",
	description: "",
	loader: "",
	closeButton: "",
	cancelButton: "",
	actionButton: "",
	action: "",
	warning: "",
	error: "",
	success: "",
	default: "",
	info: "",
	loading: ""
};
function getDefaultSwipeDirections(position) {
	const [y, x] = position.split("-");
	const directions = [];
	if (y) directions.push(y);
	if (x) directions.push(x);
	return directions;
}
function Toast($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { toast, index, expanded, invert: invertFromToaster, position, visibleToasts, expandByDefault, closeButton: closeButtonFromToaster, interacting, cancelButtonStyle = "", actionButtonStyle = "", duration: durationFromToaster, descriptionClass = "", classes: classesProp, unstyled = false, loadingIcon, successIcon, errorIcon, warningIcon, closeIcon, infoIcon, defaultRichColors = false, gap = GAP$1, swipeDirections: swipeDirectionsProp, closeButtonAriaLabel, pauseWhenPageIsHidden, $$slots, $$events, ...restProps } = $$props;
		const defaultClasses = { ...DEFAULT_TOAST_CLASSES };
		let mounted = false;
		let removed = false;
		let swiping = false;
		let swipeOut = false;
		let isSwiped = false;
		let offsetBeforeRemove = 0;
		let initialHeight = 0;
		toast.duration;
		let swipeOutDirection = null;
		const isFront = derived(() => index === 0);
		const isVisible = derived(() => index + 1 <= visibleToasts);
		const toastType = derived(() => toast.type);
		const dismissible = derived(() => toast.dismissible !== void 0 ? toast.dismissible !== false : toast.dismissable !== false);
		const toastClass = derived(() => toast.class || "");
		const toastDescriptionClass = derived(() => toast.descriptionClass || "");
		const relevantHeights = derived(() => toastState.heights.filter((height) => height.toasterId === toast.toasterId && height.position === position));
		const heightIndex = derived(() => {
			const idx = relevantHeights().findIndex((height) => height.toastId === toast.id);
			return idx === -1 ? 0 : idx;
		});
		const closeButton = derived(() => toast.closeButton ?? closeButtonFromToaster);
		const duration = derived(() => toast.duration ?? durationFromToaster ?? TOAST_LIFETIME$1);
		const coords = derived(() => position.split("-"));
		derived(() => swipeDirectionsProp ?? getDefaultSwipeDirections(position));
		const toastsHeightBefore = derived(() => relevantHeights().reduce((prev, curr, reducerIndex) => {
			if (reducerIndex >= heightIndex()) return prev;
			return prev + curr.height;
		}, 0));
		useDocumentHidden();
		const invert = derived(() => toast.invert || invertFromToaster);
		const disabled = derived(() => toastType() === "loading");
		const classes = derived(() => ({
			...defaultClasses,
			...classesProp
		}));
		derived(() => toast.title);
		derived(() => toast.description);
		const offset = derived(() => Math.round(heightIndex() * gap + toastsHeightBefore()));
		function deleteToast() {
			removed = true;
			offsetBeforeRemove = offset();
			toastState.removeHeight(toast.id);
			toastState.markDismissed(toast.id);
			toastState.scheduleRemoval(toast.id, TIME_BEFORE_UNMOUNT);
		}
		derived(() => toast.promise && toastType() === "loading" || duration() === Number.POSITIVE_INFINITY);
		const icon = derived(() => {
			if (toast.icon) return toast.icon;
			if (toastType() === "success") return successIcon;
			if (toastType() === "error") return errorIcon;
			if (toastType() === "warning") return warningIcon;
			if (toastType() === "info") return infoIcon;
			if (toastType() === "loading") return loadingIcon;
			return null;
		});
		function LoadingIcon($$renderer) {
			if (loadingIcon) {
				$$renderer.push(`<!--[0--><div${attr_class(clsx(cn$1(classes()?.loader, toast?.classes?.loader, "sonner-loader")))}${attr("data-visible", toastType() === "loading")}>`);
				loadingIcon($$renderer);
				$$renderer.push(`<!----></div>`);
			} else {
				$$renderer.push("<!--[-1-->");
				Loader($$renderer, {
					class: cn$1(classes()?.loader, toast.classes?.loader),
					visible: toastType() === "loading"
				});
			}
			$$renderer.push(`<!--]-->`);
		}
		$$renderer.push(`<li${attr("tabindex", 0)}${attr_class(clsx(cn$1(restProps.class, toastClass(), classes()?.toast, toast?.classes?.toast, classes()?.[toastType()], toast?.classes?.[toastType()])))}${attr("aria-live", toast.important ? "assertive" : "polite")} aria-atomic="true" data-sonner-toast=""${attr("data-rich-colors", toast.richColors ?? defaultRichColors)}${attr("data-styled", !(toast.component || toast.unstyled || unstyled))}${attr("data-mounted", mounted)}${attr("data-promise", Boolean(toast.promise))}${attr("data-swiped", isSwiped)}${attr("data-removed", removed)}${attr("data-visible", isVisible())}${attr("data-y-position", coords()[0])}${attr("data-x-position", coords()[1])}${attr("data-index", index)}${attr("data-front", isFront())}${attr("data-swiping", swiping)}${attr("data-dismissible", dismissible())}${attr("data-type", toastType())}${attr("data-invert", invert())}${attr("data-swipe-out", swipeOut)}${attr("data-swipe-direction", swipeOutDirection)}${attr("data-expanded", Boolean(expanded || expandByDefault && mounted))}${attr_style(`${restProps.style} ${toast.style}`, {
			"--index": index,
			"--toasts-before": index,
			"--z-index": toastState.toasts.length - index,
			"--offset": `${removed ? offsetBeforeRemove : offset()}px`,
			"--initial-height": expandByDefault ? "auto" : `${initialHeight}px`
		})}>`);
		if (closeButton() && !toast.component && toastType() !== "loading" && closeIcon !== null) {
			$$renderer.push(`<!--[0--><button${attr("aria-label", closeButtonAriaLabel)}${attr("data-disabled", disabled())} data-close-button=""${attr_class(clsx(cn$1(classes()?.closeButton, toast?.classes?.closeButton)))}>`);
			closeIcon?.($$renderer);
			$$renderer.push(`<!----></button>`);
		} else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--> `);
		if (toast.component) {
			$$renderer.push("<!--[0-->");
			const Component = toast.component;
			if (Component) {
				$$renderer.push("<!--[-->");
				Component($$renderer, spread_props([toast.componentProps, { closeToast: deleteToast }]));
				$$renderer.push("<!--]-->");
			} else {
				$$renderer.push("<!--[!-->");
				$$renderer.push("<!--]-->");
			}
		} else {
			$$renderer.push("<!--[-1-->");
			if ((toastType() || toast.icon || toast.promise) && toast.icon !== null && (icon() !== null || toast.icon)) {
				$$renderer.push(`<!--[0--><div data-icon=""${attr_class(clsx(cn$1(classes()?.icon, toast?.classes?.icon)))}>`);
				if (toastType() === "loading") {
					$$renderer.push("<!--[0-->");
					if (toast.icon) {
						$$renderer.push("<!--[0-->");
						if (toast.icon) {
							$$renderer.push("<!--[-->");
							toast.icon($$renderer, {});
							$$renderer.push("<!--]-->");
						} else {
							$$renderer.push("<!--[!-->");
							$$renderer.push("<!--]-->");
						}
					} else {
						$$renderer.push("<!--[-1-->");
						LoadingIcon($$renderer);
					}
					$$renderer.push(`<!--]-->`);
				} else if (toast.promise) {
					$$renderer.push("<!--[1-->");
					LoadingIcon($$renderer);
				} else $$renderer.push("<!--[-1-->");
				$$renderer.push(`<!--]--> `);
				if (toastType() !== "loading") {
					$$renderer.push("<!--[0-->");
					if (toast.icon) {
						$$renderer.push("<!--[0-->");
						if (toast.icon) {
							$$renderer.push("<!--[-->");
							toast.icon($$renderer, {});
							$$renderer.push("<!--]-->");
						} else {
							$$renderer.push("<!--[!-->");
							$$renderer.push("<!--]-->");
						}
					} else if (toastType() === "success") {
						$$renderer.push("<!--[1-->");
						successIcon?.($$renderer);
						$$renderer.push(`<!---->`);
					} else if (toastType() === "error") {
						$$renderer.push("<!--[2-->");
						errorIcon?.($$renderer);
						$$renderer.push(`<!---->`);
					} else if (toastType() === "warning") {
						$$renderer.push("<!--[3-->");
						warningIcon?.($$renderer);
						$$renderer.push(`<!---->`);
					} else if (toastType() === "info") {
						$$renderer.push("<!--[4-->");
						infoIcon?.($$renderer);
						$$renderer.push(`<!---->`);
					} else $$renderer.push("<!--[-1-->");
					$$renderer.push(`<!--]-->`);
				} else $$renderer.push("<!--[-1-->");
				$$renderer.push(`<!--]--></div>`);
			} else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--> <div data-content=""${attr_class(clsx(cn$1(classes()?.content, toast?.classes?.content)))}><div data-title=""${attr_class(clsx(cn$1(classes()?.title, toast?.classes?.title)))}>`);
			if (toast.title) {
				$$renderer.push("<!--[0-->");
				if (typeof toast.title !== "string") {
					$$renderer.push("<!--[0-->");
					const Title = toast.title;
					if (Title) {
						$$renderer.push("<!--[-->");
						Title($$renderer, spread_props([toast.componentProps]));
						$$renderer.push("<!--]-->");
					} else {
						$$renderer.push("<!--[!-->");
						$$renderer.push("<!--]-->");
					}
				} else $$renderer.push(`<!--[-1-->${escape_html(toast.title)}`);
				$$renderer.push(`<!--]-->`);
			} else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--></div> `);
			if (toast.description) {
				$$renderer.push(`<!--[0--><div data-description=""${attr_class(clsx(cn$1(descriptionClass, toastDescriptionClass(), classes()?.description, toast.classes?.description)))}>`);
				if (typeof toast.description !== "string") {
					$$renderer.push("<!--[0-->");
					const Description = toast.description;
					if (Description) {
						$$renderer.push("<!--[-->");
						Description($$renderer, spread_props([toast.componentProps]));
						$$renderer.push("<!--]-->");
					} else {
						$$renderer.push("<!--[!-->");
						$$renderer.push("<!--]-->");
					}
				} else $$renderer.push(`<!--[-1-->${escape_html(toast.description)}`);
				$$renderer.push(`<!--]--></div>`);
			} else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--></div> `);
			if (toast.cancel) {
				$$renderer.push("<!--[0-->");
				if (typeof toast.cancel === "function") {
					$$renderer.push("<!--[0-->");
					if (toast.cancel) {
						$$renderer.push("<!--[-->");
						toast.cancel($$renderer, {});
						$$renderer.push("<!--]-->");
					} else {
						$$renderer.push("<!--[!-->");
						$$renderer.push("<!--]-->");
					}
				} else if (isAction(toast.cancel)) $$renderer.push(`<!--[1--><button data-button="" data-cancel=""${attr_style(toast.cancelButtonStyle ?? cancelButtonStyle)}${attr_class(clsx(cn$1(classes()?.cancelButton, toast?.classes?.cancelButton)))}>${escape_html(toast.cancel.label)}</button>`);
				else $$renderer.push("<!--[-1-->");
				$$renderer.push(`<!--]-->`);
			} else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--> `);
			if (toast.action) {
				$$renderer.push("<!--[0-->");
				if (typeof toast.action === "function") {
					$$renderer.push("<!--[0-->");
					if (toast.action) {
						$$renderer.push("<!--[-->");
						toast.action($$renderer, {});
						$$renderer.push("<!--]-->");
					} else {
						$$renderer.push("<!--[!-->");
						$$renderer.push("<!--]-->");
					}
				} else if (isAction(toast.action)) $$renderer.push(`<!--[1--><button data-button=""${attr_style(toast.actionButtonStyle ?? actionButtonStyle)}${attr_class(clsx(cn$1(classes()?.actionButton, toast?.classes?.actionButton)))}>${escape_html(toast.action.label)}</button>`);
				else $$renderer.push("<!--[-1-->");
				$$renderer.push(`<!--]-->`);
			} else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]-->`);
		}
		$$renderer.push(`<!--]--></li>`);
	});
}
// node_modules/.pnpm/svelte-sonner@1.2.3_svelte@5.57.3/node_modules/svelte-sonner/dist/icons/SuccessIcon.svelte
function SuccessIcon($$renderer) {
	$$renderer.push(`<svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" height="20" width="20" data-sonner-success-icon=""><path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.857-9.809a.75.75 0 00-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 10-1.06 1.061l2.5 2.5a.75.75 0 001.137-.089l4-5.5z" clip-rule="evenodd"></path></svg>`);
}
// node_modules/.pnpm/svelte-sonner@1.2.3_svelte@5.57.3/node_modules/svelte-sonner/dist/icons/ErrorIcon.svelte
function ErrorIcon($$renderer) {
	$$renderer.push(`<svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" height="20" width="20" data-sonner-error-icon=""><path fill-rule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-8-5a.75.75 0 01.75.75v4.5a.75.75 0 01-1.5 0v-4.5A.75.75 0 0110 5zm0 10a1 1 0 100-2 1 1 0 000 2z" clip-rule="evenodd"></path></svg>`);
}
// node_modules/.pnpm/svelte-sonner@1.2.3_svelte@5.57.3/node_modules/svelte-sonner/dist/icons/WarningIcon.svelte
function WarningIcon($$renderer) {
	$$renderer.push(`<svg aria-hidden="true" viewBox="0 0 64 64" fill="currentColor" height="20" width="20" data-sonner-warning-icon="" xmlns="http://www.w3.org/2000/svg"><path d="M32.427,7.987c2.183,0.124 4,1.165 5.096,3.281l17.936,36.208c1.739,3.66 -0.954,8.585 -5.373,8.656l-36.119,0c-4.022,-0.064 -7.322,-4.631 -5.352,-8.696l18.271,-36.207c0.342,-0.65 0.498,-0.838 0.793,-1.179c1.186,-1.375 2.483,-2.111 4.748,-2.063Zm-0.295,3.997c-0.687,0.034 -1.316,0.419 -1.659,1.017c-6.312,11.979 -12.397,24.081 -18.301,36.267c-0.546,1.225 0.391,2.797 1.762,2.863c12.06,0.195 24.125,0.195 36.185,0c1.325,-0.064 2.321,-1.584 1.769,-2.85c-5.793,-12.184 -11.765,-24.286 -17.966,-36.267c-0.366,-0.651 -0.903,-1.042 -1.79,-1.03Z"></path><path d="M33.631,40.581l-3.348,0l-0.368,-16.449l4.1,0l-0.384,16.449Zm-3.828,5.03c0,-0.609 0.197,-1.113 0.592,-1.514c0.396,-0.4 0.935,-0.601 1.618,-0.601c0.684,0 1.223,0.201 1.618,0.601c0.395,0.401 0.593,0.905 0.593,1.514c0,0.587 -0.193,1.078 -0.577,1.473c-0.385,0.395 -0.929,0.593 -1.634,0.593c-0.705,0 -1.249,-0.198 -1.634,-0.593c-0.384,-0.395 -0.576,-0.886 -0.576,-1.473Z"></path></svg>`);
}
// node_modules/.pnpm/svelte-sonner@1.2.3_svelte@5.57.3/node_modules/svelte-sonner/dist/icons/InfoIcon.svelte
function InfoIcon($$renderer) {
	$$renderer.push(`<svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" height="20" width="20" data-sonner-info-icon=""><path fill-rule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a.75.75 0 000 1.5h.253a.25.25 0 01.244.304l-.459 2.066A1.75 1.75 0 0010.747 15H11a.75.75 0 000-1.5h-.253a.25.25 0 01-.244-.304l.459-2.066A1.75 1.75 0 009.253 9H9z" clip-rule="evenodd"></path></svg>`);
}
// node_modules/.pnpm/svelte-sonner@1.2.3_svelte@5.57.3/node_modules/svelte-sonner/dist/icons/CloseIcon.svelte
function CloseIcon($$renderer) {
	$$renderer.push(`<svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" data-sonner-close-icon=""><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>`);
}
// node_modules/.pnpm/svelte-sonner@1.2.3_svelte@5.57.3/node_modules/svelte-sonner/dist/Toaster.svelte
var VISIBLE_TOASTS_AMOUNT = 3;
var VIEWPORT_OFFSET = "24px";
var MOBILE_VIEWPORT_OFFSET = "16px";
var TOAST_LIFETIME = 4e3;
var TOAST_WIDTH = 356;
var GAP = 14;
var DARK = "dark";
var LIGHT = "light";
function getOffsetObject(defaultOffset, mobileOffset) {
	const styles = {};
	[defaultOffset, mobileOffset].forEach((offset, index) => {
		const isMobile = index === 1;
		const prefix = isMobile ? "--mobile-offset" : "--offset";
		const defaultValue = isMobile ? MOBILE_VIEWPORT_OFFSET : VIEWPORT_OFFSET;
		function assignAll(offset) {
			[
				"top",
				"right",
				"bottom",
				"left"
			].forEach((key) => {
				styles[`${prefix}-${key}`] = typeof offset === "number" ? `${offset}px` : offset;
			});
		}
		if (typeof offset === "number" || typeof offset === "string") assignAll(offset);
		else if (typeof offset === "object") [
			"top",
			"right",
			"bottom",
			"left"
		].forEach((key) => {
			const value = offset[key];
			if (value === void 0) styles[`${prefix}-${key}`] = defaultValue;
			else styles[`${prefix}-${key}`] = typeof value === "number" ? `${value}px` : value;
		});
		else assignAll(defaultValue);
	});
	return styles;
}
function Toaster($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		function getInitialTheme(t) {
			if (t !== "system") return t;
			if (typeof window !== "undefined") {
				if (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) return DARK;
				return LIGHT;
			}
			return LIGHT;
		}
		let { id, invert = false, position = "bottom-right", hotkey = ["altKey", "KeyT"], expand = false, closeButton = false, offset = VIEWPORT_OFFSET, mobileOffset = MOBILE_VIEWPORT_OFFSET, theme = "light", richColors = false, duration = TOAST_LIFETIME, visibleToasts = VISIBLE_TOASTS_AMOUNT, toastOptions = {}, dir = "auto", gap = GAP, swipeDirections, pauseWhenPageIsHidden = false, loadingIcon: loadingIconProp, successIcon: successIconProp, errorIcon: errorIconProp, warningIcon: warningIconProp, closeIcon: closeIconProp, infoIcon: infoIconProp, containerAriaLabel = "Notifications", class: className, closeButtonAriaLabel = "Close toast", onblur, onfocus, onmouseenter, onmousemove, onmouseleave, ondragend, onpointerdown, onpointerup, $$slots, $$events, ...restProps } = $$props;
		function getDocumentDirection() {
			if (dir !== "auto") return dir;
			if (typeof window === "undefined") return "ltr";
			if (typeof document === "undefined") return "ltr";
			const dirAttribute = document.documentElement.getAttribute("dir");
			if (dirAttribute === "auto" || !dirAttribute) {
				run(() => dir = window.getComputedStyle(document.documentElement).direction ?? "ltr");
				return dir;
			}
			run(() => dir = dirAttribute);
			return dirAttribute;
		}
		const filteredToasts = derived(() => id ? toastState.toasts.filter((toast) => toast.toasterId === id) : toastState.toasts.filter((toast) => !toast.toasterId));
		const possiblePositions = derived(() => Array.from(new Set([position, ...filteredToasts().filter((toast) => toast.position).map((toast) => toast.position)].filter(Boolean))));
		let expanded = false;
		let interacting = false;
		let actualTheme = getInitialTheme(theme);
		const hotkeyLabel = derived(() => hotkey.join("+").replace(/Key/g, "").replace(/Digit/g, ""));
		sonnerContext.set(new SonnerState());
		$$renderer.push(`<section${attr("aria-label", `${stringify(containerAriaLabel)} ${stringify(hotkeyLabel())}`)}${attr("tabindex", -1)} aria-live="polite" aria-relevant="additions text" aria-atomic="false">`);
		if (filteredToasts().length > 0) {
			$$renderer.push(`<!--[0--><!--[-->`);
			const each_array = ensure_array_like(possiblePositions());
			for (let index = 0, $$length = each_array.length; index < $$length; index++) {
				let position = each_array[index];
				const [y, x] = position.split("-");
				const offsetObject = getOffsetObject(offset, mobileOffset);
				const frontHeight = toastState.heights.find((height) => height.toasterId === id && height.position === position)?.height ?? 0;
				$$renderer.push(`<ol${attributes({
					tabindex: -1,
					dir: getDocumentDirection(),
					class: clsx(className),
					"data-sonner-toaster": true,
					"data-sonner-theme": actualTheme,
					"data-y-position": y,
					"data-x-position": x,
					style: restProps.style,
					...restProps
				}, void 0, void 0, {
					"--front-toast-height": `${frontHeight}px`,
					"--width": `${TOAST_WIDTH}px`,
					"--gap": `${gap}px`,
					"--offset-top": offsetObject["--offset-top"],
					"--offset-right": offsetObject["--offset-right"],
					"--offset-bottom": offsetObject["--offset-bottom"],
					"--offset-left": offsetObject["--offset-left"],
					"--mobile-offset-top": offsetObject["--mobile-offset-top"],
					"--mobile-offset-right": offsetObject["--mobile-offset-right"],
					"--mobile-offset-bottom": offsetObject["--mobile-offset-bottom"],
					"--mobile-offset-left": offsetObject["--mobile-offset-left"]
				})}><!--[-->`);
				const each_array_1 = ensure_array_like(filteredToasts().filter((toast) => !toast.position && index === 0 || toast.position === position));
				for (let index = 0, $$length = each_array_1.length; index < $$length; index++) {
					let toast = each_array_1[index];
					{
						function successIcon($$renderer) {
							if (successIconProp) {
								$$renderer.push("<!--[0-->");
								successIconProp?.($$renderer);
								$$renderer.push(`<!---->`);
							} else if (successIconProp !== null) {
								$$renderer.push("<!--[1-->");
								SuccessIcon($$renderer, {});
							} else $$renderer.push("<!--[-1-->");
							$$renderer.push(`<!--]-->`);
						}
						function errorIcon($$renderer) {
							if (errorIconProp) {
								$$renderer.push("<!--[0-->");
								errorIconProp?.($$renderer);
								$$renderer.push(`<!---->`);
							} else if (errorIconProp !== null) {
								$$renderer.push("<!--[1-->");
								ErrorIcon($$renderer, {});
							} else $$renderer.push("<!--[-1-->");
							$$renderer.push(`<!--]-->`);
						}
						function warningIcon($$renderer) {
							if (warningIconProp) {
								$$renderer.push("<!--[0-->");
								warningIconProp?.($$renderer);
								$$renderer.push(`<!---->`);
							} else if (warningIconProp !== null) {
								$$renderer.push("<!--[1-->");
								WarningIcon($$renderer, {});
							} else $$renderer.push("<!--[-1-->");
							$$renderer.push(`<!--]-->`);
						}
						function infoIcon($$renderer) {
							if (infoIconProp) {
								$$renderer.push("<!--[0-->");
								infoIconProp?.($$renderer);
								$$renderer.push(`<!---->`);
							} else if (infoIconProp !== null) {
								$$renderer.push("<!--[1-->");
								InfoIcon($$renderer, {});
							} else $$renderer.push("<!--[-1-->");
							$$renderer.push(`<!--]-->`);
						}
						function closeIcon($$renderer) {
							if (closeIconProp) {
								$$renderer.push("<!--[0-->");
								closeIconProp?.($$renderer);
								$$renderer.push(`<!---->`);
							} else if (closeIconProp !== null) {
								$$renderer.push("<!--[1-->");
								CloseIcon($$renderer, {});
							} else $$renderer.push("<!--[-1-->");
							$$renderer.push(`<!--]-->`);
						}
						Toast($$renderer, {
							index,
							toast,
							defaultRichColors: richColors,
							duration: toastOptions?.duration ?? duration,
							class: toastOptions?.class ?? "",
							descriptionClass: toastOptions?.descriptionClass || "",
							invert,
							visibleToasts,
							closeButton: toastOptions?.closeButton ?? closeButton,
							interacting,
							position,
							gap,
							style: toastOptions?.style ?? "",
							classes: toastOptions.classes || {},
							unstyled: toastOptions.unstyled ?? false,
							cancelButtonStyle: toastOptions?.cancelButtonStyle ?? "",
							actionButtonStyle: toastOptions?.actionButtonStyle ?? "",
							closeButtonAriaLabel: toastOptions?.closeButtonAriaLabel ?? closeButtonAriaLabel,
							expandByDefault: expand,
							expanded,
							swipeDirections,
							pauseWhenPageIsHidden,
							loadingIcon: loadingIconProp,
							successIcon,
							errorIcon,
							warningIcon,
							infoIcon,
							closeIcon,
							$$slots: {
								successIcon: true,
								errorIcon: true,
								warningIcon: true,
								infoIcon: true,
								closeIcon: true
							}
						});
					}
				}
				$$renderer.push(`<!--]--></ol>`);
			}
			$$renderer.push(`<!--]-->`);
		} else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--></section>`);
	});
}
// node_modules/.pnpm/@lucide+svelte@1.84.0_svelte@5.57.3/node_modules/@lucide/svelte/dist/icons/circle-check.svelte
var __iconData$4 = {
	"name": "circle-check",
	"size": 24,
	"node": [["circle", {
		"cx": "12",
		"cy": "12",
		"r": "10"
	}], ["path", { "d": "m16 9-5.5 5.5L8 12" }]],
	"aliases": ["check-circle-2"]
};
__iconData$4.node;
function Circle_check($$renderer, $$props) {
	let { $$slots, $$events, ...props } = $$props;
	Icon($$renderer, spread_props([props, { icon: __iconData$4 }]));
}
// node_modules/.pnpm/@lucide+svelte@1.84.0_svelte@5.57.3/node_modules/@lucide/svelte/dist/icons/octagon-x.svelte
var __iconData$3 = {
	"name": "octagon-x",
	"size": 24,
	"node": [
		["path", { "d": "m15 9-6 6" }],
		["path", { "d": "M2.586 16.726A2 2 0 0 1 2 15.312V8.688a2 2 0 0 1 .586-1.414l4.688-4.688A2 2 0 0 1 8.688 2h6.624a2 2 0 0 1 1.414.586l4.688 4.688A2 2 0 0 1 22 8.688v6.624a2 2 0 0 1-.586 1.414l-4.688 4.688a2 2 0 0 1-1.414.586H8.688a2 2 0 0 1-1.414-.586z" }],
		["path", { "d": "m9 9 6 6" }]
	],
	"aliases": ["x-octagon"]
};
__iconData$3.node;
function Octagon_x($$renderer, $$props) {
	let { $$slots, $$events, ...props } = $$props;
	Icon($$renderer, spread_props([props, { icon: __iconData$3 }]));
}
// node_modules/.pnpm/@lucide+svelte@1.84.0_svelte@5.57.3/node_modules/@lucide/svelte/dist/icons/triangle-exclamation-point.svelte
var __iconData$2 = {
	"name": "triangle-exclamation-point",
	"size": 24,
	"node": [
		["path", { "d": "m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3" }],
		["path", { "d": "M12 9v4" }],
		["path", { "d": "M12 17h.01" }]
	],
	"aliases": ["alert-triangle", "triangle-alert"]
};
__iconData$2.node;
function Triangle_exclamation_point($$renderer, $$props) {
	let { $$slots, $$events, ...props } = $$props;
	Icon($$renderer, spread_props([props, { icon: __iconData$2 }]));
}
// src/lib/components/ui/sonner/sonner.svelte
function Sonner_1($$renderer, $$props) {
	let { $$slots, $$events, ...restProps } = $$props;
	{
		function loadingIcon($$renderer) {
			Loader_circle($$renderer, { class: "size-4 animate-spin" });
		}
		function successIcon($$renderer) {
			Circle_check($$renderer, { class: "size-4" });
		}
		function errorIcon($$renderer) {
			Octagon_x($$renderer, { class: "size-4" });
		}
		function infoIcon($$renderer) {
			Info($$renderer, { class: "size-4" });
		}
		function warningIcon($$renderer) {
			Triangle_exclamation_point($$renderer, { class: "size-4" });
		}
		Toaster($$renderer, spread_props([
			{
				theme: "dark",
				class: "toaster group",
				style: "--normal-bg: var(--color-popover); --normal-text: var(--color-popover-foreground); --normal-border: var(--color-border);",
				toastOptions: { classes: { toast: "cn-toast" } }
			},
			restProps,
			{
				loadingIcon,
				successIcon,
				errorIcon,
				infoIcon,
				warningIcon,
				$$slots: {
					loadingIcon: true,
					successIcon: true,
					errorIcon: true,
					infoIcon: true,
					warningIcon: true
				}
			}
		]));
	}
}
// src/lib/components/UpdateNotice.svelte
var LATEST_RELEASE = "https://api.github.com/repos/ikaikahub/nai-tag-parser/releases/latest";
var ON_ANDROID = /android/i.test(navigator.userAgent);
var updates = {
	available: null,
	installing: false,
	checking: false,
	result: null
};
async function checkForUpdate() {
	if (updates.installing || updates.checking) return;
	updates.checking = true;
	try {
		const found = await (ON_ANDROID ? androidUpdate() : desktopUpdate());
		if (!updates.installing) updates.available = found;
		updates.result = found ? `${found.tag} is available` : "Up to date";
	} catch (error) {
		console.warn("Update check failed", error);
		updates.result = `Couldn't check: ${error}`;
	} finally {
		updates.checking = false;
	}
}
var releaseNumber = (version) => Number(version.split(".").at(-1));
async function desktopUpdate() {
	const update = await check();
	if (!update) return null;
	return {
		tag: `v${releaseNumber(update.version)}`,
		install: async () => {
			await update.downloadAndInstall();
			await relaunch();
		}
	};
}
async function androidUpdate() {
	const response = await fetch(LATEST_RELEASE);
	if (!response.ok) return null;
	const release = await response.json();
	const apk = release.assets.find((asset) => asset.name.endsWith("-android.apk"));
	const newer = Number(release.tag_name.slice(1)) > releaseNumber(await getVersion());
	if (!apk || !newer) return null;
	return {
		tag: release.tag_name,
		install: () => openUrl(apk.browser_download_url)
	};
}
function UpdateNotice($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let installError = null;
		async function install() {
			if (!updates.available) return;
			updates.installing = true;
			installError = null;
			try {
				await updates.available.install();
				if (ON_ANDROID) updates.available = null;
			} catch (error) {
				installError = `Update failed: ${error}`;
			} finally {
				updates.installing = false;
			}
		}
		if (updates.available) {
			$$renderer.push(`<!--[0--><div class="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex justify-center" role="status"><div class="pointer-events-auto flex max-w-[90vw] items-center gap-2 rounded-lg border bg-popover p-3 text-sm text-popover-foreground shadow-lg"><span>${escape_html(installError ?? (updates.installing ? `Updating to ${updates.available.tag}…` : `${updates.available.tag} is available`))}</span> `);
			Button($$renderer, {
				size: "sm",
				disabled: updates.installing,
				onclick: install,
				children: ($$renderer) => {
					$$renderer.push(`<!---->Update`);
				},
				$$slots: { default: true }
			});
			$$renderer.push(`<!----> `);
			Button($$renderer, {
				variant: "ghost",
				size: "icon-sm",
				"aria-label": "Dismiss update",
				disabled: updates.installing,
				onclick: () => updates.available = null,
				children: ($$renderer) => {
					$$renderer.push(`<!---->✕`);
				},
				$$slots: { default: true }
			});
			$$renderer.push(`<!----></div></div>`);
		} else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]-->`);
	});
}
// src/lib/components/InfoTip.svelte
function InfoTip($$renderer, $$props) {
	let { label, children } = $$props;
	let open = false;
	let pinned = false;
	const isMouse = (e) => e.pointerType === "mouse";
	function toggle(e) {
		e.preventDefault();
		pinned = !pinned;
		open = pinned;
	}
	let $$settled = true;
	let $$inner_renderer;
	function $$render_inner($$renderer) {
		if (Popover) {
			$$renderer.push("<!--[-->");
			Popover($$renderer, {
				onOpenChange: (next) => !next && (pinned = false),
				get open() {
					return open;
				},
				set open($$value) {
					open = $$value;
					$$settled = false;
				},
				children: ($$renderer) => {
					if (Popover_trigger) {
						$$renderer.push("<!--[-->");
						Popover_trigger($$renderer, {
							class: "inline-flex shrink-0 cursor-pointer items-center opacity-60 hover:opacity-100",
							"aria-label": label,
							onpointerenter: (e) => isMouse(e) && (open = true),
							onpointerleave: (e) => isMouse(e) && !pinned && (open = false),
							onclick: toggle,
							children: ($$renderer) => {
								Info($$renderer, { class: "size-3.5" });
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
							class: "w-72 p-3 text-xs",
							onOpenAutoFocus: (e) => e.preventDefault(),
							children: ($$renderer) => {
								children($$renderer);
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
	}
	do {
		$$settled = true;
		$$inner_renderer = $$renderer.copy();
		$$render_inner($$inner_renderer);
	} while (!$$settled);
	$$renderer.subsume($$inner_renderer);
}
// node_modules/.pnpm/@lucide+svelte@1.84.0_svelte@5.57.3/node_modules/@lucide/svelte/dist/icons/grip-vertical.svelte
var __iconData$1 = {
	"name": "grip-vertical",
	"size": 24,
	"node": [
		["circle", {
			"cx": "9",
			"cy": "12",
			"r": "1"
		}],
		["circle", {
			"cx": "9",
			"cy": "5",
			"r": "1"
		}],
		["circle", {
			"cx": "9",
			"cy": "19",
			"r": "1"
		}],
		["circle", {
			"cx": "15",
			"cy": "12",
			"r": "1"
		}],
		["circle", {
			"cx": "15",
			"cy": "5",
			"r": "1"
		}],
		["circle", {
			"cx": "15",
			"cy": "19",
			"r": "1"
		}]
	]
};
__iconData$1.node;
function Grip_vertical($$renderer, $$props) {
	let { $$slots, $$events, ...props } = $$props;
	Icon($$renderer, spread_props([props, { icon: __iconData$1 }]));
}
// node_modules/.pnpm/@lucide+svelte@1.84.0_svelte@5.57.3/node_modules/@lucide/svelte/dist/icons/refresh-cw.svelte
var __iconData = {
	"name": "refresh-cw",
	"size": 24,
	"node": [
		["path", { "d": "M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" }],
		["path", { "d": "M21 3v5h-5" }],
		["path", { "d": "M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" }],
		["path", { "d": "M8 16H3v5" }]
	]
};
__iconData.node;
function Refresh_cw($$renderer, $$props) {
	let { $$slots, $$events, ...props } = $$props;
	Icon($$renderer, spread_props([props, { icon: __iconData }]));
}
// src/lib/components/ComfyServerList.svelte
function ComfyServerList($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { open = false } = $$props;
		const list = derived(() => settings.comfyAddresses ?? []);
		let newAddress = "";
		let probing = false;
		let draggingIndex = null;
		async function refreshStatuses() {
			probing = true;
			try {
				await probeComfyServers();
			} finally {
				probing = false;
			}
		}
		function commitEdit(index, input) {
			const normalized = normalizeServerAddress(input.value);
			if (!normalized) {
				removeServer(index);
				return;
			}
			if (normalized === list()[index]) {
				input.value = normalized;
				return;
			}
			if (list().some((each, i) => i !== index && each === normalized)) {
				input.value = list()[index];
				return;
			}
			const next = [...list()];
			next[index] = normalized;
			settings.comfyAddresses = next;
			refreshStatuses();
		}
		function removeServer(index) {
			settings.comfyAddresses = list().filter((_, i) => i !== index);
			refreshComfyOptions();
		}
		function dotClass(address) {
			const status = comfyServerStatus[address];
			if (status === "online") return "bg-emerald-500";
			if (status === "checking") return "bg-amber-400 animate-pulse";
			if (status === "offline") return "bg-destructive/80";
			return "bg-muted-foreground/40";
		}
		function statusTitle(address) {
			const status = comfyServerStatus[address];
			if (comfyOptions.server === address) return "Active server";
			if (status === "online") return "Online (standby)";
			if (status === "checking") return "Checking…";
			if (status === "offline") return "Offline";
			return "Not checked";
		}
		let $$settled = true;
		let $$inner_renderer;
		function $$render_inner($$renderer) {
			$$renderer.push(`<div class="flex flex-col gap-1.5"><div class="flex items-center justify-between gap-2"><span class="flex items-center gap-1.5 text-sm">🖥️ ComfyUI servers `);
			InfoTip($$renderer, {
				label: "About ComfyUI servers",
				children: ($$renderer) => {
					$$renderer.push(`<!---->Drag to prioritize — uses the first reachable server. For Anima models, ComfyUI needs the model in
        models/diffusion_models, qwen_3_06b_base in text_encoders and qwen_image_vae in vae.`);
				},
				$$slots: { default: true }
			});
			$$renderer.push(`<!----></span> `);
			if (list().length) {
				$$renderer.push("<!--[0-->");
				Button($$renderer, {
					type: "button",
					variant: "ghost",
					size: "icon-xs",
					title: "Check server status",
					disabled: probing,
					onclick: refreshStatuses,
					children: ($$renderer) => {
						Refresh_cw($$renderer, { class: ["size-3.5", probing && "animate-spin"] });
					},
					$$slots: { default: true }
				});
			} else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--></div> `);
			if (list().length) {
				$$renderer.push(`<!--[0--><div class="flex flex-col gap-1.5 rounded-lg border border-border bg-muted/30 p-1.5"><!--[-->`);
				const each_array = ensure_array_like(list());
				for (let index = 0, $$length = each_array.length; index < $$length; index++) {
					let address = each_array[index];
					const active = comfyOptions.server === address;
					const status = comfyServerStatus[address];
					$$renderer.push(`<div${attr_class(clsx(["flex items-center gap-1.5 rounded-md border bg-card px-2 py-1 shadow-xs transition-shadow", draggingIndex === index ? "z-10 border-primary ring-2 ring-primary/40 shadow-md" : "border-border"]))}><button type="button" class="touch-none cursor-grab rounded p-0.5 text-muted-foreground hover:text-foreground active:cursor-grabbing" title="Drag or use ↑/↓ keys to reorder priority"${attr("aria-label", `Reorder ${stringify(address)}`)}>`);
					Grip_vertical($$renderer, { class: "size-4" });
					$$renderer.push(`<!----></button> <span${attr_class(clsx(["size-2 shrink-0 rounded-full", dotClass(address)]))}${attr("title", statusTitle(address))}></span> `);
					Input($$renderer, {
						class: "h-7 min-w-0 flex-1 border-0 bg-transparent px-1 font-mono text-xs shadow-none focus-visible:bg-background focus-visible:ring-1",
						value: address,
						"aria-label": `ComfyUI server address ${stringify(index + 1)}`,
						onblur: (e) => commitEdit(index, e.currentTarget),
						onkeydown: (e) => e.key === "Enter" && e.currentTarget.blur()
					});
					$$renderer.push(`<!----> `);
					if (active) {
						$$renderer.push("<!--[0-->");
						Badge($$renderer, {
							variant: "secondary",
							class: "shrink-0 px-1.5 py-0 text-[10px]",
							children: ($$renderer) => {
								$$renderer.push(`<!---->Active`);
							},
							$$slots: { default: true }
						});
					} else if (status === "offline") $$renderer.push(`<!--[1--><span class="shrink-0 text-[10px] text-muted-foreground">Offline</span>`);
					else $$renderer.push("<!--[-1-->");
					$$renderer.push(`<!--]--> `);
					Button($$renderer, {
						type: "button",
						variant: "ghost",
						size: "icon-xs",
						title: "Remove server",
						onclick: () => removeServer(index),
						children: ($$renderer) => {
							$$renderer.push(`<!---->🗑️`);
						},
						$$slots: { default: true }
					});
					$$renderer.push(`<!----></div>`);
				}
				$$renderer.push(`<!--]--></div>`);
			} else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--> <form class="flex w-full gap-1">`);
			Input($$renderer, {
				class: "h-8 w-full font-mono text-xs",
				name: "comfyAddress",
				placeholder: "http://127.0.0.1:8188",
				get value() {
					return newAddress;
				},
				set value($$value) {
					newAddress = $$value;
					$$settled = false;
				}
			});
			$$renderer.push(`<!----> `);
			Button($$renderer, {
				type: "submit",
				variant: "outline",
				size: "sm",
				title: "Add ComfyUI server",
				disabled: !newAddress.trim(),
				children: ($$renderer) => {
					$$renderer.push(`<!---->➕`);
				},
				$$slots: { default: true }
			});
			$$renderer.push(`<!----></form></div>`);
		}
		do {
			$$settled = true;
			$$inner_renderer = $$renderer.copy();
			$$render_inner($$inner_renderer);
		} while (!$$settled);
		$$renderer.subsume($$inner_renderer);
	});
}
var PRESET_LISTS = [
	["novelai", "quality"],
	["novelai", "uc"],
	["comfyui", "quality"],
	["comfyui", "uc"]
];
var sync = {
	peers: [],
	error: null
};
var presetCount = (presets) => PRESET_LISTS.reduce((count, [backend, kind]) => count + presets[backend][kind].length, 0);
async function fetchAdditions(device, skippedOverlayIds) {
	const shared = await invoke("sync_fetch", { device }) ?? {};
	const addresses = new Set(comfyAddresses());
	const blacklisted = new Set(settings.promptBlacklist.map(tagKey));
	const customPresets = {
		novelai: {
			quality: [],
			uc: []
		},
		comfyui: {
			quality: [],
			uc: []
		}
	};
	for (const [backend, kind] of PRESET_LISTS) {
		const saved = settings.customPresets[backend][kind];
		customPresets[backend][kind] = (shared.customPresets?.[backend]?.[kind] ?? []).filter((preset) => !saved.includes(preset));
	}
	const incomingOverlays = withNewSyntax(shared.overlays ?? []);
	const offeredAliases = Object.entries(shared.loraAliases ?? {}).filter(([, alias]) => alias);
	return {
		overlays: overlayAdditions(incomingOverlays, skippedOverlayIds),
		changedOverlays: changedOverlays(incomingOverlays),
		comfyAddresses: (shared.comfyAddresses ?? []).filter((address) => !addresses.has(address.trim())),
		promptBlacklist: (shared.promptBlacklist ?? []).filter((tag) => !blacklisted.has(tagKey(tag))),
		customPresets,
		apiKey: settings.apiKey ? null : shared.apiKey ?? null,
		loraAliases: Object.fromEntries(offeredAliases.filter(([file]) => !(file in loraAliases))),
		changedLoraAliases: Object.fromEntries(offeredAliases.filter(([file, alias]) => file in loraAliases && loraAliases[file] !== alias))
	};
}
function importAdditions(additions, kinds, withChanges = false) {
	for (const kind of kinds) if (kind === "overlays") {
		importOverlays(additions.overlays);
		if (!withChanges) continue;
		for (const version of additions.changedOverlays) {
			const names = takeOverlayVersion(version);
			if (names && names.oldName !== names.newName) prompt.text = renameSpans(prompt.text, (name) => name === names.oldName ? names.newName : void 0);
		}
	} else if (kind === "comfyAddresses") settings.comfyAddresses = [...settings.comfyAddresses ?? [], ...additions.comfyAddresses];
	else if (kind === "promptBlacklist") settings.promptBlacklist.push(...additions.promptBlacklist);
	else if (kind === "customPresets") for (const [backend, kind] of PRESET_LISTS) settings.customPresets[backend][kind].push(...additions.customPresets[backend][kind]);
	else if (kind === "apiKey" && additions.apiKey && !settings.apiKey) settings.apiKey = additions.apiKey;
	else if (kind === "loraAliases") {
		Object.assign(loraAliases, additions.loraAliases);
		if (withChanges) Object.assign(loraAliases, additions.changedLoraAliases);
	}
}
// src/lib/components/SyncDevices.svelte
function SyncDevices($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let expandedId = null;
		let additions = null;
		let loadError = null;
		let confirmKind = null;
		let confirmOpen = false;
		const expandedPeer = derived(() => sync.peers.find((peer) => peer.id === expandedId));
		let expandedKind = null;
		async function load(peer, refreshing = false) {
			if (!refreshing) additions = null;
			loadError = null;
			try {
				const found = await fetchAdditions(peer.id);
				if (expandedId === peer.id) additions = found;
			} catch (error) {
				if (expandedId === peer.id) loadError = String(error);
			}
		}
		function askImport(kind) {
			confirmKind = kind;
			confirmOpen = true;
		}
		function confirmImport() {
			if (!additions || !confirmKind) return;
			importAdditions(additions, [confirmKind], true);
			confirmOpen = false;
			if (expandedPeer()) load(expandedPeer(), true);
		}
		function importItem(kind, item) {
			if (!additions) return;
			importAdditions({
				...additions,
				overlays: [],
				changedOverlays: [],
				loraAliases: {},
				changedLoraAliases: {},
				...item.only
			}, [kind], true);
			if (expandedPeer()) load(expandedPeer(), true);
		}
		const plural = (count, word) => `${count} ${word}${count === 1 ? "" : "s"}`;
		function changeSummary(version) {
			const saved = overlayStore.overlays.find((overlay) => overlay.id === version.id);
			if (!saved) return "";
			const before = new Set(tagKeys(fromStored(saved.text)));
			const after = new Set(tagKeys(fromStored(version.text)));
			const added = [...after].filter((tag) => !before.has(tag)).length;
			const removed = [...before].filter((tag) => !after.has(tag)).length;
			const parts = [added && `+${added}`, removed && `−${removed}`].filter(Boolean);
			if (parts.length) parts.push("tags");
			if (saved.name !== version.name) parts.push(`renamed to ${version.name}`);
			return parts.join(" ") || "other changes";
		}
		function presetItems(found) {
			return [
				[
					"novelai",
					"quality",
					"NovelAI quality"
				],
				[
					"novelai",
					"uc",
					"NovelAI UC"
				],
				[
					"comfyui",
					"quality",
					"Anima quality"
				],
				[
					"comfyui",
					"uc",
					"Anima UC"
				]
			].flatMap(([backend, list, listName]) => found.customPresets[backend][list].map((preset) => {
				const customPresets = {
					novelai: {
						quality: [],
						uc: []
					},
					comfyui: {
						quality: [],
						uc: []
					}
				};
				customPresets[backend][list] = [preset];
				return {
					key: `${backend}/${list}/${preset}`,
					label: preset,
					detail: listName,
					only: { customPresets }
				};
			}));
		}
		const rows = derived(() => {
			if (!additions) return [];
			const found = additions;
			const overlayParts = [found.overlays.length && `${found.overlays.length} new`, found.changedOverlays.length && `${found.changedOverlays.length} changed`].filter(Boolean);
			const overlayItems = [...found.overlays.map((overlay) => ({
				key: overlay.id,
				label: overlay.name,
				overlay,
				only: { overlays: [overlay] }
			})), ...found.changedOverlays.map((version) => ({
				key: version.id,
				label: overlayStore.overlays.find((overlay) => overlay.id === version.id)?.name ?? version.name,
				detail: changeSummary(version),
				overlay: version,
				only: { changedOverlays: [version] }
			}))];
			const newAliases = Object.entries(found.loraAliases);
			const changedAliases = Object.entries(found.changedLoraAliases);
			const aliasParts = [newAliases.length && `${newAliases.length} new`, changedAliases.length && `${changedAliases.length} changed`].filter(Boolean);
			const aliasItems = [...newAliases.map(([file, alias]) => ({
				key: file,
				label: alias,
				detail: loraName(file),
				only: { loraAliases: { [file]: alias } }
			})), ...changedAliases.map(([file, alias]) => ({
				key: file,
				label: alias,
				detail: `${loraName(file)}, here ${loraAliases[file] || "none"}`,
				only: { changedLoraAliases: { [file]: alias } }
			}))];
			return [
				{
					kind: "overlays",
					label: "🧩 Overlays",
					summary: overlayParts.join(", "),
					items: overlayItems
				},
				{
					kind: "loraAliases",
					label: "🎛️ LoRA aliases",
					summary: aliasParts.join(", "),
					items: aliasItems
				},
				{
					kind: "comfyAddresses",
					label: "🖥️ ComfyUI servers",
					summary: `${found.comfyAddresses.length} new`,
					items: found.comfyAddresses.map((address) => ({
						key: address,
						label: address,
						only: { comfyAddresses: [address] }
					}))
				},
				{
					kind: "promptBlacklist",
					label: "🚫 Blacklist tags",
					summary: `${found.promptBlacklist.length} new`,
					items: found.promptBlacklist.map((tag) => ({
						key: tag,
						label: tag,
						only: { promptBlacklist: [tag] }
					}))
				},
				{
					kind: "customPresets",
					label: "🏷️ Custom presets",
					summary: `${presetCount(found.customPresets)} new`,
					items: presetItems(found)
				},
				{
					kind: "apiKey",
					label: "🔑 API key",
					summary: "missing here",
					items: []
				}
			].filter((row) => row.kind === "apiKey" ? !!found.apiKey : row.items.length);
		});
		let $$settled = true;
		let $$inner_renderer;
		function $$render_inner($$renderer) {
			$$renderer.push(`<div class="flex flex-col gap-1.5"><div class="flex items-center justify-between gap-2"><span class="flex items-center gap-1.5 text-sm">🔄 Sync with other devices `);
			InfoTip($$renderer, {
				label: "About sync",
				children: ($$renderer) => {
					$$renderer.push(`<!---->Lets Bocchi Tagger on other devices on this network import overlays, LoRA aliases, ComfyUI servers, the blacklist, custom presets
        and the API key from this one, and this one from them. Nothing is ever removed`);
				},
				$$slots: { default: true }
			});
			$$renderer.push(`<!----></span> `);
			Switch($$renderer, {
				"aria-label": "Sync with other devices",
				get checked() {
					return settings.syncEnabled;
				},
				set checked($$value) {
					settings.syncEnabled = $$value;
					$$settled = false;
				}
			});
			$$renderer.push(`<!----></div> `);
			if (sync.error) $$renderer.push(`<!--[0--><span class="text-xs text-destructive">Couldn't start sync: ${escape_html(sync.error)}</span>`);
			else if (settings.syncEnabled) {
				$$renderer.push(`<!--[1--><div class="flex items-center justify-between gap-2"><span class="flex items-center gap-1.5 text-sm">Automatically import additions `);
				InfoTip($$renderer, {
					label: "About automatic importing",
					children: ($$renderer) => {
						$$renderer.push(`<!---->Adds what other devices have that this one doesn't when they show up and when you come back to the app. Overlays
          deleted here aren't brought back, and changes to ones you have only come in with Import`);
					},
					$$slots: { default: true }
				});
				$$renderer.push(`<!----></span> `);
				Switch($$renderer, {
					"aria-label": "Automatically import additions",
					get checked() {
						return settings.syncAutoImport;
					},
					set checked($$value) {
						settings.syncAutoImport = $$value;
						$$settled = false;
					}
				});
				$$renderer.push(`<!----></div> `);
				const each_array = ensure_array_like(sync.peers);
				if (each_array.length !== 0) {
					$$renderer.push("<!--[-->");
					for (let $$index_2 = 0, $$length = each_array.length; $$index_2 < $$length; $$index_2++) {
						let peer = each_array[$$index_2];
						$$renderer.push(`<div class="flex flex-col rounded-lg bg-card text-sm"><button type="button" class="flex cursor-pointer items-center justify-between gap-2 px-2 py-1.5 text-left"${attr("aria-expanded", expandedId === peer.id)}><span class="min-w-0 truncate">${escape_html(peer.name)}</span> <span class="shrink-0 text-xs opacity-60">${escape_html(expandedId === peer.id ? "▾" : "▸")}</span></button> `);
						if (expandedId === peer.id) {
							$$renderer.push(`<!--[0--><div class="flex flex-col gap-1 border-t border-border px-2 py-1.5">`);
							if (loadError) $$renderer.push(`<!--[0--><span class="text-xs text-destructive">${escape_html(loadError)}</span>`);
							else if (!additions) $$renderer.push(`<!--[1--><span class="text-xs opacity-60">Checking…</span>`);
							else {
								$$renderer.push("<!--[-1-->");
								const each_array_1 = ensure_array_like(rows());
								if (each_array_1.length !== 0) {
									$$renderer.push("<!--[-->");
									for (let $$index_1 = 0, $$length = each_array_1.length; $$index_1 < $$length; $$index_1++) {
										let row = each_array_1[$$index_1];
										$$renderer.push(`<div class="flex items-center justify-between gap-2">`);
										if (row.items.length) $$renderer.push(`<!--[0--><button type="button" class="flex min-w-0 flex-1 cursor-pointer items-center gap-1.5 text-left"${attr("aria-expanded", expandedKind === row.kind)}><span class="min-w-0 truncate">${escape_html(row.label)} <span class="text-xs opacity-60">${escape_html(row.summary)}</span></span> <span class="shrink-0 text-xs opacity-60">${escape_html(expandedKind === row.kind ? "▾" : "▸")}</span></button>`);
										else $$renderer.push(`<!--[-1--><span class="min-w-0 truncate">${escape_html(row.label)} <span class="text-xs opacity-60">${escape_html(row.summary)}</span></span>`);
										$$renderer.push(`<!--]--> `);
										Button($$renderer, {
											variant: "outline",
											size: "xs",
											onclick: () => askImport(row.kind),
											children: ($$renderer) => {
												$$renderer.push(`<!---->${escape_html(row.items.length > 1 ? "Import all" : "Import")}`);
											},
											$$slots: { default: true }
										});
										$$renderer.push(`<!----></div> `);
										if (expandedKind === row.kind) {
											$$renderer.push(`<!--[0--><div class="ml-1 flex flex-col gap-1 border-l border-border pl-2"><!--[-->`);
											const each_array_2 = ensure_array_like(row.items);
											for (let $$index = 0, $$length = each_array_2.length; $$index < $$length; $$index++) {
												let item = each_array_2[$$index];
												$$renderer.push(`<div class="flex items-center justify-between gap-2"><span class="flex min-w-0 items-center gap-1.5"><span class="min-w-0 truncate">${escape_html(item.label)}</span> `);
												if (item.detail) $$renderer.push(`<!--[0--><span class="shrink-0 text-xs opacity-60">${escape_html(item.detail)}</span>`);
												else $$renderer.push("<!--[-1-->");
												$$renderer.push(`<!--]--> `);
												if (item.overlay) {
													$$renderer.push("<!--[0-->");
													InfoTip($$renderer, {
														label: `Tags of ${stringify(item.label)}`,
														children: ($$renderer) => {
															$$renderer.push(`<span class="font-mono break-words whitespace-pre-wrap">${escape_html(fromStored(item.overlay.text))}</span>`);
														},
														$$slots: { default: true }
													});
												} else $$renderer.push("<!--[-1-->");
												$$renderer.push(`<!--]--></span> `);
												Button($$renderer, {
													variant: "outline",
													size: "xs",
													onclick: () => importItem(row.kind, item),
													children: ($$renderer) => {
														$$renderer.push(`<!---->Import`);
													},
													$$slots: { default: true }
												});
												$$renderer.push(`<!----></div>`);
											}
											$$renderer.push(`<!--]--></div>`);
										} else $$renderer.push("<!--[-1-->");
										$$renderer.push(`<!--]-->`);
									}
								} else $$renderer.push(`<!--[!--><span class="text-xs opacity-60">Nothing new, this device has everything ${escape_html(peer.name)} has</span>`);
								$$renderer.push(`<!--]-->`);
							}
							$$renderer.push(`<!--]--></div>`);
						} else $$renderer.push("<!--[-1-->");
						$$renderer.push(`<!--]--></div>`);
					}
				} else $$renderer.push(`<!--[!--><span class="text-xs opacity-60">No other devices found</span>`);
				$$renderer.push(`<!--]-->`);
			} else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--></div> `);
			Dialog($$renderer, {
				title: `Import from ${stringify(expandedPeer()?.name ?? "device")}`,
				focusesField: false,
				get open() {
					return confirmOpen;
				},
				set open($$value) {
					confirmOpen = $$value;
					$$settled = false;
				},
				children: ($$renderer) => {
					if (additions && confirmKind) {
						$$renderer.push(`<!--[0--><div class="flex max-h-80 flex-col gap-2 overflow-y-auto text-sm">`);
						if (confirmKind === "overlays") {
							$$renderer.push("<!--[0-->");
							if (additions.overlays.length) {
								$$renderer.push(`<!--[0--><span class="font-medium">Add ${escape_html(plural(additions.overlays.length, "overlay"))}</span> <ul class="list-disc pl-5 opacity-80"><!--[-->`);
								const each_array_3 = ensure_array_like(additions.overlays);
								for (let $$index_3 = 0, $$length = each_array_3.length; $$index_3 < $$length; $$index_3++) {
									let overlay = each_array_3[$$index_3];
									$$renderer.push(`<li>${escape_html(overlay.name)}</li>`);
								}
								$$renderer.push(`<!--]--></ul>`);
							} else $$renderer.push("<!--[-1-->");
							$$renderer.push(`<!--]--> `);
							if (additions.changedOverlays.length) {
								$$renderer.push(`<!--[0--><span class="font-medium">Replace ${escape_html(plural(additions.changedOverlays.length, "overlay"))} with ${escape_html(expandedPeer()?.name)}'s version</span> <ul class="list-disc pl-5 opacity-80"><!--[-->`);
								const each_array_4 = ensure_array_like(additions.changedOverlays);
								for (let $$index_4 = 0, $$length = each_array_4.length; $$index_4 < $$length; $$index_4++) {
									let version = each_array_4[$$index_4];
									$$renderer.push(`<li>${escape_html(overlayStore.overlays.find((overlay) => overlay.id === version.id)?.name ?? version.name)} <span class="text-xs opacity-70">${escape_html(changeSummary(version))}</span></li>`);
								}
								$$renderer.push(`<!--]--></ul>`);
							} else $$renderer.push("<!--[-1-->");
							$$renderer.push(`<!--]-->`);
						} else if (confirmKind === "comfyAddresses") {
							$$renderer.push(`<!--[1--><span class="font-medium">Add ${escape_html(plural(additions.comfyAddresses.length, "ComfyUI server"))}</span> <ul class="list-disc pl-5 font-mono text-xs opacity-80"><!--[-->`);
							const each_array_5 = ensure_array_like(additions.comfyAddresses);
							for (let $$index_5 = 0, $$length = each_array_5.length; $$index_5 < $$length; $$index_5++) {
								let address = each_array_5[$$index_5];
								$$renderer.push(`<li>${escape_html(address)}</li>`);
							}
							$$renderer.push(`<!--]--></ul>`);
						} else if (confirmKind === "promptBlacklist") $$renderer.push(`<!--[2--><span class="font-medium">Add ${escape_html(plural(additions.promptBlacklist.length, "tag"))} to the blacklist</span> <span class="opacity-80">${escape_html(additions.promptBlacklist.join(", "))}</span>`);
						else if (confirmKind === "customPresets") {
							$$renderer.push(`<!--[3--><span class="font-medium">Add ${escape_html(plural(presetCount(additions.customPresets), "custom preset"))}</span> <ul class="list-disc pl-5 opacity-80"><!--[-->`);
							const each_array_6 = ensure_array_like(presetItems(additions));
							for (let $$index_6 = 0, $$length = each_array_6.length; $$index_6 < $$length; $$index_6++) {
								let item = each_array_6[$$index_6];
								$$renderer.push(`<li>${escape_html(item.detail)}: ${escape_html(item.label)}</li>`);
							}
							$$renderer.push(`<!--]--></ul>`);
						} else if (confirmKind === "loraAliases") {
							$$renderer.push("<!--[4-->");
							const newAliases = Object.entries(additions.loraAliases);
							const changedAliases = Object.entries(additions.changedLoraAliases);
							if (newAliases.length) {
								$$renderer.push(`<!--[0--><span class="font-medium">Add ${escape_html(newAliases.length)} LoRA ${escape_html(newAliases.length === 1 ? "alias" : "aliases")}</span> <ul class="list-disc pl-5 opacity-80"><!--[-->`);
								const each_array_7 = ensure_array_like(newAliases);
								for (let $$index_7 = 0, $$length = each_array_7.length; $$index_7 < $$length; $$index_7++) {
									let [file, alias] = each_array_7[$$index_7];
									$$renderer.push(`<li>${escape_html(alias)} <span class="text-xs opacity-70">${escape_html(loraName(file))}</span></li>`);
								}
								$$renderer.push(`<!--]--></ul>`);
							} else $$renderer.push("<!--[-1-->");
							$$renderer.push(`<!--]--> `);
							if (changedAliases.length) {
								$$renderer.push(`<!--[0--><span class="font-medium">Replace ${escape_html(changedAliases.length)} LoRA ${escape_html(changedAliases.length === 1 ? "alias" : "aliases")} with ${escape_html(expandedPeer()?.name)}'s</span> <ul class="list-disc pl-5 opacity-80"><!--[-->`);
								const each_array_8 = ensure_array_like(changedAliases);
								for (let $$index_8 = 0, $$length = each_array_8.length; $$index_8 < $$length; $$index_8++) {
									let [file, alias] = each_array_8[$$index_8];
									$$renderer.push(`<li>${escape_html(loraAliases[file] || loraName(file))} → ${escape_html(alias)}</li>`);
								}
								$$renderer.push(`<!--]--></ul>`);
							} else $$renderer.push("<!--[-1-->");
							$$renderer.push(`<!--]-->`);
						} else if (confirmKind === "apiKey") $$renderer.push(`<!--[5--><span>Use ${escape_html(expandedPeer()?.name)}'s NovelAI API key on this device, which has none</span>`);
						else $$renderer.push("<!--[-1-->");
						$$renderer.push(`<!--]--></div> <div class="flex justify-end gap-2">`);
						Button($$renderer, {
							variant: "ghost",
							onclick: () => confirmOpen = false,
							children: ($$renderer) => {
								$$renderer.push(`<!---->Cancel`);
							},
							$$slots: { default: true }
						});
						$$renderer.push(`<!----> `);
						Button($$renderer, {
							onclick: confirmImport,
							children: ($$renderer) => {
								$$renderer.push(`<!---->Import`);
							},
							$$slots: { default: true }
						});
						$$renderer.push(`<!----></div>`);
					} else $$renderer.push("<!--[-1-->");
					$$renderer.push(`<!--]-->`);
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
// src/lib/state/favourites.svelte.ts
var favourites = await persisted("favourites.json", { prompts: [] });
async function moveFavouritePrompts() {
	if (!favourites.prompts.length) return 0;
	const saved = await imagelessPromptTexts();
	let savedCount = 0;
	while (favourites.prompts.length) {
		const favourite = favourites.prompts.at(-1);
		if (saved.has(favourite.text)) {
			favourites.prompts.pop();
			continue;
		}
		const { model, effort, mode, params, quality, ucPreset, loras, size, samples } = withLoraList(favourite.settings);
		const setup = {
			model,
			effort,
			mode,
			params: withDefaultParams(model, params),
			quality,
			ucPreset,
			loras
		};
		const record = buildGeneration({
			promptText: favourite.text,
			size,
			samples,
			setup
		});
		const built = buildPrompt(favourite.text);
		const tags = parseTags(joinTags(built.base, ...built.characters.map((character) => character.prompt)));
		const seed = isComfyRecord(record) ? 0 : record.parameters.seed;
		const { imageIds } = await saveGeneration(record, favourite.text, size, tags, [{
			path: "",
			seed
		}]);
		await setFavourite(imageIds[0], true);
		saved.add(favourite.text);
		savedCount++;
		favourites.prompts.pop();
	}
	return savedCount;
}
// src/lib/backup.svelte.ts
async function exportBackup() {
	const backup = {
		format: "nai-ats-web",
		version: 1,
		favourites: {
			chunks: [],
			prompts: snapshot(favourites.prompts)
		},
		overlays: snapshot(overlayStore.overlays),
		prompt: prompt.text,
		generationSettings: snapshot(generationSettings),
		apiKey: settings.apiKey
	};
	const path = await save({
		defaultPath: `nai-ats-backup-${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)}.json`,
		filters: [{
			name: "JSON",
			extensions: ["json"]
		}]
	});
	if (!path) return false;
	await writeTextFile(path, JSON.stringify(backup, null, 2));
	return true;
}
async function importBackup() {
	const path = await open({
		multiple: false,
		filters: [{
			name: "JSON",
			extensions: ["json"]
		}]
	});
	if (typeof path !== "string") return null;
	const backup = JSON.parse(await readTextFile(path));
	if (backup.format !== "nai-ats-web") throw new Error("Not a NAI ATS backup file");
	const overlayCount = overlayStore.overlays.length;
	addChunkOverlays(backup.favourites.chunks.map(fromOldSyntax));
	importOverlays(withNewSyntax(backup.overlays ?? []));
	const novelAiPrompts = backup.favourites.prompts.filter((favourite) => favourite.backend === "novelai");
	favourites.prompts.push(...novelAiPrompts);
	const promptCount = await moveFavouritePrompts();
	prompt.text = withSavedCharacterTags(fromOldSyntax(backup.prompt));
	Object.assign(generationSettings, withLoraList(backup.generationSettings));
	if (backup.apiKey) settings.apiKey = backup.apiKey;
	return {
		overlays: overlayStore.overlays.length - overlayCount,
		prompts: promptCount
	};
}
// src/routes/+layout.svelte
function _layout($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { children } = $$props;
		const TABS = [
			{
				href: "/",
				label: "Generate",
				emoji: "🖌️",
				component: _page$1
			},
			{
				href: "/history",
				label: "Gallery",
				emoji: "🍆",
				component: _page
			},
			{
				href: "/suggest",
				label: "Suggest",
				emoji: "🔎",
				component: _page$2
			},
			{
				href: "/tags",
				label: "Tags",
				emoji: "🏷️",
				component: _page$3
			}
		];
		const openedTabs = new SvelteSet(["/history"]);
		const onTab = derived(() => TABS.some((tab) => tab.href === page.route.id));
		let settingsOpen = false;
		let helpOpen = false;
		const PROMPT_EXAMPLE = `tags placed anywhere are included in the base prompt
/c starts a character, which ends at the end of the line

/u denotes base undesired content

more base tags

/u more undesired content

/c character #2
/u undesired content for that character
/x extras: tags that go with whoever is in this character, which a template saves but the character doesn't
/u undesired extras

// text after this until the end of the line will be disabled
/c //disabled character /u their undesired content

/c character #3 /u undesired content /c character #4`;
		const KEYBINDS = [
			[["Enter"], "Generate (new line on mobile)"],
			[["Shift", "Enter"], "New line in the prompt"],
			[[
				"↑",
				"↓",
				"←",
				"→"
			], "Previous / next generation"],
			[["Ctrl", "Scroll"], "Zoom an image"],
			[["Esc"], "Close a panel"]
		];
		let keyPromptOpen = !settings.apiKey && !comfyModel(generationSettings.model);
		let keyInput = "";
		let backupMessage = "";
		async function importFile() {
			backupMessage = "📂 Choose a backup file…";
			try {
				const imported = await importBackup();
				backupMessage = imported ? `✅ Imported ${imported.overlays} overlays and ${imported.prompts} favourites` : "";
				if (imported) refreshAccount();
			} catch (error) {
				backupMessage = `⚠️ ${error instanceof Error ? error.message : String(error)}`;
			}
		}
		async function exportFile() {
			backupMessage = "";
			try {
				if (await exportBackup()) backupMessage = "✅ Backup saved";
			} catch (error) {
				backupMessage = `⚠️ ${error instanceof Error ? error.message : String(error)}`;
			}
		}
		let $$settled = true;
		let $$inner_renderer;
		function $$render_inner($$renderer) {
			$$renderer.push(`<div class="flex h-dvh flex-col"><header class="flex h-[calc(2.5rem+env(safe-area-inset-top))] shrink-0 items-center gap-4 border-b border-border bg-card px-3 pt-[env(safe-area-inset-top)] md:h-[calc(3rem+env(safe-area-inset-top))]"><div class="flex h-full min-w-0 flex-1 items-center gap-2 text-sm font-semibold"><img${attr("src", asset("/favicon.png"))} alt="" class="size-6 shrink-0"/><span class="shrink-0 max-md:hidden">Bocchi Tagger</span> <nav class="flex h-full min-w-0 gap-1 overflow-x-auto font-normal [scrollbar-width:none]"><!--[-->`);
			const each_array = ensure_array_like(TABS);
			for (let $$index = 0, $$length = each_array.length; $$index < $$length; $$index++) {
				let tab = each_array[$$index];
				const active = page.route.id === tab.href;
				$$renderer.push(`<a${attr("href", tab.href)} draggable="false"${attr("title", tab.label)}${attr("aria-current", active ? "page" : void 0)}${attr_class(clsx(["flex h-full shrink-0 items-center gap-1 border-b-2 px-1.5 text-xs whitespace-nowrap transition-colors md:gap-2 md:px-3 md:text-sm", active ? "border-primary text-primary" : "border-transparent opacity-70 hover:opacity-100"]))}><span>${escape_html(tab.emoji)}</span>${escape_html(tab.label)}</a>`);
			}
			$$renderer.push(`<!--]--></nav> `);
			Button($$renderer, {
				variant: "ghost",
				size: "icon-sm",
				class: "shrink-0",
				title: "Help",
				onclick: () => helpOpen = true,
				children: ($$renderer) => {
					$$renderer.push(`<!---->❓`);
				},
				$$slots: { default: true }
			});
			$$renderer.push(`<!----></div> `);
			if (account.usage) $$renderer.push(`<!--[0--><div class="ml-auto flex gap-4 text-sm max-md:hidden"><span title="Opus generations left">${escape_html(account.usage.opus_percentage)}%</span> <span class="font-semibold">${escape_html((account.usage.fixed_anlas + account.usage.purchased_anlas).toLocaleString())} Anlas</span></div>`);
			else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--> `);
			Button($$renderer, {
				variant: "ghost",
				size: "icon-sm",
				class: [!account.usage && "ml-auto"],
				title: "Settings",
				onclick: () => {
					backupMessage = "";
					settingsOpen = true;
				},
				children: ($$renderer) => {
					$$renderer.push(`<!---->⚙️`);
				},
				$$slots: { default: true }
			});
			$$renderer.push(`<!----></header> <main class="relative min-h-0 min-w-0 flex-1"><!--[-->`);
			const each_array_1 = ensure_array_like(TABS);
			for (let $$index_1 = 0, $$length = each_array_1.length; $$index_1 < $$length; $$index_1++) {
				let tab = each_array_1[$$index_1];
				if (openedTabs.has(tab.href) || page.route.id === tab.href) {
					$$renderer.push(`<!--[0--><div${attr_class(clsx(["absolute inset-0", page.route.id !== tab.href && "invisible"]))}${attr("inert", page.route.id !== tab.href, true)}>`);
					if (tab.component) {
						$$renderer.push("<!--[-->");
						tab.component($$renderer, {});
						$$renderer.push("<!--]-->");
					} else {
						$$renderer.push("<!--[!-->");
						$$renderer.push("<!--]-->");
					}
					$$renderer.push(`</div>`);
				} else $$renderer.push("<!--[-1-->");
				$$renderer.push(`<!--]-->`);
			}
			$$renderer.push(`<!--]--> `);
			if (!onTab()) {
				$$renderer.push("<!--[0-->");
				children($$renderer);
				$$renderer.push(`<!---->`);
			} else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--></main></div> `);
			Sonner_1($$renderer, { position: "bottom-center" });
			$$renderer.push(`<!----> `);
			Dialog($$renderer, {
				title: "🔑 Add your NovelAI API key",
				get open() {
					return keyPromptOpen;
				},
				set open($$value) {
					keyPromptOpen = $$value;
					$$settled = false;
				},
				children: ($$renderer) => {
					$$renderer.push(`<form class="flex flex-col gap-3"><p class="text-sm opacity-80">A NovelAI API key is required to use Bocchi Tagger. The key is stored locally on this device.</p> `);
					Input($$renderer, {
						class: "w-full font-mono",
						name: "apiKey",
						autocomplete: "off",
						placeholder: "pst-...",
						get value() {
							return keyInput;
						},
						set value($$value) {
							keyInput = $$value;
							$$settled = false;
						}
					});
					$$renderer.push(`<!----> <p class="text-xs opacity-60">NovelAI → Account Settings → Get Persistent API Token</p> `);
					Button($$renderer, {
						type: "submit",
						disabled: !keyInput.trim(),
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
				title: "How to use Bocchi Tagger",
				get open() {
					return helpOpen;
				},
				set open($$value) {
					helpOpen = $$value;
					$$settled = false;
				},
				children: ($$renderer) => {
					$$renderer.push(`<div class="flex flex-col gap-3"><h4 class="font-semibold">Prompt syntax</h4> <div class="rounded-lg bg-card p-3 text-sm leading-6 break-words whitespace-pre-wrap">`);
					PromptText($$renderer, { text: PROMPT_EXAMPLE });
					$$renderer.push(`<!----></div> <h4 class="mt-2 font-semibold">Keybinds</h4> <ul class="flex flex-col gap-2 text-sm"><!--[-->`);
					const each_array_2 = ensure_array_like(KEYBINDS);
					for (let $$index_3 = 0, $$length = each_array_2.length; $$index_3 < $$length; $$index_3++) {
						let [keys, action] = each_array_2[$$index_3];
						$$renderer.push(`<li class="flex items-center justify-between gap-3"><span class="flex gap-1"><!--[-->`);
						const each_array_3 = ensure_array_like(keys);
						for (let $$index_2 = 0, $$length = each_array_3.length; $$index_2 < $$length; $$index_2++) {
							let key = each_array_3[$$index_2];
							Kbd($$renderer, {
								children: ($$renderer) => {
									$$renderer.push(`<!---->${escape_html(key)}`);
								},
								$$slots: { default: true }
							});
						}
						$$renderer.push(`<!--]--></span> <span class="text-right opacity-80">${escape_html(action)}</span></li>`);
					}
					$$renderer.push(`<!--]--></ul></div>`);
				},
				$$slots: { default: true }
			});
			$$renderer.push(`<!----> `);
			Dialog($$renderer, {
				title: "🖥️ ComfyUI unavailable",
				get open() {
					return comfyUnavailable.open;
				},
				set open($$value) {
					comfyUnavailable.open = $$value;
					$$settled = false;
				},
				children: ($$renderer) => {
					$$renderer.push(`<p class="text-sm opacity-80">`);
					if (comfyAddresses().length) $$renderer.push(`<!--[0-->Couldn't reach any configured ComfyUI server (${escape_html(comfyAddresses().join(", "))}). Check that it's running and that the addresses in ⚙️ Settings are right.`);
					else $$renderer.push(`<!--[-1-->No ComfyUI servers are configured. Add one in ⚙️ Settings.`);
					$$renderer.push(`<!--]--></p>`);
				},
				$$slots: { default: true }
			});
			$$renderer.push(`<!----> `);
			Dialog($$renderer, {
				title: "Settings",
				focusesField: false,
				get open() {
					return settingsOpen;
				},
				set open($$value) {
					settingsOpen = $$value;
					$$settled = false;
				},
				children: ($$renderer) => {
					function presetList($$renderer, title, presets) {
						$$renderer.push(`<div class="flex flex-col gap-1"><span class="text-xs opacity-60">${escape_html(title)}</span> <form class="flex w-full gap-1">`);
						Input($$renderer, {
							class: "h-8 w-full",
							name: "preset",
							autocomplete: "off",
							placeholder: "tags, separated by commas"
						});
						$$renderer.push(`<!----> `);
						Button($$renderer, {
							type: "submit",
							variant: "outline",
							size: "sm",
							title: "Add preset",
							children: ($$renderer) => {
								$$renderer.push(`<!---->➕`);
							},
							$$slots: { default: true }
						});
						$$renderer.push(`<!----></form> <!--[-->`);
						const each_array_4 = ensure_array_like(presets);
						for (let index = 0, $$length = each_array_4.length; index < $$length; index++) {
							let tags = each_array_4[index];
							$$renderer.push(`<div class="flex items-center gap-2 rounded-lg bg-card px-2 py-1 text-sm"><span class="min-w-0 flex-1 break-words">${escape_html(tags)}</span> `);
							Button($$renderer, {
								variant: "ghost",
								size: "icon-xs",
								title: "Delete preset",
								onclick: () => presets.splice(index, 1),
								children: ($$renderer) => {
									$$renderer.push(`<!---->🗑️`);
								},
								$$slots: { default: true }
							});
							$$renderer.push(`<!----></div>`);
						}
						$$renderer.push(`<!--]--></div>`);
					}
					var bind_get = () => settings.apiKey ?? "";
					var bind_set = (key) => settings.apiKey = key.trim() || null;
					$$renderer.push(`<div class="flex flex-col gap-4"><label class="flex flex-col gap-1"><span class="flex items-center gap-1.5 text-sm">🔑 API key `);
					InfoTip($$renderer, {
						label: "Where to get the API key",
						children: ($$renderer) => {
							$$renderer.push(`<!---->NovelAI → Account Settings → Get Persistent API Token`);
						},
						$$slots: { default: true }
					});
					$$renderer.push(`<!----></span> `);
					Input($$renderer, {
						class: "w-full font-mono",
						name: "apiKey",
						autocomplete: "off",
						placeholder: "pst-...",
						get value() {
							return bind_get();
						},
						set value($$value) {
							bind_set($$value);
						},
						onchange: refreshAccount
					});
					$$renderer.push(`<!----> `);
					if (account.error) $$renderer.push(`<!--[0--><span class="text-xs text-destructive">${escape_html(account.error)}</span>`);
					else $$renderer.push("<!--[-1-->");
					$$renderer.push(`<!--]--></label> <div class="flex items-center justify-between gap-2"><span class="text-sm">📡 Stream image generation</span> `);
					Switch($$renderer, {
						"aria-label": "Stream image generation",
						get checked() {
							return settings.streamGeneration;
						},
						set checked($$value) {
							settings.streamGeneration = $$value;
							$$settled = false;
						}
					});
					$$renderer.push(`<!----></div> <div class="flex items-center justify-between gap-2"><span class="text-sm">🌫️ Blur streamed previews</span> `);
					Switch($$renderer, {
						"aria-label": "Blur streamed previews",
						get checked() {
							return settings.blurStreamed;
						},
						set checked($$value) {
							settings.blurStreamed = $$value;
							$$settled = false;
						}
					});
					$$renderer.push(`<!----></div> <div class="flex items-center justify-between gap-2"><span class="text-sm">⏳ Show new generations once finished</span> `);
					Switch($$renderer, {
						"aria-label": "Show new generations once finished",
						get checked() {
							return settings.scrollWhenFinished;
						},
						set checked($$value) {
							settings.scrollWhenFinished = $$value;
							$$settled = false;
						}
					});
					$$renderer.push(`<!----></div> `);
					ComfyServerList($$renderer, { open: settingsOpen });
					$$renderer.push(`<!----> `);
					SyncDevices($$renderer, {});
					$$renderer.push(`<!----> <div class="flex flex-col gap-1"><span class="flex items-center gap-1.5 text-sm">🚫 Prompt blacklist `);
					InfoTip($$renderer, {
						label: "About the prompt blacklist",
						children: ($$renderer) => {
							$$renderer.push(`<!---->Left out of the prompts 🍆 makes. Clicking a tag there adds or removes it too`);
						},
						$$slots: { default: true }
					});
					$$renderer.push(`<!----></span> <form class="flex w-full gap-1">`);
					Input($$renderer, {
						class: "h-8 w-full",
						name: "blacklist",
						autocomplete: "off",
						placeholder: "bodypillow_(medium)"
					});
					$$renderer.push(`<!----> `);
					Button($$renderer, {
						type: "submit",
						variant: "outline",
						size: "sm",
						title: "Add to the blacklist",
						children: ($$renderer) => {
							$$renderer.push(`<!---->➕`);
						},
						$$slots: { default: true }
					});
					$$renderer.push(`<!----></form> `);
					if (settings.promptBlacklist.length) {
						$$renderer.push(`<!--[0--><div class="flex flex-wrap gap-1"><!--[-->`);
						const each_array_5 = ensure_array_like(settings.promptBlacklist);
						for (let index = 0, $$length = each_array_5.length; index < $$length; index++) {
							let tag = each_array_5[index];
							Badge($$renderer, {
								variant: "secondary",
								class: "gap-1 pr-0",
								children: ($$renderer) => {
									$$renderer.push(`<!---->${escape_html(tag)} `);
									Button($$renderer, {
										variant: "ghost",
										size: "icon-xs",
										title: "Remove from the blacklist",
										onclick: () => settings.promptBlacklist.splice(index, 1),
										children: ($$renderer) => {
											$$renderer.push(`<!---->🗑️`);
										},
										$$slots: { default: true }
									});
									$$renderer.push(`<!---->`);
								},
								$$slots: { default: true }
							});
						}
						$$renderer.push(`<!--]--></div>`);
					} else $$renderer.push("<!--[-1-->");
					$$renderer.push(`<!--]--></div> <div class="flex flex-col gap-2"><span class="flex items-center gap-1.5 text-sm">🏷️ Custom presets `);
					InfoTip($$renderer, {
						label: "About custom presets",
						children: ($$renderer) => {
							$$renderer.push(`<!---->Picked from the Quality and UC menus after the built-in presets`);
						},
						$$slots: { default: true }
					});
					$$renderer.push(`<!----></span> `);
					presetList($$renderer, "NovelAI quality", settings.customPresets.novelai.quality);
					$$renderer.push(`<!----> `);
					presetList($$renderer, "NovelAI UC", settings.customPresets.novelai.uc);
					$$renderer.push(`<!----> `);
					presetList($$renderer, "Anima quality", settings.customPresets.comfyui.quality);
					$$renderer.push(`<!----> `);
					presetList($$renderer, "Anima UC", settings.customPresets.comfyui.uc);
					$$renderer.push(`<!----></div> <div class="flex flex-col gap-1"><div class="flex items-center justify-between gap-2"><span class="text-sm">⬆️ Check for updates automatically</span> `);
					Switch($$renderer, {
						"aria-label": "Check for updates automatically",
						get checked() {
							return settings.checkForUpdates;
						},
						set checked($$value) {
							settings.checkForUpdates = $$value;
							$$settled = false;
						}
					});
					$$renderer.push(`<!----></div> <div class="flex items-center gap-2">`);
					Button($$renderer, {
						variant: "outline",
						size: "sm",
						disabled: updates.checking,
						onclick: checkForUpdate,
						children: ($$renderer) => {
							$$renderer.push(`<!---->Check now`);
						},
						$$slots: { default: true }
					});
					$$renderer.push(`<!----> <span class="text-xs opacity-60">${escape_html(updates.checking ? "Checking…" : updates.result)}</span></div></div> <div class="flex flex-col gap-1"><span class="flex items-center gap-1.5 text-sm">💾 Backup `);
					InfoTip($$renderer, {
						label: "What the backup holds",
						children: ($$renderer) => {
							$$renderer.push(`<!---->Overlays, favourites, prompt, settings and API key`);
						},
						$$slots: { default: true }
					});
					$$renderer.push(`<!----></span> <div class="flex gap-2">`);
					Button($$renderer, {
						variant: "outline",
						size: "sm",
						class: "flex-1",
						onclick: exportFile,
						children: ($$renderer) => {
							$$renderer.push(`<!---->Export`);
						},
						$$slots: { default: true }
					});
					$$renderer.push(`<!----> `);
					Button($$renderer, {
						variant: "outline",
						size: "sm",
						class: "flex-1",
						onclick: importFile,
						children: ($$renderer) => {
							$$renderer.push(`<!---->Import`);
						},
						$$slots: { default: true }
					});
					$$renderer.push(`<!----></div> `);
					if (backupMessage) $$renderer.push(`<!--[0--><span class="text-xs">${escape_html(backupMessage)}</span>`);
					else $$renderer.push("<!--[-1-->");
					$$renderer.push(`<!--]--></div></div>`);
				},
				$$slots: { default: true }
			});
			$$renderer.push(`<!----> `);
			UpdateNotice($$renderer, {});
			$$renderer.push(`<!----> `);
			CreateOverlay($$renderer, {});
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
export { _layout as default };
