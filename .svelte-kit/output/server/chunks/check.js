import { B as fallback, C as attr, E as escape_html, I as snapshot, R as ATTACHMENT_KEY, S as setContext, T as clsx, U as run$1, W as to_array, _ as spread_props, b as getContext, c as attr_class, f as bind_props, g as props_id, h as ensure_array_like, i as mount, k as on, l as attr_style, m as element, o as tick, p as derived, s as unmount, u as attributes, v as stringify, w as clsx$1, x as hasContext, y as getAllContexts } from "./internal.js";
import "./exports.js";
import { cn as cn$1 } from "cn";
import { tv } from "tailwind-variants";
import "@tauri-apps/api/app";
import { fetch } from "@tauri-apps/plugin-http";
import WebSocket from "@tauri-apps/plugin-websocket";
import { load } from "@tauri-apps/plugin-store";
import Database from "@tauri-apps/plugin-sql";
import { BaseDirectory, mkdir, readFile, writeFile } from "@tauri-apps/plugin-fs";
// node_modules/.pnpm/svelte-toolbelt@0.10.7_@sve_c2131fa370372895bf6b09c9b0bfbfb8/node_modules/svelte-toolbelt/dist/utils/is.js
function isFunction$1(value) {
	return typeof value === "function";
}
function isObject(value) {
	return value !== null && typeof value === "object";
}
var CLASS_VALUE_PRIMITIVE_TYPES = [
	"string",
	"number",
	"bigint",
	"boolean"
];
function isClassValue(value) {
	if (value === null || value === void 0) return true;
	if (CLASS_VALUE_PRIMITIVE_TYPES.includes(typeof value)) return true;
	if (Array.isArray(value)) return value.every((item) => isClassValue(item));
	if (typeof value === "object") {
		if (Object.getPrototypeOf(value) !== Object.prototype) return false;
		return true;
	}
	return false;
}
// node_modules/.pnpm/svelte-toolbelt@0.10.7_@sve_c2131fa370372895bf6b09c9b0bfbfb8/node_modules/svelte-toolbelt/dist/box/box-extras.svelte.js
var BoxSymbol = Symbol("box");
var isWritableSymbol = Symbol("is-writable");
function boxWith(getter, setter) {
	const derived$1 = derived(getter);
	if (setter) return {
		[BoxSymbol]: true,
		[isWritableSymbol]: true,
		get current() {
			return derived$1();
		},
		set current(v) {
			setter(v);
		}
	};
	return {
		[BoxSymbol]: true,
		get current() {
			return getter();
		}
	};
}
/**
* @returns Whether the value is a Box
*
* @see {@link https://runed.dev/docs/functions/box}
*/
function isBox(value) {
	return isObject(value) && BoxSymbol in value;
}
/**
* @returns Whether the value is a WritableBox
*
* @see {@link https://runed.dev/docs/functions/box}
*/
function isWritableBox(value) {
	return isBox(value) && isWritableSymbol in value;
}
function boxFrom(value) {
	if (isBox(value)) return value;
	if (isFunction$1(value)) return boxWith(value);
	return simpleBox(value);
}
/**
* Function that gets an object of boxes, and returns an object of reactive values
*
* @example
* const count = box(0)
* const flat = box.flatten({ count, double: box.with(() => count.current) })
* // type of flat is { count: number, readonly double: number }
*
* @see {@link https://runed.dev/docs/functions/box}
*/
function boxFlatten(boxes) {
	return Object.entries(boxes).reduce((acc, [key, b]) => {
		if (!isBox(b)) return Object.assign(acc, { [key]: b });
		if (isWritableBox(b)) Object.defineProperty(acc, key, {
			get() {
				return b.current;
			},
			set(v) {
				b.current = v;
			}
		});
		else Object.defineProperty(acc, key, { get() {
			return b.current;
		} });
		return acc;
	}, {});
}
/**
* Function that converts a box to a readonly box.
*
* @example
* const count = box(0) // WritableBox<number>
* const countReadonly = box.readonly(count) // ReadableBox<number>
*
* @see {@link https://runed.dev/docs/functions/box}
*/
function toReadonlyBox(b) {
	if (!isWritableBox(b)) return b;
	return {
		[BoxSymbol]: true,
		get current() {
			return b.current;
		}
	};
}
function simpleBox(initialValue) {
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
// node_modules/.pnpm/svelte-toolbelt@0.10.7_@sve_c2131fa370372895bf6b09c9b0bfbfb8/node_modules/svelte-toolbelt/dist/utils/compose-handlers.js
/**
* Composes event handlers into a single function that can be called with an event.
* If the previous handler cancels the event using `event.preventDefault()`, the handlers
* that follow will not be called.
*/
function composeHandlers(...handlers) {
	return function(e) {
		for (const handler of handlers) {
			if (!handler) continue;
			if (e.defaultPrevented) return;
			if (typeof handler === "function") handler.call(this, e);
			else handler.current?.call(this, e);
		}
	};
}
// node_modules/.pnpm/inline-style-parser@0.2.7/node_modules/inline-style-parser/esm/index.mjs
var COMMENT_REGEX = /\/\*[^*]*\*+([^/*][^*]*\*+)*\//g;
var NEWLINE_REGEX = /\n/g;
var WHITESPACE_REGEX = /^\s*/;
var PROPERTY_REGEX = /^(\*?[-#/*\\\w]+(\[[0-9a-z_-]+\])?)\s*/;
var COLON_REGEX = /^:\s*/;
var VALUE_REGEX = /^((?:'(?:\\'|.)*?'|"(?:\\"|.)*?"|\([^)]*?\)|[^};])+)/;
var SEMICOLON_REGEX = /^[;\s]*/;
var TRIM_REGEX = /^\s+|\s+$/g;
var NEWLINE = "\n";
var FORWARD_SLASH = "/";
var ASTERISK = "*";
var EMPTY_STRING = "";
var TYPE_COMMENT = "comment";
var TYPE_DECLARATION = "declaration";
/**
* @param {String} style
* @param {Object} [options]
* @return {Object[]}
* @throws {TypeError}
* @throws {Error}
*/
function index(style, options) {
	if (typeof style !== "string") throw new TypeError("First argument must be a string");
	if (!style) return [];
	options = options || {};
	/**
	* Positional.
	*/
	var lineno = 1;
	var column = 1;
	/**
	* Update lineno and column based on `str`.
	*
	* @param {String} str
	*/
	function updatePosition(str) {
		var lines = str.match(NEWLINE_REGEX);
		if (lines) lineno += lines.length;
		var i = str.lastIndexOf(NEWLINE);
		column = ~i ? str.length - i : column + str.length;
	}
	/**
	* Mark position and patch `node.position`.
	*
	* @return {Function}
	*/
	function position() {
		var start = {
			line: lineno,
			column
		};
		return function(node) {
			node.position = new Position(start);
			whitespace();
			return node;
		};
	}
	/**
	* Store position information for a node.
	*
	* @constructor
	* @property {Object} start
	* @property {Object} end
	* @property {undefined|String} source
	*/
	function Position(start) {
		this.start = start;
		this.end = {
			line: lineno,
			column
		};
		this.source = options.source;
	}
	/**
	* Non-enumerable source string.
	*/
	Position.prototype.content = style;
	/**
	* Error `msg`.
	*
	* @param {String} msg
	* @throws {Error}
	*/
	function error(msg) {
		var err = /* @__PURE__ */ new Error(options.source + ":" + lineno + ":" + column + ": " + msg);
		err.reason = msg;
		err.filename = options.source;
		err.line = lineno;
		err.column = column;
		err.source = style;
		if (options.silent);
		else throw err;
	}
	/**
	* Match `re` and return captures.
	*
	* @param {RegExp} re
	* @return {undefined|Array}
	*/
	function match(re) {
		var m = re.exec(style);
		if (!m) return;
		var str = m[0];
		updatePosition(str);
		style = style.slice(str.length);
		return m;
	}
	/**
	* Parse whitespace.
	*/
	function whitespace() {
		match(WHITESPACE_REGEX);
	}
	/**
	* Parse comments.
	*
	* @param {Object[]} [rules]
	* @return {Object[]}
	*/
	function comments(rules) {
		var c;
		rules = rules || [];
		while (c = comment()) if (c !== false) rules.push(c);
		return rules;
	}
	/**
	* Parse comment.
	*
	* @return {Object}
	* @throws {Error}
	*/
	function comment() {
		var pos = position();
		if (FORWARD_SLASH != style.charAt(0) || ASTERISK != style.charAt(1)) return;
		var i = 2;
		while (EMPTY_STRING != style.charAt(i) && (ASTERISK != style.charAt(i) || FORWARD_SLASH != style.charAt(i + 1))) ++i;
		i += 2;
		if (EMPTY_STRING === style.charAt(i - 1)) return error("End of comment missing");
		var str = style.slice(2, i - 2);
		column += 2;
		updatePosition(str);
		style = style.slice(i);
		column += 2;
		return pos({
			type: TYPE_COMMENT,
			comment: str
		});
	}
	/**
	* Parse declaration.
	*
	* @return {Object}
	* @throws {Error}
	*/
	function declaration() {
		var pos = position();
		var prop = match(PROPERTY_REGEX);
		if (!prop) return;
		comment();
		if (!match(COLON_REGEX)) return error("property missing ':'");
		var val = match(VALUE_REGEX);
		var ret = pos({
			type: TYPE_DECLARATION,
			property: trim(prop[0].replace(COMMENT_REGEX, EMPTY_STRING)),
			value: val ? trim(val[0].replace(COMMENT_REGEX, EMPTY_STRING)) : EMPTY_STRING
		});
		match(SEMICOLON_REGEX);
		return ret;
	}
	/**
	* Parse declarations.
	*
	* @return {Object[]}
	*/
	function declarations() {
		var decls = [];
		comments(decls);
		var decl;
		while (decl = declaration()) if (decl !== false) {
			decls.push(decl);
			comments(decls);
		}
		return decls;
	}
	whitespace();
	return declarations();
}
/**
* Trim `str`.
*
* @param {String} str
* @return {String}
*/
function trim(str) {
	return str ? str.replace(TRIM_REGEX, EMPTY_STRING) : EMPTY_STRING;
}
// node_modules/.pnpm/style-to-object@1.0.14/node_modules/style-to-object/esm/index.mjs
/**
* Parses inline style to object.
*
* @param style - Inline style.
* @param iterator - Iterator.
* @returns - Style object or null.
*
* @example Parsing inline style to object:
*
* ```js
* import parse from 'style-to-object';
* parse('line-height: 42;'); // { 'line-height': '42' }
* ```
*/
function StyleToObject(style, iterator) {
	let styleObject = null;
	if (!style || typeof style !== "string") return styleObject;
	const declarations = index(style);
	const hasIterator = typeof iterator === "function";
	declarations.forEach((declaration) => {
		if (declaration.type !== "declaration") return;
		const { property, value } = declaration;
		if (hasIterator) iterator(property, value, declaration);
		else if (value) {
			styleObject = styleObject || {};
			styleObject[property] = value;
		}
	});
	return styleObject;
}
// node_modules/.pnpm/svelte-toolbelt@0.10.7_@sve_c2131fa370372895bf6b09c9b0bfbfb8/node_modules/svelte-toolbelt/dist/utils/strings.js
var NUMBER_CHAR_RE = /\d/;
var STR_SPLITTERS = [
	"-",
	"_",
	"/",
	"."
];
function isUppercase(char = "") {
	if (NUMBER_CHAR_RE.test(char)) return void 0;
	return char !== char.toLowerCase();
}
function splitByCase(str) {
	const parts = [];
	let buff = "";
	let previousUpper;
	let previousSplitter;
	for (const char of str) {
		const isSplitter = STR_SPLITTERS.includes(char);
		if (isSplitter === true) {
			parts.push(buff);
			buff = "";
			previousUpper = void 0;
			continue;
		}
		const isUpper = isUppercase(char);
		if (previousSplitter === false) {
			if (previousUpper === false && isUpper === true) {
				parts.push(buff);
				buff = char;
				previousUpper = isUpper;
				continue;
			}
			if (previousUpper === true && isUpper === false && buff.length > 1) {
				const lastChar = buff.at(-1);
				parts.push(buff.slice(0, Math.max(0, buff.length - 1)));
				buff = lastChar + char;
				previousUpper = isUpper;
				continue;
			}
		}
		buff += char;
		previousUpper = isUpper;
		previousSplitter = isSplitter;
	}
	parts.push(buff);
	return parts;
}
function pascalCase(str) {
	if (!str) return "";
	return splitByCase(str).map((p) => upperFirst(p)).join("");
}
function camelCase(str) {
	return lowerFirst(pascalCase(str || ""));
}
function upperFirst(str) {
	return str ? str[0].toUpperCase() + str.slice(1) : "";
}
function lowerFirst(str) {
	return str ? str[0].toLowerCase() + str.slice(1) : "";
}
// node_modules/.pnpm/svelte-toolbelt@0.10.7_@sve_c2131fa370372895bf6b09c9b0bfbfb8/node_modules/svelte-toolbelt/dist/utils/css-to-style-obj.js
var CACHE_LIMIT = 1e3;
var styleKeyCache = /* @__PURE__ */ new Map();
function toStyleKey(name) {
	let key = styleKeyCache.get(name);
	if (key !== void 0) return key;
	if (name.startsWith("-moz-") || name.startsWith("-webkit-") || name.startsWith("-ms-") || name.startsWith("-o-")) key = pascalCase(name);
	else if (name.startsWith("--")) key = name;
	else key = camelCase(name);
	if (styleKeyCache.size >= CACHE_LIMIT) styleKeyCache.clear();
	styleKeyCache.set(name, key);
	return key;
}
var NEEDS_FULL_PARSER = /["'\\{}]|\/\*/;
var SIMPLE_PROPERTY = /^[-\w]+$/;
/**
* Splits simple inline styles (`a: b; c: d(e, f)`) into a flat `[name, value, ...]` list.
* Returns `null` for anything where the result could differ from `style-to-object`, so the caller
* can fall back to it.
*/
function scanSimpleStyle(css) {
	if (NEEDS_FULL_PARSER.test(css)) return null;
	const out = [];
	let depth = 0;
	let start = 0;
	let colon = -1;
	for (let i = 0; i <= css.length; i++) {
		const c = i < css.length ? css.charCodeAt(i) : 59;
		if (c === 40) depth++;
		else if (c === 41) {
			if (--depth < 0) return null;
		} else if (c === 58) {
			if (colon < 0) colon = i;
		} else if (c === 59) {
			if (depth !== 0) return null;
			const segment = css.slice(start, i);
			if (colon < 0) {
				if (segment.trim() || out.length === 0) return null;
			} else {
				const name = css.slice(start, colon).trim();
				const value = css.slice(colon + 1, i).trim();
				if (!SIMPLE_PROPERTY.test(name) || !value) return null;
				out.push(name, value);
			}
			start = i + 1;
			colon = -1;
		}
	}
	return out;
}
/**
* Parses an inline style string into `target`, using the same keys as `cssToStyleObj`.
* Later declarations overwrite earlier ones, keeping the first one's position.
*/
function parseStyleInto(target, css) {
	const pairs = scanSimpleStyle(css);
	if (pairs) {
		for (let i = 0; i < pairs.length; i += 2) target[toStyleKey(pairs[i])] = pairs[i + 1];
		return;
	}
	StyleToObject(css, (name, value) => {
		target[toStyleKey(name)] = value;
	});
}
function cssToStyleObj(css) {
	if (!css) return {};
	const styleObj = {};
	parseStyleInto(styleObj, css);
	return styleObj;
}
// node_modules/.pnpm/svelte-toolbelt@0.10.7_@sve_c2131fa370372895bf6b09c9b0bfbfb8/node_modules/svelte-toolbelt/dist/utils/execute-callbacks.js
/**
* Executes an array of callback functions with the same arguments.
* @template T The types of the arguments that the callback functions take.
* @param callbacks array of callback functions to execute.
* @returns A new function that executes all of the original callback functions with the same arguments.
*/
function executeCallbacks(...callbacks) {
	return (...args) => {
		for (const callback of callbacks) if (typeof callback === "function") callback(...args);
	};
}
// node_modules/.pnpm/svelte-toolbelt@0.10.7_@sve_c2131fa370372895bf6b09c9b0bfbfb8/node_modules/svelte-toolbelt/dist/utils/style-to-css.js
function createParser(matcher, replacer) {
	const regex = RegExp(matcher, "g");
	return (str) => {
		if (typeof str !== "string") throw new TypeError(`expected an argument of type string, but got ${typeof str}`);
		if (!str.match(regex)) return str;
		return str.replace(regex, replacer);
	};
}
var camelToKebabUncached = createParser(/[A-Z]/, (match) => `-${match.toLowerCase()}`);
var kebabCache = /* @__PURE__ */ new Map();
function camelToKebab(property) {
	let kebab = kebabCache.get(property);
	if (kebab === void 0) {
		kebab = camelToKebabUncached(property);
		if (kebabCache.size >= 1e3) kebabCache.clear();
		kebabCache.set(property, kebab);
	}
	return kebab;
}
function styleToCSS(styleObj) {
	if (!styleObj || typeof styleObj !== "object" || Array.isArray(styleObj)) throw new TypeError(`expected an argument of type object, but got ${typeof styleObj}`);
	let css = "";
	for (const property of Object.keys(styleObj)) {
		const value = styleObj[property];
		if (value === void 0 || value === null || value === "") continue;
		css += `${css ? "\n" : ""}${camelToKebab(property)}: ${value};`;
	}
	return css;
}
// node_modules/.pnpm/svelte-toolbelt@0.10.7_@sve_c2131fa370372895bf6b09c9b0bfbfb8/node_modules/svelte-toolbelt/dist/utils/style.js
function styleToString(style = {}) {
	return styleToCSS(style).replace("\n", " ");
}
var EVENT_LIST_SET = /* @__PURE__ */ new Set([
	"onabort",
	"onanimationcancel",
	"onanimationend",
	"onanimationiteration",
	"onanimationstart",
	"onauxclick",
	"onbeforeinput",
	"onbeforetoggle",
	"onblur",
	"oncancel",
	"oncanplay",
	"oncanplaythrough",
	"onchange",
	"onclick",
	"onclose",
	"oncompositionend",
	"oncompositionstart",
	"oncompositionupdate",
	"oncontextlost",
	"oncontextmenu",
	"oncontextrestored",
	"oncopy",
	"oncuechange",
	"oncut",
	"ondblclick",
	"ondrag",
	"ondragend",
	"ondragenter",
	"ondragleave",
	"ondragover",
	"ondragstart",
	"ondrop",
	"ondurationchange",
	"onemptied",
	"onended",
	"onerror",
	"onfocus",
	"onfocusin",
	"onfocusout",
	"onformdata",
	"ongotpointercapture",
	"oninput",
	"oninvalid",
	"onkeydown",
	"onkeypress",
	"onkeyup",
	"onload",
	"onloadeddata",
	"onloadedmetadata",
	"onloadstart",
	"onlostpointercapture",
	"onmousedown",
	"onmouseenter",
	"onmouseleave",
	"onmousemove",
	"onmouseout",
	"onmouseover",
	"onmouseup",
	"onpaste",
	"onpause",
	"onplay",
	"onplaying",
	"onpointercancel",
	"onpointerdown",
	"onpointerenter",
	"onpointerleave",
	"onpointermove",
	"onpointerout",
	"onpointerover",
	"onpointerup",
	"onprogress",
	"onratechange",
	"onreset",
	"onresize",
	"onscroll",
	"onscrollend",
	"onsecuritypolicyviolation",
	"onseeked",
	"onseeking",
	"onselect",
	"onselectionchange",
	"onselectstart",
	"onslotchange",
	"onstalled",
	"onsubmit",
	"onsuspend",
	"ontimeupdate",
	"ontoggle",
	"ontouchcancel",
	"ontouchend",
	"ontouchmove",
	"ontouchstart",
	"ontransitioncancel",
	"ontransitionend",
	"ontransitionrun",
	"ontransitionstart",
	"onvolumechange",
	"onwaiting",
	"onwebkitanimationend",
	"onwebkitanimationiteration",
	"onwebkitanimationstart",
	"onwebkittransitionend",
	"onwheel"
]);
// node_modules/.pnpm/svelte-toolbelt@0.10.7_@sve_c2131fa370372895bf6b09c9b0bfbfb8/node_modules/svelte-toolbelt/dist/utils/merge-props.js
/**
* Modified from https://github.com/adobe/react-spectrum/blob/main/packages/%40react-aria/utils/src/mergeProps.ts (see NOTICE.txt for source)
*/
function isEventHandler(key) {
	return EVENT_LIST_SET.has(key);
}
/**
* Given a list of prop objects, merges them into a single object.
* - Automatically composes event handlers (e.g. `onclick`, `oninput`, etc.)
* - Chains regular functions with the same name so they are called in order
* - Merges class strings with `clsx`
* - Merges style objects and converts them to strings
* - Handles a bug with Svelte where setting the `hidden` attribute to `false` doesn't remove it
* - Overrides other values with the last one
*/
function mergeProps(...args) {
	const result = { ...args[0] };
	for (let i = 1; i < args.length; i++) {
		const props = args[i];
		if (!props) continue;
		for (const key of Object.keys(props)) {
			const a = result[key];
			const b = props[key];
			const aIsFunction = typeof a === "function";
			const bIsFunction = typeof b === "function";
			if (aIsFunction && bIsFunction && isEventHandler(key)) result[key] = composeHandlers(a, b);
			else if (aIsFunction && bIsFunction) result[key] = executeCallbacks(a, b);
			else if (key === "class") {
				const aIsClassValue = isClassValue(a);
				const bIsClassValue = isClassValue(b);
				if (aIsClassValue && bIsClassValue) result[key] = clsx(a, b);
				else if (aIsClassValue) result[key] = clsx(a);
				else if (bIsClassValue) result[key] = clsx(b);
			} else if (key === "style") {
				const aIsObject = typeof a === "object";
				const bIsObject = typeof b === "object";
				const aIsString = typeof a === "string";
				const bIsString = typeof b === "string";
				if (aIsObject && bIsObject) result[key] = {
					...a,
					...b
				};
				else if (aIsObject && bIsString) {
					const parsedStyle = cssToStyleObj(b);
					result[key] = {
						...a,
						...parsedStyle
					};
				} else if (aIsString && bIsObject) result[key] = {
					...cssToStyleObj(a),
					...b
				};
				else if (aIsString && bIsString) {
					const parsedStyleA = cssToStyleObj(a);
					const parsedStyleB = cssToStyleObj(b);
					result[key] = {
						...parsedStyleA,
						...parsedStyleB
					};
				} else if (aIsObject) result[key] = a;
				else if (bIsObject) result[key] = b;
				else if (aIsString) result[key] = a;
				else if (bIsString) result[key] = b;
			} else result[key] = b !== void 0 ? b : a;
		}
		for (const key of Object.getOwnPropertySymbols(props)) {
			const a = result[key];
			const b = props[key];
			result[key] = b !== void 0 ? b : a;
		}
	}
	if (typeof result.style === "object") result.style = styleToString(result.style).replaceAll("\n", " ");
	if (result.hidden === false) {
		result.hidden = void 0;
		delete result.hidden;
	}
	if (result.disabled === false) {
		result.disabled = void 0;
		delete result.disabled;
	}
	return result;
}
// node_modules/.pnpm/svelte-toolbelt@0.10.7_@sve_c2131fa370372895bf6b09c9b0bfbfb8/node_modules/svelte-toolbelt/dist/utils/sr-only-styles.js
var srOnlyStyles = {
	position: "absolute",
	width: "1px",
	height: "1px",
	padding: "0",
	margin: "-1px",
	overflow: "hidden",
	clip: "rect(0, 0, 0, 0)",
	whiteSpace: "nowrap",
	borderWidth: "0",
	transform: "translateX(-100%)"
};
styleToString(srOnlyStyles);
// node_modules/.pnpm/runed@0.35.1_@sveltejs+kit@_30e12e2092466f6f5d703ca7da582cec/node_modules/runed/dist/internal/configurable-globals.js
var defaultWindow = void 0;
// node_modules/.pnpm/runed@0.35.1_@sveltejs+kit@_30e12e2092466f6f5d703ca7da582cec/node_modules/runed/dist/internal/utils/dom.js
/**
* Handles getting the active element in a document or shadow root.
* If the active element is within a shadow root, it will traverse the shadow root
* to find the active element.
* If not, it will return the active element in the document.
*
* @param document A document or shadow root to get the active element from.
* @returns The active element in the document or shadow root.
*/
function getActiveElement$1(document) {
	let activeElement = document.activeElement;
	while (activeElement?.shadowRoot) {
		const node = activeElement.shadowRoot.activeElement;
		if (node === activeElement) break;
		else activeElement = node;
	}
	return activeElement;
}
globalThis.Date;
var SvelteSet = globalThis.Set;
var SvelteMap = globalThis.Map;
globalThis.URL;
globalThis.URLSearchParams;
var MediaQuery = class {
	current;
	/**
	* @param {string} query
	* @param {boolean} [matches]
	*/
	constructor(query, matches = false) {
		this.current = matches;
	}
};
/**
* @param {any} _
*/
function createSubscriber(_) {
	return () => {};
}
// node_modules/.pnpm/runed@0.35.1_@sveltejs+kit@_30e12e2092466f6f5d703ca7da582cec/node_modules/runed/dist/utilities/active-element/active-element.svelte.js
var ActiveElement = class {
	#document;
	#subscribe;
	constructor(options = {}) {
		const { window = defaultWindow, document = window?.document } = options;
		if (window === void 0) return;
		this.#document = document;
		this.#subscribe = createSubscriber((update) => {
			const cleanupFocusIn = on(window, "focusin", update);
			const cleanupFocusOut = on(window, "focusout", update);
			return () => {
				cleanupFocusIn();
				cleanupFocusOut();
			};
		});
	}
	get current() {
		this.#subscribe?.();
		if (!this.#document) return null;
		return getActiveElement$1(this.#document);
	}
};
new ActiveElement();
// node_modules/.pnpm/runed@0.35.1_@sveltejs+kit@_30e12e2092466f6f5d703ca7da582cec/node_modules/runed/dist/internal/utils/is.js
function isFunction(value) {
	return typeof value === "function";
}
// node_modules/.pnpm/runed@0.35.1_@sveltejs+kit@_30e12e2092466f6f5d703ca7da582cec/node_modules/runed/dist/utilities/context/context.js
var Context = class {
	#name;
	#key;
	/**
	* @param name The name of the context.
	* This is used for generating the context key and error messages.
	*/
	constructor(name) {
		this.#name = name;
		this.#key = Symbol(name);
	}
	/**
	* The key used to get and set the context.
	*
	* It is not recommended to use this value directly.
	* Instead, use the methods provided by this class.
	*/
	get key() {
		return this.#key;
	}
	/**
	* Checks whether this has been set in the context of a parent component.
	*
	* Must be called during component initialisation.
	*/
	exists() {
		return hasContext(this.#key);
	}
	/**
	* Retrieves the context that belongs to the closest parent component.
	*
	* Must be called during component initialisation.
	*
	* @throws An error if the context does not exist.
	*/
	get() {
		const context = getContext(this.#key);
		if (context === void 0) throw new Error(`Context "${this.#name}" not found`);
		return context;
	}
	/**
	* Retrieves the context that belongs to the closest parent component,
	* or the given fallback value if the context does not exist.
	*
	* Must be called during component initialisation.
	*/
	getOr(fallback) {
		const context = getContext(this.#key);
		if (context === void 0) return fallback;
		return context;
	}
	/**
	* Associates the given value with the current component and returns it.
	*
	* Must be called during component initialisation.
	*/
	set(context) {
		return setContext(this.#key, context);
	}
};
// node_modules/.pnpm/runed@0.35.1_@sveltejs+kit@_30e12e2092466f6f5d703ca7da582cec/node_modules/runed/dist/utilities/watch/watch.svelte.js
function runWatcher(sources, flush, effect, options = {}) {
	const { lazy = false } = options;
}
function watch(sources, effect, options) {
	runWatcher(sources, "post", effect, options);
}
function watchPre(sources, effect, options) {
	runWatcher(sources, "pre", effect, options);
}
watch.pre = watchPre;
function watchOnce(source, effect) {}
function watchOncePre(source, effect) {}
watchOnce.pre = watchOncePre;
// node_modules/.pnpm/runed@0.35.1_@sveltejs+kit@_30e12e2092466f6f5d703ca7da582cec/node_modules/runed/dist/internal/utils/get.js
function get$1(value) {
	if (isFunction(value)) return value();
	return value;
}
// node_modules/.pnpm/runed@0.35.1_@sveltejs+kit@_30e12e2092466f6f5d703ca7da582cec/node_modules/runed/dist/utilities/element-size/element-size.svelte.js
var ElementSize = class {
	#size = {
		width: 0,
		height: 0
	};
	#observed = false;
	#options;
	#node;
	#window;
	#width = derived(() => {
		this.#subscribe()?.();
		return this.getSize().width;
	});
	#height = derived(() => {
		this.#subscribe()?.();
		return this.getSize().height;
	});
	#subscribe = derived(() => {
		const node$ = get$1(this.#node);
		if (!node$) return;
		return createSubscriber((update) => {
			if (!this.#window) return;
			const observer = new this.#window.ResizeObserver((entries) => {
				this.#observed = true;
				for (const entry of entries) {
					const boxSize = this.#options.box === "content-box" ? entry.contentBoxSize : entry.borderBoxSize;
					const boxSizeArr = Array.isArray(boxSize) ? boxSize : [boxSize];
					this.#size.width = boxSizeArr.reduce((acc, size) => Math.max(acc, size.inlineSize), 0);
					this.#size.height = boxSizeArr.reduce((acc, size) => Math.max(acc, size.blockSize), 0);
				}
				update();
			});
			observer.observe(node$);
			return () => {
				this.#observed = false;
				observer.disconnect();
			};
		});
	});
	constructor(node, options = { box: "border-box" }) {
		this.#window = options.window ?? defaultWindow;
		this.#options = options;
		this.#node = node;
		this.#size = {
			width: 0,
			height: 0
		};
	}
	calculateSize() {
		const element = get$1(this.#node);
		if (!element || !this.#window) return;
		const offsetWidth = element.offsetWidth;
		const offsetHeight = element.offsetHeight;
		if (this.#options.box === "border-box") return {
			width: offsetWidth,
			height: offsetHeight
		};
		const style = this.#window.getComputedStyle(element);
		const paddingWidth = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
		const paddingHeight = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
		const borderWidth = parseFloat(style.borderLeftWidth) + parseFloat(style.borderRightWidth);
		const borderHeight = parseFloat(style.borderTopWidth) + parseFloat(style.borderBottomWidth);
		return {
			width: offsetWidth - paddingWidth - borderWidth,
			height: offsetHeight - paddingHeight - borderHeight
		};
	}
	getSize() {
		return this.#observed ? this.#size : this.calculateSize() ?? this.#size;
	}
	get current() {
		this.#subscribe()?.();
		return this.getSize();
	}
	get width() {
		return this.#width();
	}
	get height() {
		return this.#height();
	}
};
// node_modules/.pnpm/runed@0.35.1_@sveltejs+kit@_30e12e2092466f6f5d703ca7da582cec/node_modules/runed/dist/utilities/is-mounted/is-mounted.svelte.js
var IsMounted = class {
	#isMounted = false;
	constructor() {}
	get current() {
		return this.#isMounted;
	}
};
// node_modules/.pnpm/runed@0.35.1_@sveltejs+kit@_30e12e2092466f6f5d703ca7da582cec/node_modules/runed/dist/utilities/previous/previous.svelte.js
var Previous = class {
	#previousCallback = () => void 0;
	#previous = derived(() => this.#previousCallback());
	constructor(getter, initialValue) {
		let actualPrevious = void 0;
		if (initialValue !== void 0) actualPrevious = initialValue;
		this.#previousCallback = () => {
			try {
				return actualPrevious;
			} finally {
				actualPrevious = getter();
			}
		};
	}
	get current() {
		return this.#previous();
	}
};
// node_modules/.pnpm/runed@0.35.1_@sveltejs+kit@_30e12e2092466f6f5d703ca7da582cec/node_modules/runed/dist/utilities/resource/resource.svelte.js
function debounce$1(fn, delay) {
	let timeoutId;
	let lastResolve = null;
	return (...args) => {
		return new Promise((resolve) => {
			if (lastResolve) lastResolve(void 0);
			lastResolve = resolve;
			clearTimeout(timeoutId);
			timeoutId = setTimeout(async () => {
				const result = await fn(...args);
				if (lastResolve) {
					lastResolve(result);
					lastResolve = null;
				}
			}, delay);
		});
	};
}
function throttle(fn, delay) {
	let lastRun = 0;
	let lastPromise = null;
	return (...args) => {
		const now = Date.now();
		if (lastRun && now - lastRun < delay) return lastPromise ?? Promise.resolve(void 0);
		lastRun = now;
		lastPromise = fn(...args);
		return lastPromise;
	};
}
function runResource(source, fetcher, options = {}, effectFn) {
	const { lazy = false, once = false, initialValue, debounce: debounceTime, throttle: throttleTime } = options;
	let current = initialValue;
	let loading = false;
	let error = void 0;
	let cleanupFns = [];
	const runCleanup = () => {
		cleanupFns.forEach((fn) => fn());
		cleanupFns = [];
	};
	const onCleanup = (fn) => {
		cleanupFns = [...cleanupFns, fn];
	};
	const baseFetcher = async (value, previousValue, refetching = false) => {
		try {
			loading = true;
			error = void 0;
			runCleanup();
			const controller = new AbortController();
			onCleanup(() => controller.abort());
			const result = await fetcher(value, previousValue, {
				data: current,
				refetching,
				onCleanup,
				signal: controller.signal
			});
			current = result;
			return result;
		} catch (e) {
			if (!(e instanceof DOMException && e.name === "AbortError")) error = e;
			return;
		} finally {
			loading = false;
		}
	};
	const runFetcher = debounceTime ? debounce$1(baseFetcher, debounceTime) : throttleTime ? throttle(baseFetcher, throttleTime) : baseFetcher;
	const sources = Array.isArray(source) ? source : [source];
	let prevValues;
	effectFn((values, previousValues) => {
		if (once && prevValues) return;
		prevValues = values;
		runFetcher(Array.isArray(source) ? values : values[0], Array.isArray(source) ? previousValues : previousValues?.[0]);
	}, { lazy });
	return {
		get current() {
			return current;
		},
		get loading() {
			return loading;
		},
		get error() {
			return error;
		},
		mutate: (value) => {
			current = value;
		},
		refetch: (info) => {
			const values = sources.map((s) => s());
			return runFetcher(Array.isArray(source) ? values : values[0], Array.isArray(source) ? values : values[0], info ?? true);
		}
	};
}
function resource(source, fetcher, options) {
	return runResource(source, fetcher, options, (fn, options) => {
		const sources = Array.isArray(source) ? source : [source];
		const getters = () => sources.map((s) => s());
		watch(getters, (values, previousValues) => {
			fn(values, previousValues ?? []);
		}, options);
	});
}
function resourcePre(source, fetcher, options) {
	return runResource(source, fetcher, options, (fn, options) => {
		const sources = Array.isArray(source) ? source : [source];
		const getter = () => sources.map((s) => s());
		watch.pre(getter, (values, previousValues) => {
			fn(values, previousValues ?? []);
		}, options);
	});
}
resource.pre = resourcePre;
// node_modules/.pnpm/svelte-toolbelt@0.10.7_@sve_c2131fa370372895bf6b09c9b0bfbfb8/node_modules/svelte-toolbelt/dist/utils/on-destroy-effect.svelte.js
function onDestroyEffect(fn) {}
// node_modules/.pnpm/svelte-toolbelt@0.10.7_@sve_c2131fa370372895bf6b09c9b0bfbfb8/node_modules/svelte-toolbelt/dist/utils/on-mount-effect.svelte.js
function onMountEffect(fn) {}
// node_modules/.pnpm/svelte-toolbelt@0.10.7_@sve_c2131fa370372895bf6b09c9b0bfbfb8/node_modules/svelte-toolbelt/dist/utils/after-tick.js
function afterTick(fn) {
	(/* @__PURE__ */ tick()).then(fn);
}
// node_modules/.pnpm/svelte-toolbelt@0.10.7_@sve_c2131fa370372895bf6b09c9b0bfbfb8/node_modules/svelte-toolbelt/dist/utils/dom.js
var ELEMENT_NODE = 1;
var DOCUMENT_NODE = 9;
var DOCUMENT_FRAGMENT_NODE = 11;
function isHTMLElement$2(node) {
	return isObject(node) && node.nodeType === ELEMENT_NODE && typeof node.nodeName === "string";
}
function isDocument(node) {
	return isObject(node) && node.nodeType === DOCUMENT_NODE;
}
function isWindow(node) {
	return isObject(node) && node.constructor?.name === "VisualViewport";
}
function isNode$1(node) {
	return isObject(node) && node.nodeType !== void 0;
}
function isShadowRoot$1(node) {
	return isNode$1(node) && node.nodeType === DOCUMENT_FRAGMENT_NODE && "host" in node;
}
function contains(parent, child) {
	if (!parent || !child) return false;
	if (!isHTMLElement$2(parent) || !isHTMLElement$2(child)) return false;
	const rootNode = child.getRootNode?.();
	if (parent === child) return true;
	if (parent.contains(child)) return true;
	if (rootNode && isShadowRoot$1(rootNode)) {
		let next = child;
		while (next) {
			if (parent === next) return true;
			next = next.parentNode || next.host;
		}
	}
	return false;
}
function getDocument(node) {
	if (isDocument(node)) return node;
	if (isWindow(node)) return node.document;
	return node?.ownerDocument ?? document;
}
function getWindow$1(node) {
	if (isShadowRoot$1(node)) return getWindow$1(node.host);
	if (isDocument(node)) return node.defaultView ?? window;
	if (isHTMLElement$2(node)) return node.ownerDocument?.defaultView ?? window;
	return window;
}
function getActiveElement(rootNode) {
	let activeElement = rootNode.activeElement;
	while (activeElement?.shadowRoot) {
		const el = activeElement.shadowRoot.activeElement;
		if (el === activeElement) break;
		else activeElement = el;
	}
	return activeElement;
}
// node_modules/.pnpm/svelte-toolbelt@0.10.7_@sve_c2131fa370372895bf6b09c9b0bfbfb8/node_modules/svelte-toolbelt/dist/utils/dom-context.svelte.js
var DOMContext = class {
	element;
	#root = derived(() => {
		if (!this.element.current) return document;
		return this.element.current.getRootNode() ?? document;
	});
	get root() {
		return this.#root();
	}
	set root($$value) {
		return this.#root($$value);
	}
	constructor(element) {
		if (typeof element === "function") this.element = boxWith(element);
		else this.element = element;
	}
	getDocument = () => {
		return getDocument(this.root);
	};
	getWindow = () => {
		return this.getDocument().defaultView ?? window;
	};
	getActiveElement = () => {
		return getActiveElement(this.root);
	};
	isActiveElement = (node) => {
		return node === this.getActiveElement();
	};
	getElementById(id) {
		return this.root.getElementById(id);
	}
	querySelector = (selector) => {
		if (!this.root) return null;
		return this.root.querySelector(selector);
	};
	querySelectorAll = (selector) => {
		if (!this.root) return [];
		return this.root.querySelectorAll(selector);
	};
	setTimeout = (callback, delay) => {
		return this.getWindow().setTimeout(callback, delay);
	};
	clearTimeout = (timeoutId) => {
		return this.getWindow().clearTimeout(timeoutId);
	};
};
if (typeof HTMLElement === "function");
// node_modules/.pnpm/svelte@5.57.3/node_modules/svelte/src/attachments/index.js
/**
* Creates an object key that will be recognised as an attachment when the object is spread onto an element,
* as a programmatic alternative to using `{@attach ...}`. This can be useful for library authors, though
* is generally not needed when building an app.
*
* ```svelte
* <script>
* 	import { createAttachmentKey } from 'svelte/attachments';
*
* 	const props = {
* 		class: 'cool',
* 		onclick: () => alert('clicked'),
* 		[createAttachmentKey()]: (node) => {
* 			node.textContent = 'attached!';
* 		}
* 	};
* <\/script>
*
* <button {...props}>click me</button>
* ```
* @since 5.29
*/
function createAttachmentKey() {
	return Symbol(ATTACHMENT_KEY);
}
// node_modules/.pnpm/svelte-toolbelt@0.10.7_@sve_c2131fa370372895bf6b09c9b0bfbfb8/node_modules/svelte-toolbelt/dist/utils/attach-ref.js
/**
* Creates a Svelte Attachment that attaches a DOM element to a ref.
* The ref can be either a WritableBox or a callback function.
*
* @param ref - Either a WritableBox to store the element in, or a callback function that receives the element
* @param onChange - Optional callback that fires when the ref changes
* @returns An object with a spreadable attachment key that should be spread onto the element
*
* @example
* // Using with WritableBox
* const ref = box<HTMLDivElement | null>(null);
* <div {...attachRef(ref)}>Content</div>
*
* @example
* // Using with callback
* <div {...attachRef((node) => myNode = node)}>Content</div>
*
* @example
* // Using with onChange
* <div {...attachRef(ref, (node) => console.log(node))}>Content</div>
*/
function attachRef(ref, onChange) {
	return { [createAttachmentKey()]: (node) => {
		if (isBox(ref)) {
			ref.current = node;
			run$1(() => onChange?.(node));
			return () => {
				if ("isConnected" in node && node.isConnected) return;
				ref.current = null;
				onChange?.(null);
			};
		}
		ref(node);
		run$1(() => onChange?.(node));
		return () => {
			if ("isConnected" in node && node.isConnected) return;
			ref(null);
			onChange?.(null);
		};
	} };
}
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/internal/attrs.js
function boolToStr(condition) {
	return condition ? "true" : "false";
}
function boolToStrTrueOrUndef(condition) {
	return condition ? "true" : void 0;
}
function boolToEmptyStrOrUndef(condition) {
	return condition ? "" : void 0;
}
function boolToTrueOrUndef(condition) {
	return condition ? true : void 0;
}
function getDataOpenClosed(condition) {
	return condition ? "open" : "closed";
}
function getDataChecked(condition) {
	return condition ? "checked" : "unchecked";
}
function getDataTransitionAttrs(state) {
	if (state === "starting") return { "data-starting-style": "" };
	if (state === "ending") return { "data-ending-style": "" };
	return {};
}
function getAriaChecked(checked, indeterminate) {
	if (indeterminate) return "mixed";
	return checked ? "true" : "false";
}
var BitsAttrs = class {
	#variant;
	#prefix;
	attrs;
	constructor(config) {
		this.#variant = config.getVariant ? config.getVariant() : null;
		this.#prefix = this.#variant ? `data-${this.#variant}-` : `data-${config.component}-`;
		this.getAttr = this.getAttr.bind(this);
		this.selector = this.selector.bind(this);
		this.attrs = Object.fromEntries(config.parts.map((part) => [part, this.getAttr(part)]));
	}
	getAttr(part, variantOverride) {
		if (variantOverride) return `data-${variantOverride}-${part}`;
		return `${this.#prefix}${part}`;
	}
	selector(part, variantOverride) {
		return `[${this.getAttr(part, variantOverride)}]`;
	}
};
function createBitsAttrs(config) {
	const bitsAttrs = new BitsAttrs(config);
	return {
		...bitsAttrs.attrs,
		selector: bitsAttrs.selector,
		getAttr: bitsAttrs.getAttr
	};
}
var ARROW_DOWN = "ArrowDown";
var ARROW_LEFT = "ArrowLeft";
var ARROW_RIGHT = "ArrowRight";
var ARROW_UP = "ArrowUp";
var CAPS_LOCK = "CapsLock";
var CONTROL = "Control";
var ENTER = "Enter";
var ESCAPE = "Escape";
var HOME = "Home";
var META = "Meta";
var PAGE_DOWN = "PageDown";
var PAGE_UP = "PageUp";
var SHIFT = "Shift";
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/internal/is.js
var isBrowser$1 = typeof document !== "undefined";
var isIOS = getIsIOS();
function getIsIOS() {
	return isBrowser$1 && window?.navigator?.userAgent && (/iP(ad|hone|od)/.test(window.navigator.userAgent) || window?.navigator?.maxTouchPoints > 2 && /iPad|Macintosh/.test(window?.navigator.userAgent));
}
function isHTMLElement$1(element) {
	return element instanceof HTMLElement;
}
function isElement$1(element) {
	return element instanceof Element;
}
function isElementOrSVGElement(element) {
	return element instanceof Element || element instanceof SVGElement;
}
/**
* Whether the element is natively disabled, including via an ancestor `<fieldset disabled>`.
* Browsers still dispatch pointer events to disabled form controls, so handlers that
* open/toggle on `pointerdown`/`pointerup` need to check this.
*/
function isDisabledElement(node) {
	return node?.matches(":disabled") ?? false;
}
function isTouch(e) {
	return e.pointerType === "touch";
}
function isNotNull(value) {
	return value !== null;
}
/**
* Determines if the provided object is a valid `HTMLInputElement` with
* a `select` method available.
*/
function isSelectableInput(element) {
	return element instanceof HTMLInputElement && "select" in element;
}
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/internal/animations-complete.js
var AnimationsComplete = class {
	#opts;
	#currentFrame = null;
	#observer = null;
	#runId = 0;
	constructor(opts) {
		this.#opts = opts;
	}
	#cleanup() {
		if (this.#currentFrame !== null) {
			window.cancelAnimationFrame(this.#currentFrame);
			this.#currentFrame = null;
		}
		this.#observer?.disconnect();
		this.#observer = null;
		this.#runId++;
	}
	run(fn) {
		this.#cleanup();
		const runId = this.#runId;
		const executeIfCurrent = () => {
			if (runId !== this.#runId) return;
			this.#executeCallback(fn);
		};
		const waitForAnimations = () => {
			if (runId !== this.#runId) return;
			const node = this.#opts.ref.current;
			if (!node) return;
			if (typeof node.getAnimations !== "function") {
				this.#executeCallback(fn);
				return;
			}
			const animations = node.getAnimations();
			if (animations.length === 0) {
				executeIfCurrent();
				return;
			}
			Promise.all(animations.map((animation) => animation.finished)).then(() => {
				executeIfCurrent();
			}).catch(() => {
				if (runId !== this.#runId) return;
				if (node.getAnimations().some((animation) => animation.pending || animation.playState !== "finished")) {
					waitForAnimations();
					return;
				}
				executeIfCurrent();
			});
		};
		const requestWaitForAnimations = () => {
			this.#currentFrame = window.requestAnimationFrame(() => {
				this.#currentFrame = null;
				waitForAnimations();
			});
		};
		if (!this.#opts.afterTick.current) {
			requestWaitForAnimations();
			return;
		}
		this.#currentFrame = window.requestAnimationFrame(() => {
			this.#currentFrame = null;
			const startingStyleAttr = "data-starting-style";
			const node = this.#opts.ref.current;
			if (!node) return;
			if (!node.hasAttribute(startingStyleAttr)) {
				requestWaitForAnimations();
				return;
			}
			this.#observer = new MutationObserver(() => {
				if (runId !== this.#runId) return;
				if (node.hasAttribute(startingStyleAttr)) return;
				this.#observer?.disconnect();
				this.#observer = null;
				requestWaitForAnimations();
			});
			this.#observer.observe(node, {
				attributes: true,
				attributeFilter: [startingStyleAttr]
			});
		});
	}
	#executeCallback(fn) {
		const runId = this.#runId;
		const execute = () => {
			if (runId !== this.#runId) return;
			fn();
		};
		if (this.#opts.afterTick.current) afterTick(execute);
		else execute();
	}
};
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/internal/presence-manager.svelte.js
var PresenceManager = class {
	#opts;
	#enabled;
	#afterAnimations;
	#shouldRender = false;
	#transitionStatus = void 0;
	#hasMounted = false;
	#transitionFrame = null;
	constructor(opts) {
		this.#opts = opts;
		this.#shouldRender = opts.open.current;
		this.#enabled = opts.enabled ?? true;
		this.#afterAnimations = new AnimationsComplete({
			ref: this.#opts.ref,
			afterTick: this.#opts.open
		});
		watch(() => this.#opts.open.current, (isOpen) => {
			if (!this.#hasMounted) {
				this.#hasMounted = true;
				if (isOpen === this.#shouldRender) return;
			}
			this.#clearTransitionFrame();
			if (!isOpen && this.#opts.shouldSkipExitAnimation?.()) {
				this.#shouldRender = false;
				this.#transitionStatus = void 0;
				this.#opts.onComplete?.();
				return;
			}
			if (isOpen) this.#shouldRender = true;
			this.#transitionStatus = isOpen ? "starting" : "ending";
			if (isOpen) this.#transitionFrame = window.requestAnimationFrame(() => {
				this.#transitionFrame = null;
				if (this.#opts.open.current) this.#transitionStatus = void 0;
			});
			if (!this.#enabled) {
				if (!isOpen) this.#shouldRender = false;
				this.#transitionStatus = void 0;
				this.#opts.onComplete?.();
				return;
			}
			this.#afterAnimations.run(() => {
				if (isOpen === this.#opts.open.current) {
					if (!this.#opts.open.current) this.#shouldRender = false;
					this.#transitionStatus = void 0;
					this.#opts.onComplete?.();
				}
			});
		});
	}
	get shouldRender() {
		return this.#shouldRender;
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
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/internal/noop.js
/**
* A no operation function (does nothing)
*/
function noop() {}
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/internal/create-id.js
function createId(prefixOrUid, uid) {
	if (uid === void 0) return `bits-${prefixOrUid}`;
	return `bits-${prefixOrUid}-${uid}`;
}
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/bits/utilities/portal/portal-consumer.svelte
function Portal_consumer($$renderer, $$props) {
	const { children } = $$props;
	$$renderer.push(`<!---->`);
	children?.($$renderer);
	$$renderer.push(`<!---->`);
	$$renderer.push(`<!---->`);
}
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/bits/utilities/config/bits-config.js
var BitsConfigContext = new Context("BitsConfig");
/**
* Gets the current Bits UI configuration state from the context.
*
* Returns a default configuration (where all values are `undefined`) if no configuration is found.
*/
function getBitsConfig() {
	const fallback = new BitsConfigState(null, {});
	return BitsConfigContext.getOr(fallback).opts;
}
/**
* Configuration state that inherits from parent configurations.
*
* @example
* Config resolution:
* ```
* Level 1: { defaultPortalTo: "#some-element", theme: "dark" }
* Level 2: { spacing: "large" } // inherits defaultPortalTo="#some-element", theme="dark"
* Level 3: { theme: "light" }   // inherits defaultPortalTo="#some-element", spacing="large", overrides theme="light"
* ```
*/
var BitsConfigState = class {
	opts;
	constructor(parent, opts) {
		const resolveConfigOption = createConfigResolver(parent, opts);
		this.opts = {
			dir: resolveConfigOption((config) => config.dir),
			defaultPortalTo: resolveConfigOption((config) => config.defaultPortalTo),
			defaultLocale: resolveConfigOption((config) => config.defaultLocale)
		};
	}
};
/**
* Returns a config resolver that resolves a given config option's value.
*
* The resolver creates reactive boxes that resolve config option values using this priority:
* 1. Current level's value (if defined)
* 2. Parent level's value (if defined and current is undefined)
* 3. `undefined` (if no value is found in either parent or child)
*
* @param parent - Parent configuration state (null if this is root level)
* @param currentOpts - Current level's configuration options
*
* @example
* ```typescript
* // Given this hierarchy:
* // Root: { defaultPortalTo: "#some-element" }
* // Child: { someOtherProp: "value" } // no defaultPortalTo specified
*
* const resolveConfigOption = createConfigResolver(parent, opts);
* const portalTo = resolveConfigOption(config => config.defaultPortalTo);
*
* // portalTo.current === "#some-element" (inherited from parent)
* // even when child didn't specify `defaultPortalTo`
* ```
*/
function createConfigResolver(parent, currentOpts) {
	return (getter) => {
		return boxWith(() => {
			const value = getter(currentOpts)?.current;
			if (value !== void 0) return value;
			if (parent === null) return void 0;
			return getter(parent.opts)?.current;
		});
	};
}
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/bits/utilities/config/prop-resolvers.js
/**
* Creates a generic prop resolver that follows a standard priority chain:
* 1. The getter's prop value (if defined)
* 2. The config default value (if no getter prop value is defined)
* 3. The fallback value (if no config value found)
*/
function createPropResolver(configOption, fallback) {
	return (getProp) => {
		const config = getBitsConfig();
		return boxWith(() => {
			const propValue = getProp();
			if (propValue !== void 0) return propValue;
			const option = configOption(config).current;
			if (option !== void 0) return option;
			return fallback;
		});
	};
}
/**
* Resolves a portal's `to` value using the prop, the config default, or a fallback.
*
* Default value: `"body"`
*/
var resolvePortalToProp = createPropResolver((config) => config.defaultPortalTo, "body");
/**
* Resolves a reading direction using the prop, the config default, or a fallback.
*
* Default value: `"ltr"`
*/
var resolveDirProp = createPropResolver((config) => config.dir, "ltr");
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/bits/utilities/portal/portal.svelte
function Portal($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { to: toProp, children, disabled } = $$props;
		const to = resolvePortalToProp(() => toProp);
		const context = getAllContexts();
		let target = derived(getTarget);
		function getTarget() {
			if (!isBrowser$1 || disabled) return null;
			let localTarget = null;
			if (typeof to.current === "string") localTarget = document.querySelector(to.current);
			else localTarget = to.current;
			return localTarget;
		}
		let instance;
		function unmountInstance() {
			if (instance) {
				unmount(instance);
				instance = null;
			}
		}
		watch([() => target(), () => disabled], ([target, disabled]) => {
			if (!target || disabled) {
				unmountInstance();
				return;
			}
			instance = mount(Portal_consumer, {
				target,
				props: { children },
				context
			});
			return () => {
				unmountInstance();
			};
		});
		if (disabled) {
			$$renderer.push("<!--[0-->");
			children?.($$renderer);
			$$renderer.push(`<!---->`);
		} else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]-->`);
	});
}
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/internal/events.js
/**
* Creates a typed event dispatcher and listener pair for custom events
* @template T - The type of data that will be passed in the event detail
* @param eventName - The name of the custom event
* @param options - CustomEvent options (bubbles, cancelable, etc.)
*/
var CustomEventDispatcher = class {
	eventName;
	options;
	constructor(eventName, options = {
		bubbles: true,
		cancelable: true
	}) {
		this.eventName = eventName;
		this.options = options;
	}
	createEvent(detail) {
		return new CustomEvent(this.eventName, {
			...this.options,
			detail
		});
	}
	dispatch(element, detail) {
		const event = this.createEvent(detail);
		element.dispatchEvent(event);
		return event;
	}
	listen(element, callback, options) {
		const handler = (event) => {
			callback(event);
		};
		return on(element, this.eventName, handler, options);
	}
};
var capturedEventPaths = /* @__PURE__ */ new WeakMap();
function captureEventPath(event, path = event.composedPath()) {
	capturedEventPaths.set(event, path);
}
function getEventPath(event) {
	return capturedEventPaths.get(event) ?? event.composedPath();
}
function isEventTargetWithin(event, node) {
	if (!node) return false;
	return isElementOrSVGElement(event.target) && node.contains(event.target) || getEventPath(event).includes(node);
}
function getEventTargetClosest(event, selector) {
	for (const target of getEventPath(event)) if (isElementOrSVGElement(target) && target.matches(selector)) return target;
	return isElementOrSVGElement(event.target) ? event.target.closest(selector) : null;
}
function copyEventPath(from, to) {
	captureEventPath(to, getEventPath(from));
}
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/internal/debounce.js
function debounce(fn, wait = 500) {
	let timeout = null;
	let pendingArgs = null;
	const debounced = (...args) => {
		debounced.destroy();
		pendingArgs = args;
		timeout = setTimeout(debounced.flush, wait);
	};
	/** Runs the pending call now, if there is one. */
	debounced.flush = () => {
		if (pendingArgs === null) return;
		const args = pendingArgs;
		debounced.destroy();
		fn(...args);
	};
	debounced.destroy = () => {
		if (timeout !== null) {
			clearTimeout(timeout);
			timeout = null;
		}
		pendingArgs = null;
	};
	return debounced;
}
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/internal/elements.js
function isOrContainsTarget(node, target) {
	return node === target || node.contains(target);
}
function getOwnerDocument(el) {
	return el?.ownerDocument ?? document;
}
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/internal/dom.js
/**
* Determines if the click event truly occurred outside the content node.
* This was added to handle password managers and other elements that may be injected
* into the DOM but visually appear inside the content.
*/
function isClickTrulyOutside(event, contentNode) {
	const { clientX, clientY } = event;
	const rect = contentNode.getBoundingClientRect();
	return clientX < rect.left || clientX > rect.right || clientY < rect.top || clientY > rect.bottom;
}
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/bits/menu/context-menu-attributes.js
var CONTEXT_MENU_TRIGGER_ATTR = "data-context-menu-trigger";
var CONTEXT_MENU_CONTENT_ATTR = "data-context-menu-content";
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/bits/utilities/dismissible-layer/use-dismissable-layer.svelte.js
globalThis.bitsDismissableLayers ??= /* @__PURE__ */ new Map();
var DismissibleLayerState = class DismissibleLayerState {
	static create(opts) {
		return new DismissibleLayerState(opts);
	}
	opts;
	#interactOutsideSnapshot = noop;
	#isValidEventSnapshot = () => false;
	#nodeSnapshot = null;
	#behaviorType = simpleBox("close");
	#interceptedEvents = { pointerdown: false };
	#isResponsibleLayer = false;
	#capturedPointerDown = null;
	#isFocusInsideDOMTree = false;
	#documentObj = void 0;
	#onFocusOutsideSnapshot = noop;
	#unsubClickListener = noop;
	/**
	* Set once the layer is torn down. Deferred work scheduled before teardown can
	* still run afterwards, so every such callback must short-circuit on this
	* before using `this.#nodeSnapshot`. A class field rather than a constructor
	* local so the class-field handlers below can see it too.
	*/
	#destroyed = false;
	constructor(opts) {
		this.opts = opts;
		let unsubEvents = noop;
		let registeredNode = null;
		const cleanup = () => {
			registeredNode = null;
			this.#resetState();
			globalThis.bitsDismissableLayers.delete(this);
			this.#handleInteractOutside.destroy();
			this.#unsubClickListener();
			unsubEvents();
		};
		watch([() => this.opts.enabled.current, () => this.opts.ref.current], ([enabled, node]) => {
			const nextNode = enabled ? node : null;
			if (registeredNode === nextNode) return;
			cleanup();
			if (!nextNode) return;
			registeredNode = nextNode;
			this.#documentObj = getOwnerDocument(nextNode);
			globalThis.bitsDismissableLayers.set(this, this.#behaviorType);
			unsubEvents = this.#addEventListeners();
		});
	}
	#handleFocus = (event) => {
		if (event.defaultPrevented) return;
		if (this.#destroyed || !this.#nodeSnapshot) return;
		afterTick(() => {
			if (this.#destroyed) return;
			if (!this.#nodeSnapshot || this.#isTargetWithinLayer(event.target)) return;
			if (event.target && !this.#isFocusInsideDOMTree) this.#onFocusOutsideSnapshot?.(event);
		});
	};
	#addEventListeners() {
		const document = this.#documentObj;
		const onPointerDownCapture = (event) => {
			run$1(() => {
				this.#handleInteractOutside.flush();
				this.#markInterceptedEvent(event);
				this.#markResponsibleLayer(event);
			});
		};
		const onPointerDown = (event) => {
			if (event.cancelBubble || event !== this.#capturedPointerDown) return;
			this.#markNonInterceptedEvent(event);
			if (event.pointerType === "touch") {
				this.#handleInteractOutside.destroy();
				this.#interactOutside(event);
			} else this.#handleInteractOutside(event);
		};
		document.addEventListener("pointerdown", onPointerDownCapture, true);
		document.addEventListener("pointerdown", onPointerDown);
		return executeCallbacks(() => document.removeEventListener("pointerdown", onPointerDownCapture, true), () => document.removeEventListener("pointerdown", onPointerDown), on(document, "focusin", this.#handleFocus));
	}
	#handleDismiss = (e) => {
		let event = e;
		if (event.defaultPrevented) event = createWrappedEvent(e);
		this.#interactOutsideSnapshot(e);
	};
	#interactOutside = (e) => {
		if (!this.#nodeSnapshot) {
			this.#unsubClickListener();
			return;
		}
		const isEventValid = this.#isValidEventSnapshot(e, this.#nodeSnapshot) || isValidEvent(e, this.#nodeSnapshot);
		if (!this.#isResponsibleLayer || this.#isAnyEventIntercepted() || !isEventValid) {
			this.#unsubClickListener();
			return;
		}
		let event = e;
		if (event.defaultPrevented) event = createWrappedEvent(event);
		if (this.#behaviorType.current !== "close" && this.#behaviorType.current !== "defer-otherwise-close") {
			this.#unsubClickListener();
			return;
		}
		if (e.pointerType === "touch") {
			this.#unsubClickListener();
			let backup = null;
			let unsubClick = noop;
			const dismiss = (event) => {
				unsubClick();
				this.#handleDismiss(event);
			};
			unsubClick = executeCallbacks(on(this.#documentObj, "click", dismiss, { once: true }), on(this.#documentObj, "click", (event) => {
				captureEventPath(event);
				backup = setTimeout(() => dismiss(event), 0);
			}, {
				once: true,
				capture: true
			}), () => {
				if (backup !== null) clearTimeout(backup);
				backup = null;
			});
			this.#unsubClickListener = unsubClick;
		} else this.#interactOutsideSnapshot(event);
	};
	#handleInteractOutside = debounce(this.#interactOutside, 10);
	#markInterceptedEvent = (e) => {
		this.#interceptedEvents[e.type] = true;
	};
	#markNonInterceptedEvent = (e) => {
		this.#interceptedEvents[e.type] = false;
	};
	#markResponsibleLayer = (event) => {
		this.#capturedPointerDown = event;
		captureEventPath(event);
		if (!this.#nodeSnapshot) return;
		this.#isResponsibleLayer = isResponsibleLayer(this);
	};
	#isTargetWithinLayer = (target) => {
		if (!this.#nodeSnapshot) return false;
		return isOrContainsTarget(this.#nodeSnapshot, target);
	};
	/**
	* Resets the per-interaction state. Must stay synchronous.
	*
	* This was a `debounce(..., 20)` from when it was also wired to a capture-phase
	* interaction-end listener and had to land after the 10ms `#handleInteractOutside`
	* debounce. That listener is gone, but the debounce stayed on the `cleanup()` path —
	* and because `watch` runs `cleanup()` once per open (`ref` goes null -> node), every
	* layer scheduled a reset 20ms into its own lifetime. An outside `pointerdown` landing
	* 10-20ms after that cleanup would have its `#isResponsibleLayer` flag cleared by the
	* stale reset in the gap before the debounced `#handleInteractOutside` ran, which then
	* bailed and left the layer open. `cleanup()` destroys `#handleInteractOutside` anyway,
	* so nothing is left in flight that needs to observe the pre-reset state.
	*/
	#resetState = () => {
		for (const eventType in this.#interceptedEvents) this.#interceptedEvents[eventType] = false;
		this.#isResponsibleLayer = false;
		this.#capturedPointerDown = null;
	};
	#isAnyEventIntercepted() {
		return Object.values(this.#interceptedEvents).some(Boolean);
	}
	#onfocuscapture = () => {
		this.#isFocusInsideDOMTree = true;
	};
	#onblurcapture = () => {
		this.#isFocusInsideDOMTree = false;
	};
	props = {
		onfocuscapture: this.#onfocuscapture,
		onblurcapture: this.#onblurcapture
	};
};
function getTopMostDismissableLayer(layersArr = [...globalThis.bitsDismissableLayers]) {
	return layersArr.findLast(([_, { current: behaviorType }]) => behaviorType === "close" || behaviorType === "ignore");
}
function isResponsibleLayer(layer) {
	const layersArr = [...globalThis.bitsDismissableLayers];
	/**
	* We first check if we can find a top layer with `close` or `ignore`.
	* If that top layer was found and is the provided layer, then that layer is
	* responsible for the outside interaction. Otherwise, we know that all layers defer so
	* the first layer is the responsible one.
	*/
	const topMostLayer = getTopMostDismissableLayer(layersArr);
	if (topMostLayer) return topMostLayer[0] === layer;
	const [firstLayer] = layersArr[0];
	return firstLayer === layer;
}
function isValidEvent(e, node) {
	const target = e.target;
	if (!isElementOrSVGElement(target)) return false;
	const targetIsContextMenuTrigger = Boolean(getEventTargetClosest(e, `[${CONTEXT_MENU_TRIGGER_ATTR}]`));
	const nodeIsContextMenu = Boolean(node.closest(`[${CONTEXT_MENU_CONTENT_ATTR}]`));
	if ("button" in e && e.button > 0 && !targetIsContextMenuTrigger) return false;
	if ("button" in e && e.button === 0 && targetIsContextMenuTrigger && nodeIsContextMenu) return true;
	if (targetIsContextMenuTrigger && nodeIsContextMenu) return false;
	return getOwnerDocument(target).documentElement.contains(target) && !isEventTargetWithin(e, node) && isClickTrulyOutside(e, node);
}
function createWrappedEvent(e) {
	const capturedCurrentTarget = e.currentTarget;
	const capturedTarget = e.target;
	let newEvent;
	if (e instanceof PointerEvent) newEvent = new PointerEvent(e.type, e);
	else newEvent = new PointerEvent("pointerdown", e);
	let isPrevented = false;
	const wrappedEvent = new Proxy(newEvent, { get: (target, prop) => {
		if (prop === "currentTarget") return capturedCurrentTarget;
		if (prop === "target") return capturedTarget;
		if (prop === "preventDefault") return () => {
			isPrevented = true;
			if (typeof target.preventDefault === "function") target.preventDefault();
		};
		if (prop === "defaultPrevented") return isPrevented;
		if (prop in target) {
			const value = target[prop];
			return typeof value === "function" ? value.bind(target) : value;
		}
		const value = e[prop];
		return typeof value === "function" ? value.bind(e) : value;
	} });
	copyEventPath(e, wrappedEvent);
	return wrappedEvent;
}
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/bits/utilities/dismissible-layer/dismissible-layer.svelte
function Dismissible_layer($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { interactOutsideBehavior = "close", onInteractOutside = noop, onFocusOutside = noop, id, children, enabled, isValidEvent = () => false, ref } = $$props;
		const dismissibleLayerState = DismissibleLayerState.create({
			id: boxWith(() => id),
			interactOutsideBehavior: boxWith(() => interactOutsideBehavior),
			onInteractOutside: boxWith(() => onInteractOutside),
			enabled: boxWith(() => enabled),
			onFocusOutside: boxWith(() => onFocusOutside),
			isValidEvent: boxWith(() => isValidEvent),
			ref: run$1(() => ref)
		});
		children?.($$renderer, { props: dismissibleLayerState.props });
		$$renderer.push(`<!---->`);
	});
}
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/bits/utilities/escape-layer/use-escape-layer.svelte.js
globalThis.bitsEscapeLayers ??= /* @__PURE__ */ new Map();
var EscapeLayerState = class EscapeLayerState {
	static create(opts) {
		return new EscapeLayerState(opts);
	}
	opts;
	domContext;
	constructor(opts) {
		this.opts = opts;
		this.domContext = new DOMContext(this.opts.ref);
		let unsubEvents = noop;
		watch(() => opts.enabled.current, (enabled) => {
			if (enabled) {
				globalThis.bitsEscapeLayers.set(this, opts.escapeKeydownBehavior);
				unsubEvents = this.#addEventListener();
			}
			return () => {
				unsubEvents();
				globalThis.bitsEscapeLayers.delete(this);
			};
		});
	}
	#addEventListener = () => {
		return on(this.domContext.getDocument(), "keydown", this.#onkeydown, { passive: false });
	};
	#onkeydown = (e) => {
		if (e.key !== "Escape" || !isResponsibleEscapeLayer(this)) return;
		const clonedEvent = new KeyboardEvent(e.type, e);
		e.preventDefault();
		const behaviorType = this.opts.escapeKeydownBehavior.current;
		if (behaviorType !== "close" && behaviorType !== "defer-otherwise-close") return;
		this.opts.onEscapeKeydown.current(clonedEvent);
	};
};
function isResponsibleEscapeLayer(instance) {
	const layersArr = [...globalThis.bitsEscapeLayers];
	/**
	* We first check if we can find a top layer with `close` or `ignore`.
	* If that top layer was found and matches the provided node, then the node is
	* responsible for the escape. Otherwise, we know that all layers defer so
	* the first layer is the responsible one.
	*/
	const topMostLayer = layersArr.findLast(([_, { current: behaviorType }]) => behaviorType === "close" || behaviorType === "ignore");
	if (topMostLayer) return topMostLayer[0] === instance;
	const [firstLayerNode] = layersArr[0];
	return firstLayerNode === instance;
}
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/bits/utilities/escape-layer/escape-layer.svelte
function Escape_layer($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { escapeKeydownBehavior = "close", onEscapeKeydown = noop, children, enabled, ref } = $$props;
		EscapeLayerState.create({
			escapeKeydownBehavior: boxWith(() => escapeKeydownBehavior),
			onEscapeKeydown: boxWith(() => onEscapeKeydown),
			enabled: boxWith(() => enabled),
			ref: run$1(() => ref)
		});
		children?.($$renderer);
		$$renderer.push(`<!---->`);
	});
}
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/bits/utilities/focus-scope/focus-scope-manager.js
var FocusScopeManager = class FocusScopeManager {
	static instance;
	#scopeStack = simpleBox([]);
	#focusHistory = /* @__PURE__ */ new WeakMap();
	#preFocusHistory = /* @__PURE__ */ new WeakMap();
	static getInstance() {
		if (!this.instance) this.instance = new FocusScopeManager();
		return this.instance;
	}
	register(scope) {
		const current = this.getActive();
		if (current && current !== scope) current.pause();
		const activeElement = getActiveElement(document);
		if (activeElement && activeElement !== document.body) this.#preFocusHistory.set(scope, activeElement);
		this.#scopeStack.current = this.#scopeStack.current.filter((s) => s !== scope);
		this.#scopeStack.current.unshift(scope);
		scope.resume();
	}
	unregister(scope) {
		this.#scopeStack.current = this.#scopeStack.current.filter((s) => s !== scope);
		const next = this.getActive();
		if (next) next.resume();
	}
	getActive() {
		return this.#scopeStack.current[0];
	}
	setFocusMemory(scope, element) {
		this.#focusHistory.set(scope, element);
	}
	getFocusMemory(scope) {
		return this.#focusHistory.get(scope);
	}
	isActiveScope(scope) {
		return this.getActive() === scope;
	}
	setPreFocusMemory(scope, element) {
		this.#preFocusHistory.set(scope, element);
	}
	getPreFocusMemory(scope) {
		return this.#preFocusHistory.get(scope);
	}
	clearPreFocusMemory(scope) {
		this.#preFocusHistory.delete(scope);
	}
};
// node_modules/.pnpm/tabbable@6.5.2/node_modules/tabbable/dist/index.esm.js
/*!
* tabbable 6.5.2
* @license MIT, https://github.com/focus-trap/tabbable/blob/master/LICENSE
*/
var candidateSelectors = [
	"input:not([inert]):not([inert] *)",
	"select:not([inert]):not([inert] *)",
	"textarea:not([inert]):not([inert] *)",
	"a[href]:not([inert]):not([inert] *)",
	"area[href]:not([inert]):not([inert] *)",
	"button:not([inert]):not([inert] *)",
	"[tabindex]:not(slot):not([inert]):not([inert] *)",
	"audio[controls]:not([inert]):not([inert] *)",
	"video[controls]:not([inert]):not([inert] *)",
	"[contenteditable]:not([contenteditable=\"false\"]):not([inert]):not([inert] *)",
	"details>summary:first-of-type:not([inert]):not([inert] *)",
	"details:not([inert]):not([inert] *)"
];
var candidateSelector = /* #__PURE__ */ candidateSelectors.join(",");
var NoElement = typeof Element === "undefined";
var matches = NoElement ? function() {} : Element.prototype.matches || Element.prototype.msMatchesSelector || Element.prototype.webkitMatchesSelector;
var getRootNode = !NoElement && Element.prototype.getRootNode ? function(element) {
	return element == null || element.getRootNode == null ? void 0 : element.getRootNode();
} : function(element) {
	return element == null ? void 0 : element.ownerDocument;
};
/**
* Determines if a node is inert or in an inert ancestor.
* @param {Node} [node]
* @param {boolean} [lookUp] If true and `node` is not inert, looks up at ancestors to
*  see if any of them are inert. If false, only `node` itself is considered.
* @returns {boolean} True if inert itself or by way of being in an inert ancestor.
*  False if `node` is falsy.
*/
var _isInert = function isInert(node, lookUp) {
	if (lookUp === void 0) lookUp = true;
	var inertAtt = node == null || node.getAttribute == null ? void 0 : node.getAttribute("inert");
	return inertAtt === "" || inertAtt === "true" || lookUp && node && (typeof node.closest === "function" ? node.closest("[inert]") : _isInert(node.parentNode));
};
/**
* Determines if a node's content is editable.
* @param {Element} [node]
* @returns True if it's content-editable; false if it's not or `node` is falsy.
*/
var isContentEditable = function isContentEditable(node) {
	var _node$getAttribute;
	var attValue = node == null || node.getAttribute == null || (_node$getAttribute = node.getAttribute("contenteditable")) == null ? void 0 : _node$getAttribute.toLowerCase();
	return attValue === "" || attValue === "true" || attValue === "plaintext-only";
};
/**
* @param {Element} el container to check in
* @param {boolean} includeContainer add container to check
* @param {(node: Element) => boolean} filter filter candidates
* @returns {Element[]}
*/
var getCandidates = function getCandidates(el, includeContainer, filter) {
	if (_isInert(el)) return [];
	var candidates = Array.prototype.slice.apply(el.querySelectorAll(candidateSelector));
	if (includeContainer && matches.call(el, candidateSelector)) candidates.unshift(el);
	candidates = candidates.filter(filter);
	return candidates;
};
/**
* @callback GetShadowRoot
* @param {Element} element to check for shadow root
* @returns {ShadowRoot|boolean} ShadowRoot if available or boolean indicating if a shadowRoot is attached but not available.
*/
/**
* @callback ShadowRootFilter
* @param {Element} shadowHostNode the element which contains shadow content
* @returns {boolean} true if a shadow root could potentially contain valid candidates.
*/
/**
* @typedef {Object} CandidateScope
* @property {Element} scopeParent contains inner candidates
* @property {Element[]} candidates list of candidates found in the scope parent
*/
/**
* @typedef {Object} IterativeOptions
* @property {GetShadowRoot|boolean} getShadowRoot true if shadow support is enabled; falsy if not;
*  if a function, implies shadow support is enabled and either returns the shadow root of an element
*  or a boolean stating if it has an undisclosed shadow root
* @property {(node: Element) => boolean} filter filter candidates
* @property {boolean} flatten if true then result will flatten any CandidateScope into the returned list
* @property {ShadowRootFilter} shadowRootFilter filter shadow roots;
*/
/**
* @param {Element[]} elements list of element containers to match candidates from
* @param {boolean} includeContainer add container list to check
* @param {IterativeOptions} options
* @returns {Array.<Element|CandidateScope>}
*/
var _getCandidatesIteratively = function getCandidatesIteratively(elements, includeContainer, options) {
	var candidates = [];
	var elementsToCheck = Array.from(elements);
	while (elementsToCheck.length) {
		var element = elementsToCheck.shift();
		if (_isInert(element, false)) continue;
		if (element.tagName === "SLOT") {
			var assigned = element.assignedElements();
			var nestedCandidates = _getCandidatesIteratively(assigned.length ? assigned : element.children, true, options);
			if (options.flatten) candidates.push.apply(candidates, nestedCandidates);
			else candidates.push({
				scopeParent: element,
				candidates: nestedCandidates
			});
		} else {
			if (matches.call(element, candidateSelector) && options.filter(element) && (includeContainer || !elements.includes(element))) candidates.push(element);
			var shadowRoot = element.shadowRoot || typeof options.getShadowRoot === "function" && options.getShadowRoot(element);
			var validShadowRoot = !_isInert(shadowRoot, false) && (!options.shadowRootFilter || options.shadowRootFilter(element));
			if (shadowRoot && validShadowRoot) {
				var _nestedCandidates = _getCandidatesIteratively(shadowRoot === true ? element.children : shadowRoot.children, true, options);
				if (options.flatten) candidates.push.apply(candidates, _nestedCandidates);
				else candidates.push({
					scopeParent: element,
					candidates: _nestedCandidates
				});
			} else elementsToCheck.unshift.apply(elementsToCheck, element.children);
		}
	}
	return candidates;
};
/**
* @private
* Determines if the node has an explicitly specified `tabindex` attribute.
* @param {HTMLElement} node
* @returns {boolean} True if so; false if not.
*/
var hasTabIndex = function hasTabIndex(node) {
	return !isNaN(parseInt(node.getAttribute("tabindex"), 10));
};
/**
* Determine the tab index of a given node.
* @param {HTMLElement} node
* @returns {number} Tab order (negative, 0, or positive number).
* @throws {Error} If `node` is falsy.
*/
var getTabIndex = function getTabIndex(node) {
	if (!node) throw new Error("No node provided");
	if (node.tabIndex < 0) {
		if ((/^(AUDIO|VIDEO|DETAILS)$/.test(node.tagName) || isContentEditable(node)) && !hasTabIndex(node)) return 0;
	}
	return node.tabIndex;
};
/**
* Determine the tab index of a given node __for sort order purposes__.
* @param {HTMLElement} node
* @param {boolean} [isScope] True for a custom element with shadow root or slot that, by default,
*  has tabIndex -1, but needs to be sorted by document order in order for its content to be
*  inserted into the correct sort position.
* @returns {number} Tab order (negative, 0, or positive number).
*/
var getSortOrderTabIndex = function getSortOrderTabIndex(node, isScope) {
	var tabIndex = getTabIndex(node);
	if (tabIndex < 0 && isScope && !hasTabIndex(node)) return 0;
	return tabIndex;
};
var sortOrderedTabbables = function sortOrderedTabbables(a, b) {
	return a.tabIndex === b.tabIndex ? a.documentOrder - b.documentOrder : a.tabIndex - b.tabIndex;
};
var isInput = function isInput(node) {
	return node.tagName === "INPUT";
};
var isHiddenInput = function isHiddenInput(node) {
	return isInput(node) && node.type === "hidden";
};
var isDetailsWithSummary = function isDetailsWithSummary(node) {
	return node.tagName === "DETAILS" && Array.prototype.slice.apply(node.children).some(function(child) {
		return child.tagName === "SUMMARY";
	});
};
var getCheckedRadio = function getCheckedRadio(nodes, form) {
	for (var i = 0; i < nodes.length; i++) if (nodes[i].checked && nodes[i].form === form) return nodes[i];
};
var isTabbableRadio = function isTabbableRadio(node) {
	if (!node.name) return true;
	var radioScope = node.form || getRootNode(node);
	var queryRadios = function queryRadios(name) {
		return radioScope.querySelectorAll("input[type=\"radio\"][name=\"" + name + "\"]");
	};
	var radioSet;
	if (typeof window !== "undefined" && typeof window.CSS !== "undefined" && typeof window.CSS.escape === "function") radioSet = queryRadios(window.CSS.escape(node.name));
	else try {
		radioSet = queryRadios(node.name);
	} catch (err) {
		console.error("Looks like you have a radio button with a name attribute containing invalid CSS selector characters and need the CSS.escape polyfill: %s", err.message);
		return false;
	}
	var checked = getCheckedRadio(radioSet, node.form);
	return !checked || checked === node;
};
var isRadio = function isRadio(node) {
	return isInput(node) && node.type === "radio";
};
var isNonTabbableRadio = function isNonTabbableRadio(node) {
	return isRadio(node) && !isTabbableRadio(node);
};
var isZeroArea = function isZeroArea(node) {
	var _node$getBoundingClie = node.getBoundingClientRect(), width = _node$getBoundingClie.width, height = _node$getBoundingClie.height;
	return width === 0 && height === 0;
};
var isHidden = function isHidden(node, _ref) {
	var displayCheck = _ref.displayCheck, getShadowRoot = _ref.getShadowRoot;
	if (displayCheck === "full-native") {
		if ("checkVisibility" in node) return !node.checkVisibility({
			checkOpacity: false,
			opacityProperty: false,
			contentVisibilityAuto: true,
			visibilityProperty: true,
			checkVisibilityCSS: true
		});
	}
	var visibility = getComputedStyle(node).visibility;
	if (visibility === "hidden" || visibility === "collapse") return true;
	var nodeUnderDetails = matches.call(node, "details>summary:first-of-type") ? node.parentElement : node;
	if (matches.call(nodeUnderDetails, "details:not([open]) *")) return true;
	if (!displayCheck || displayCheck === "full" || displayCheck === "full-native" || displayCheck === "legacy-full") {
		if (typeof getShadowRoot === "function") {
			var originalNode = node;
			while (node) {
				var parentElement = node.parentElement;
				var rootNode = getRootNode(node);
				if (parentElement && !parentElement.shadowRoot && getShadowRoot(parentElement) === true) return isZeroArea(node);
				else if (node.assignedSlot) node = node.assignedSlot;
				else if (!parentElement && rootNode !== node.ownerDocument) node = rootNode.host;
				else node = parentElement;
			}
			node = originalNode;
		}
		if (node.isConnected) return !node.getClientRects().length;
		if (displayCheck !== "legacy-full") return true;
	} else if (displayCheck === "non-zero-area") return isZeroArea(node);
	return false;
};
var isDisabledFromFieldset = function isDisabledFromFieldset(node) {
	if (/^(INPUT|BUTTON|SELECT|TEXTAREA)$/.test(node.tagName)) {
		var parentNode = node.parentElement;
		while (parentNode) {
			if (parentNode.tagName === "FIELDSET" && parentNode.disabled) {
				for (var i = 0; i < parentNode.children.length; i++) {
					var child = parentNode.children.item(i);
					if (child.tagName === "LEGEND") return matches.call(parentNode, "fieldset[disabled] *") ? true : !child.contains(node);
				}
				return true;
			}
			parentNode = parentNode.parentElement;
		}
	}
	return false;
};
var isNodeMatchingSelectorFocusable = function isNodeMatchingSelectorFocusable(options, node) {
	if (node.disabled || isHiddenInput(node) || isHidden(node, options) || isDetailsWithSummary(node) || isDisabledFromFieldset(node)) return false;
	return true;
};
var isNodeMatchingSelectorTabbable = function isNodeMatchingSelectorTabbable(options, node) {
	if (isNonTabbableRadio(node) || getTabIndex(node) < 0 || !isNodeMatchingSelectorFocusable(options, node)) return false;
	return true;
};
var isShadowRootTabbable = function isShadowRootTabbable(shadowHostNode) {
	var tabIndex = parseInt(shadowHostNode.getAttribute("tabindex"), 10);
	if (isNaN(tabIndex) || tabIndex >= 0) return true;
	return false;
};
/**
* @param {Array.<Element|CandidateScope>} candidates
* @returns Element[]
*/
var _sortByOrder = function sortByOrder(candidates) {
	var regularTabbables = [];
	var orderedTabbables = [];
	candidates.forEach(function(item, i) {
		var isScope = !!item.scopeParent;
		var element = isScope ? item.scopeParent : item;
		var candidateTabindex = getSortOrderTabIndex(element, isScope);
		var elements = isScope ? _sortByOrder(item.candidates) : element;
		if (candidateTabindex === 0) isScope ? regularTabbables.push.apply(regularTabbables, elements) : regularTabbables.push(element);
		else orderedTabbables.push({
			documentOrder: i,
			tabIndex: candidateTabindex,
			item,
			isScope,
			content: elements
		});
	});
	return orderedTabbables.sort(sortOrderedTabbables).reduce(function(acc, sortable) {
		sortable.isScope ? acc.push.apply(acc, sortable.content) : acc.push(sortable.content);
		return acc;
	}, []).concat(regularTabbables);
};
var tabbable = function tabbable(container, options) {
	options = options || {};
	var candidates;
	if (options.getShadowRoot) candidates = _getCandidatesIteratively([container], options.includeContainer, {
		filter: isNodeMatchingSelectorTabbable.bind(null, options),
		flatten: false,
		getShadowRoot: options.getShadowRoot,
		shadowRootFilter: isShadowRootTabbable
	});
	else candidates = getCandidates(container, options.includeContainer, isNodeMatchingSelectorTabbable.bind(null, options));
	return _sortByOrder(candidates);
};
var focusable = function focusable(container, options) {
	options = options || {};
	var candidates;
	if (options.getShadowRoot) candidates = _getCandidatesIteratively([container], options.includeContainer, {
		filter: isNodeMatchingSelectorFocusable.bind(null, options),
		flatten: true,
		getShadowRoot: options.getShadowRoot
	});
	else candidates = getCandidates(container, options.includeContainer, isNodeMatchingSelectorFocusable.bind(null, options));
	return candidates;
};
var isTabbable = function isTabbable(node, options) {
	options = options || {};
	if (!node) throw new Error("No node provided");
	if (matches.call(node, candidateSelector) === false) return false;
	return isNodeMatchingSelectorTabbable(options, node);
};
var focusableCandidateSelector = /* #__PURE__ */ candidateSelectors.concat("iframe:not([inert]):not([inert] *)").join(",");
var isFocusable = function isFocusable(node, options) {
	options = options || {};
	if (!node) throw new Error("No node provided");
	if (matches.call(node, focusableCandidateSelector) === false) return false;
	return isNodeMatchingSelectorFocusable(options, node);
};
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/bits/utilities/focus-scope/focus-scope.svelte.js
function retargetToScopeTree(node, container) {
	const scopeRoot = container.getRootNode();
	while (node) {
		const root = node.getRootNode();
		if (root === scopeRoot) return node;
		node = root !== node && "host" in root ? root.host : null;
	}
	return null;
}
var FocusScope = class FocusScope {
	#paused = false;
	#container = null;
	#manager = FocusScopeManager.getInstance();
	#cleanupFns = [];
	#opts;
	constructor(opts) {
		this.#opts = opts;
	}
	get paused() {
		return this.#paused;
	}
	pause() {
		this.#paused = true;
	}
	resume() {
		this.#paused = false;
	}
	#cleanup() {
		for (const fn of this.#cleanupFns) fn();
		this.#cleanupFns = [];
	}
	mount(container) {
		if (this.#container === container) return;
		if (this.#container) this.unmount();
		this.#container = container;
		this.#manager.register(this);
		this.#setupEventListeners();
		this.#handleOpenAutoFocus();
	}
	unmount() {
		if (!this.#container) return;
		this.#cleanup();
		this.#handleCloseAutoFocus();
		this.#manager.unregister(this);
		this.#manager.clearPreFocusMemory(this);
		this.#container = null;
	}
	#handleOpenAutoFocus() {
		if (!this.#container) return;
		const event = new CustomEvent("focusScope.onOpenAutoFocus", {
			bubbles: false,
			cancelable: true
		});
		this.#opts.onOpenAutoFocus.current(event);
		if (!event.defaultPrevented) requestAnimationFrame(() => {
			if (!this.#container || this.#paused || !this.#manager.isActiveScope(this) || this.#container.contains(retargetToScopeTree(getActiveElement(this.#container.ownerDocument), this.#container))) return;
			const firstTabbable = this.#getFirstTabbable();
			if (firstTabbable) {
				firstTabbable.focus({ preventScroll: true });
				this.#manager.setFocusMemory(this, firstTabbable);
			} else this.#container.focus({ preventScroll: true });
		});
	}
	#handleCloseAutoFocus() {
		const event = new CustomEvent("focusScope.onCloseAutoFocus", {
			bubbles: false,
			cancelable: true
		});
		this.#opts.onCloseAutoFocus.current?.(event);
		if (!event.defaultPrevented) {
			const preFocusedElement = this.#manager.getPreFocusMemory(this);
			if (preFocusedElement && preFocusedElement.isConnected) try {
				preFocusedElement.focus({ preventScroll: true });
			} catch {
				document.body.focus();
			}
		}
	}
	#setupEventListeners() {
		if (!this.#container || !this.#opts.trap.current) return;
		const container = this.#container;
		const doc = container.ownerDocument;
		const handleFocus = (e) => {
			if (this.#paused || !this.#manager.isActiveScope(this)) return;
			const target = retargetToScopeTree(e.composedPath()[0], container);
			if (target !== null && container.contains(target)) this.#manager.setFocusMemory(this, target);
			else {
				const lastFocused = this.#manager.getFocusMemory(this);
				if (lastFocused && container.contains(lastFocused) && isFocusable(lastFocused)) {
					e.preventDefault();
					lastFocused.focus({ preventScroll: true });
				} else {
					const firstTabbable = this.#getFirstTabbable();
					const firstFocusable = this.#getAllFocusables()[0];
					(firstTabbable || firstFocusable || container).focus({ preventScroll: true });
				}
			}
		};
		const handleKeydown = (e) => {
			if (!this.#opts.loop || this.#paused || e.key !== "Tab") return;
			if (!this.#manager.isActiveScope(this)) return;
			const tabbables = this.#getTabbables();
			if (tabbables.length === 0) return;
			const first = tabbables[0];
			const last = tabbables[tabbables.length - 1];
			if (!e.shiftKey && getActiveElement(doc) === last) {
				e.preventDefault();
				first.focus();
			} else if (e.shiftKey && getActiveElement(doc) === first) {
				e.preventDefault();
				last.focus();
			}
		};
		this.#cleanupFns.push(on(doc, "focusin", handleFocus, { capture: true }), on(container, "keydown", handleKeydown));
		const observer = new MutationObserver(() => {
			const lastFocused = this.#manager.getFocusMemory(this);
			if (lastFocused && !container.contains(lastFocused)) {
				const firstTabbable = this.#getFirstTabbable();
				const firstFocusable = this.#getAllFocusables()[0];
				const elementToFocus = firstTabbable || firstFocusable;
				if (elementToFocus) {
					elementToFocus.focus({ preventScroll: true });
					this.#manager.setFocusMemory(this, elementToFocus);
				} else container.focus({ preventScroll: true });
			}
		});
		observer.observe(container, {
			childList: true,
			subtree: true
		});
		this.#cleanupFns.push(() => observer.disconnect());
	}
	#getTabbables() {
		if (!this.#container) return [];
		return tabbable(this.#container, {
			includeContainer: false,
			getShadowRoot: true
		});
	}
	#getFirstTabbable() {
		return this.#getTabbables()[0] || null;
	}
	#getAllFocusables() {
		if (!this.#container) return [];
		return focusable(this.#container, {
			includeContainer: false,
			getShadowRoot: true
		});
	}
	static use(opts) {
		let scope = null;
		watch([() => opts.ref.current, () => opts.enabled.current], ([ref, enabled]) => {
			if (ref && enabled) {
				if (!scope) scope = new FocusScope(opts);
				scope.mount(ref);
			} else if (scope) {
				scope.unmount();
				scope = null;
			}
		});
		return { get props() {
			return { tabindex: -1 };
		} };
	}
};
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/bits/utilities/focus-scope/focus-scope.svelte
function Focus_scope($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { enabled = false, trapFocus = false, loop = false, onCloseAutoFocus = noop, onOpenAutoFocus = noop, focusScope, ref } = $$props;
		const focusScopeState = FocusScope.use({
			enabled: boxWith(() => enabled),
			trap: boxWith(() => trapFocus),
			loop: run$1(() => loop),
			onCloseAutoFocus: boxWith(() => onCloseAutoFocus),
			onOpenAutoFocus: boxWith(() => onOpenAutoFocus),
			ref: run$1(() => ref)
		});
		focusScope?.($$renderer, { props: focusScopeState.props });
		$$renderer.push(`<!---->`);
	});
}
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/bits/utilities/text-selection-layer/use-text-selection-layer.svelte.js
var noopPointer = () => {};
globalThis.bitsTextSelectionLayers ??= /* @__PURE__ */ new Map();
var TextSelectionLayerState = class TextSelectionLayerState {
	static create(opts) {
		return new TextSelectionLayerState(opts);
	}
	opts;
	domContext;
	#unsubSelectionLock = noop;
	#enabledSnapshot = false;
	#onPointerDownSnapshot = noopPointer;
	#onPointerUpSnapshot = noopPointer;
	constructor(opts) {
		this.opts = opts;
		this.domContext = new DOMContext(opts.ref);
		let unsubEvents = noop;
		watch(() => [
			this.opts.enabled.current,
			this.opts.onPointerDown.current,
			this.opts.onPointerUp.current
		], ([enabled, onPointerDown, onPointerUp]) => {
			this.#enabledSnapshot = enabled;
			this.#onPointerDownSnapshot = onPointerDown;
			this.#onPointerUpSnapshot = onPointerUp;
			if (enabled) {
				globalThis.bitsTextSelectionLayers.set(this, this.opts.enabled);
				unsubEvents();
				unsubEvents = this.#addEventListeners();
			}
			return () => {
				this.#enabledSnapshot = false;
				unsubEvents();
				this.#resetSelectionLock();
				globalThis.bitsTextSelectionLayers.delete(this);
			};
		});
	}
	#addEventListeners() {
		return executeCallbacks(on(this.domContext.getDocument(), "pointerdown", this.#pointerdown), on(this.domContext.getDocument(), "pointerup", this.#pointerup));
	}
	#pointerup = (e) => {
		this.#resetSelectionLock();
		if (e.defaultPrevented) return;
		this.#onPointerUpSnapshot(e);
	};
	#pointerdown = (e) => {
		if (!this.#enabledSnapshot) return;
		this.#resetSelectionLock();
		const node = this.opts.ref.current;
		const target = e.target;
		if (!isHTMLElement$1(node) || !isHTMLElement$1(target)) return;
		/**
		* We only lock user-selection overflow if layer is the top most layer and
		* pointerdown occurred inside the node. You are still allowed to select text
		* outside the node provided pointerdown occurs outside the node.
		*/
		if (!isHighestLayer(this) || !contains(node, target)) return;
		this.#onPointerDownSnapshot(e);
		if (e.defaultPrevented) return;
		this.#unsubSelectionLock = preventTextSelectionOverflow(node, this.domContext.getDocument().body);
	};
	#resetSelectionLock = () => {
		this.#unsubSelectionLock();
		this.#unsubSelectionLock = noop;
	};
};
var getUserSelect = (node) => node.style.userSelect || node.style.webkitUserSelect;
function preventTextSelectionOverflow(node, body) {
	const originalBodyUserSelect = getUserSelect(body);
	const originalNodeUserSelect = getUserSelect(node);
	setUserSelect(body, "none");
	setUserSelect(node, "text");
	return () => {
		setUserSelect(body, originalBodyUserSelect);
		setUserSelect(node, originalNodeUserSelect);
	};
}
function setUserSelect(node, value) {
	node.style.userSelect = value;
	node.style.webkitUserSelect = value;
}
function isHighestLayer(instance) {
	const layersArr = [...globalThis.bitsTextSelectionLayers];
	if (!layersArr.length) return false;
	const highestLayer = layersArr.at(-1);
	if (!highestLayer) return false;
	return highestLayer[0] === instance;
}
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/bits/utilities/text-selection-layer/text-selection-layer.svelte
function Text_selection_layer($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { preventOverflowTextSelection = true, onPointerDown = noop, onPointerUp = noop, id, children, enabled, ref } = $$props;
		TextSelectionLayerState.create({
			id: boxWith(() => id),
			onPointerDown: boxWith(() => onPointerDown),
			onPointerUp: boxWith(() => onPointerUp),
			enabled: boxWith(() => enabled && preventOverflowTextSelection),
			ref: run$1(() => ref)
		});
		children?.($$renderer);
		$$renderer.push(`<!---->`);
	});
}
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/internal/use-id.js
globalThis.bitsIdCounter ??= { current: 0 };
/**
* Generates a unique ID based on a global counter.
*/
function useId(prefix = "bits") {
	globalThis.bitsIdCounter.current++;
	return `${prefix}-${globalThis.bitsIdCounter.current}`;
}
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/internal/shared-state.svelte.js
var SharedState = class {
	#factory;
	#subscribers = 0;
	#state;
	#scope;
	constructor(factory) {
		this.#factory = factory;
	}
	#dispose() {
		this.#subscribers -= 1;
		if (this.#scope && this.#subscribers <= 0) {
			this.#scope();
			this.#state = void 0;
			this.#scope = void 0;
		}
	}
	get(...args) {
		this.#subscribers += 1;
		if (this.#state === void 0) this.#scope = () => {};
		return this.#state;
	}
};
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/internal/body-scroll-lock.svelte.js
var lockMap = new SvelteMap();
var pointerBlockers = /* @__PURE__ */ new Map();
var MANAGED_PROPERTIES = [
	"padding-right",
	"margin-right",
	"overflow",
	"overflow-x",
	"overflow-y",
	"pointer-events",
	"--scrollbar-width"
];
var initialProperties = null;
var modifiedProperties = /* @__PURE__ */ new Set();
var cleanupTimeoutId = null;
var isInCleanupTransition = false;
function setManagedProperty(style, property, value) {
	style.setProperty(property, value);
	modifiedProperties.add(property);
	if (property === "overflow") {
		modifiedProperties.add("overflow-x");
		modifiedProperties.add("overflow-y");
	}
}
var anyLocked = boxWith(() => {
	for (const value of lockMap.values()) if (value) return true;
	return false;
});
var anyPointerBlocking = boxWith(() => {
	for (const [id, locked] of lockMap) if (locked && (pointerBlockers.get(id)?.() ?? true)) return true;
	return false;
});
/**
* We track the time we scheduled the cleanup to prevent race conditions
* when multiple locks are created/destroyed in the same tick, ensuring
* only the last one to schedule the cleanup will run.
*
* reference: https://github.com/huntabyte/bits-ui/issues/1639
*/
var cleanupScheduledAt = null;
var bodyLockStackCount = new SharedState(() => {
	function restoreProperty(documentObj, prop) {
		const initial = initialProperties?.get(prop);
		if (initial?.value) documentObj.body.style.setProperty(prop, initial.value, initial.priority);
		else documentObj.body.style.removeProperty(prop);
	}
	function resetBodyStyle(documentObj) {}
	/**
	* Unlike overflow/padding, pointer-events has no handover flicker to avoid, so it's
	* restored as soon as the last lock goes. A lock that arrives during the cleanup delay
	* sets it again in `afterTick`.
	*
	* reference: https://github.com/huntabyte/bits-ui/issues/2202
	*/
	function restorePointerEvents(documentObj) {
		if (!modifiedProperties.delete("pointer-events")) return;
		restoreProperty(documentObj, "pointer-events");
	}
	function cancelPendingCleanup() {
		if (cleanupTimeoutId === null) return;
		window.clearTimeout(cleanupTimeoutId);
		cleanupTimeoutId = null;
	}
	function scheduleCleanupIfNoNewLocks(delay, callback) {
		cancelPendingCleanup();
		isInCleanupTransition = true;
		cleanupScheduledAt = Date.now();
		const currentCleanupId = cleanupScheduledAt;
		/**
		* We schedule the cleanup to run after a delay to allow new locks to register
		* that might have been added in the same tick as the current cleanup.
		*
		* If a new lock is added in the same tick, the cleanup will be cancelled and
		* a new cleanup will be scheduled.
		*
		* This is to prevent the cleanup from running too early and resetting the body
		* style before the new lock has had a chance to apply its styles.
		*/
		const cleanupFn = () => {
			cleanupTimeoutId = null;
			if (cleanupScheduledAt !== currentCleanupId) return;
			if (!isAnyLocked(lockMap)) {
				isInCleanupTransition = false;
				callback();
			} else isInCleanupTransition = false;
		};
		const actualDelay = delay === null ? 24 : delay;
		cleanupTimeoutId = window.setTimeout(cleanupFn, actualDelay);
	}
	function ensureInitialStyleCaptured() {
		if (initialProperties === null && lockMap.size === 0 && !isInCleanupTransition) {
			document.body.hasAttribute("style");
			initialProperties = /* @__PURE__ */ new Map();
			for (const prop of MANAGED_PROPERTIES) initialProperties.set(prop, {
				value: document.body.style.getPropertyValue(prop),
				priority: document.body.style.getPropertyPriority(prop)
			});
		}
	}
	watch(() => anyLocked.current, () => {
		if (!anyLocked.current) return;
		ensureInitialStyleCaptured();
		isInCleanupTransition = false;
		const htmlStyle = getComputedStyle(document.documentElement);
		const bodyStyle = getComputedStyle(document.body);
		const hasStableGutter = htmlStyle.scrollbarGutter?.includes("stable") || bodyStyle.scrollbarGutter?.includes("stable");
		const verticalScrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
		const config = {
			padding: Number.parseInt(bodyStyle.paddingRight ?? "0", 10) + verticalScrollbarWidth,
			margin: Number.parseInt(bodyStyle.marginRight ?? "0", 10)
		};
		if (verticalScrollbarWidth > 0 && !hasStableGutter) {
			setManagedProperty(document.body.style, "padding-right", `${config.padding}px`);
			setManagedProperty(document.body.style, "margin-right", `${config.margin}px`);
			setManagedProperty(document.body.style, "--scrollbar-width", `${verticalScrollbarWidth}px`);
		}
		setManagedProperty(document.body.style, "overflow", "hidden");
		if (isIOS) on(document, "touchmove", (e) => {
			if (e.target !== document.documentElement) return;
			if (e.touches.length > 1) return;
			e.preventDefault();
		}, { passive: false });
		/**
		* We ensure pointer-events: none is applied _after_ DOM updates, so that any focus/
		* interaction changes from opening overlays/menus complete _before_ we block pointer
		* events.
		*
		* this avoids race conditions where pointer-events could be set too early and break
		* focus/interaction.
		*/
		afterTick(() => {
			if (anyPointerBlocking.current) setManagedProperty(document.body.style, "pointer-events", "none");
			setManagedProperty(document.body.style, "overflow", "hidden");
		});
	});
	watch(() => anyPointerBlocking.current, () => {
		if (!anyLocked.current) return;
		afterTick(() => {
			if (!anyLocked.current) return;
			if (anyPointerBlocking.current) setManagedProperty(document.body.style, "pointer-events", "none");
			else restorePointerEvents(document);
		});
	}, { lazy: true });
	return {
		get lockMap() {
			return lockMap;
		},
		resetBodyStyle,
		restorePointerEvents,
		scheduleCleanupIfNoNewLocks,
		cancelPendingCleanup,
		ensureInitialStyleCaptured
	};
});
var BodyScrollLock = class {
	#id = useId();
	#initialState;
	#restoreScrollDelay = () => null;
	#countState;
	locked;
	constructor(initialState, restoreScrollDelay = () => null, blockPointer = () => true) {
		this.#initialState = initialState;
		this.#restoreScrollDelay = restoreScrollDelay;
		this.#countState = bodyLockStackCount.get();
		if (!this.#countState) return;
		/**
		* Since a new lock is being created, we cancel any pending cleanup to
		* prevent the cleanup from running too early and resetting the body style
		* before the new lock has had a chance to apply its styles.
		*
		* reference: https://github.com/huntabyte/bits-ui/issues/1639
		*/
		this.#countState.cancelPendingCleanup();
		this.#countState.ensureInitialStyleCaptured();
		pointerBlockers.set(this.#id, blockPointer);
		this.#countState.lockMap.set(this.#id, this.#initialState ?? false);
		this.locked = boxWith(() => this.#countState.lockMap.get(this.#id) ?? false, (v) => this.#countState.lockMap.set(this.#id, v));
	}
};
function isAnyLocked(map) {
	for (const [_, value] of map) if (value) return true;
	return false;
}
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/bits/utilities/scroll-lock/scroll-lock.svelte
function Scroll_lock($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { preventScroll = true, restoreScrollDelay = null, blockPointer = () => true } = $$props;
		run$1(() => {
			if (preventScroll) new BodyScrollLock(preventScroll, () => restoreScrollDelay, blockPointer);
		});
	});
}
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/internal/arrays.js
/**
* Checks if the given index is valid for the given array.
*
* @param index - The index to check
* @param arr - The array to check
*/
function isValidIndex(index, arr) {
	return index >= 0 && index < arr.length;
}
/**
* Returns the array element after the given index, or undefined for out-of-bounds or empty arrays.
* @param array the array.
* @param index the index of the current element.
* @param loop loop to the beginning of the array if the next index is out of bounds?
*/
/**
* Returns the array element after the given index, or undefined for out-of-bounds or empty arrays.
* For single-element arrays, returns the element if the index is 0.
* @param array the array.
* @param index the index of the current element.
* @param loop loop to the beginning of the array if the next index is out of bounds?
*/
function next(array, index, loop = true) {
	if (array.length === 0 || index < 0 || index >= array.length) return;
	if (array.length === 1 && index === 0) return array[0];
	if (index === array.length - 1) return loop ? array[0] : void 0;
	return array[index + 1];
}
/**
* Returns the array element prior to the given index, or undefined for out-of-bounds or empty arrays.
* For single-element arrays, returns the element if the index is 0.
* @param array the array.
* @param index the index of the current element.
* @param loop loop to the end of the array if the previous index is out of bounds?
*/
function prev(array, index, loop = true) {
	if (array.length === 0 || index < 0 || index >= array.length) return;
	if (array.length === 1 && index === 0) return array[0];
	if (index === 0) return loop ? array[array.length - 1] : void 0;
	return array[index - 1];
}
/**
* Returns the element some number after the given index. If the target index is out of bounds:
*   - If looping is disabled, the first or last element will be returned.
*   - If looping is enabled, it will wrap around the array.
* Returns undefined for empty arrays or out-of-bounds initial indices.
* @param array the array.
* @param index the index of the current element.
* @param increment the number of elements to move forward (can be negative).
* @param loop loop around the array if the target index is out of bounds?
*/
function forward(array, index, increment, loop = true) {
	if (array.length === 0 || index < 0 || index >= array.length) return;
	let targetIndex = index + increment;
	if (loop) targetIndex = (targetIndex % array.length + array.length) % array.length;
	else targetIndex = Math.max(0, Math.min(targetIndex, array.length - 1));
	return array[targetIndex];
}
/**
* Returns the element some number before the given index. If the target index is out of bounds:
*   - If looping is disabled, the first or last element will be returned.
*   - If looping is enabled, it will wrap around the array.
* Returns undefined for empty arrays or out-of-bounds initial indices.
* @param array the array.
* @param index the index of the current element.
* @param decrement the number of elements to move backward (can be negative).
* @param loop loop around the array if the target index is out of bounds?
*/
function backward(array, index, decrement, loop = true) {
	if (array.length === 0 || index < 0 || index >= array.length) return;
	let targetIndex = index - decrement;
	if (loop) targetIndex = (targetIndex % array.length + array.length) % array.length;
	else targetIndex = Math.max(0, Math.min(targetIndex, array.length - 1));
	return array[targetIndex];
}
/**
* Finds the next matching item from a list of values based on a search string.
*
* This function handles several special cases in typeahead behavior:
*
* 1. Space handling: When a search string ends with a space, it handles it specially:
*    - If there's only one match for the text before the space, it ignores the space
*    - If there are multiple matches and the current match already starts with the search prefix
*      followed by a space, it keeps the current match (doesn't change selection on space)
*    - Only after typing characters beyond the space will it move to a more specific match
*
* 2. Repeated character handling: If a search consists of repeated characters (e.g., "aaa"),
*    it treats it as a single character for matching purposes
*
* 3. Cycling behavior: The function wraps around the values array starting from the current match
*    to find the next appropriate match, creating a cycling selection behavior
*
* @param values - Array of string values to search through (e.g., the text content of menu items)
* @param search - The current search string typed by the user
* @param currentMatch - The currently selected/matched item, if any
* @returns The next matching value that should be selected, or undefined if no match is found
*/
function getNextMatch(values, search, currentMatch) {
	const lowerSearch = search.toLowerCase();
	if (lowerSearch.endsWith(" ")) {
		const searchWithoutSpace = lowerSearch.slice(0, -1);
		/**
		* If there's only one match for the prefix without space, we don't
		* watch to match with space.
		*/
		if (values.filter((value) => value.toLowerCase().startsWith(searchWithoutSpace)).length <= 1) return getNextMatch(values, searchWithoutSpace, currentMatch);
		const currentMatchLowercase = currentMatch?.toLowerCase();
		/**
		* If the current match already starts with the search prefix and has a space afterward,
		* and the user has only typed up to that space, keep the current match until they
		* disambiguate.
		*/
		if (currentMatchLowercase && currentMatchLowercase.startsWith(searchWithoutSpace) && currentMatchLowercase.charAt(searchWithoutSpace.length) === " " && search.trim() === searchWithoutSpace) return currentMatch;
		/**
		* With multiple matches, find items that match the full search string with space
		*/
		const spacedMatches = values.filter((value) => value.toLowerCase().startsWith(lowerSearch));
		/**
		* If we found matches with the space, use the first one that's not the current match
		*/
		if (spacedMatches.length > 0) {
			const currentMatchIndex = currentMatch ? values.indexOf(currentMatch) : -1;
			return wrapArray(spacedMatches, Math.max(currentMatchIndex, 0)).find((match) => match !== currentMatch) || currentMatch;
		}
	}
	const normalizedSearch = search.length > 1 && Array.from(search).every((char) => char === search[0]) ? search[0] : search;
	const normalizedLowerSearch = normalizedSearch.toLowerCase();
	const currentMatchIndex = currentMatch ? values.indexOf(currentMatch) : -1;
	let wrappedValues = wrapArray(values, Math.max(currentMatchIndex, 0));
	if (normalizedSearch.length === 1) wrappedValues = wrappedValues.filter((v) => v !== currentMatch);
	const nextMatch = wrappedValues.find((value) => value?.toLowerCase().startsWith(normalizedLowerSearch));
	return nextMatch !== currentMatch ? nextMatch : void 0;
}
/**
* Wraps an array around itself at a given start index
* Example: `wrapArray(['a', 'b', 'c', 'd'], 2) === ['c', 'd', 'a', 'b']`
*/
function wrapArray(array, startIndex) {
	return array.map((_, index) => array[(startIndex + index) % array.length]);
}
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/bits/utilities/hidden-input.svelte
function Hidden_input($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { value = void 0, $$slots, $$events, ...restProps } = $$props;
		const mergedProps = derived(() => mergeProps(restProps, {
			"aria-hidden": "true",
			tabindex: -1,
			style: {
				...srOnlyStyles,
				position: "absolute",
				top: "0",
				left: "0"
			}
		}));
		if (mergedProps().type === "checkbox") $$renderer.push(`<!--[0--><input${attributes({
			...mergedProps(),
			value,
			defaultchecked: mergedProps().checked
		}, void 0, void 0, void 0, 4)}/>`);
		else $$renderer.push(`<!--[-1--><input${attributes({
			...mergedProps(),
			value,
			defaultvalue: value ?? ""
		}, void 0, void 0, void 0, 4)}/>`);
		$$renderer.push(`<!--]-->`);
		bind_props($$props, { value });
	});
}
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/bits/utilities/floating-layer/floating-root.svelte.js
var FloatingRootContext = new Context("Floating.Root");
var FloatingTooltipRootContext = new Context("Floating.Root");
var FloatingRootState = class FloatingRootState {
	static create(tooltip = false) {
		return tooltip ? FloatingTooltipRootContext.set(new FloatingRootState()) : FloatingRootContext.set(new FloatingRootState());
	}
	anchorNode = simpleBox(null);
	customAnchorNode = simpleBox(null);
	triggerNode = simpleBox(null);
	constructor() {}
};
var FloatingAnchorState = class FloatingAnchorState {
	static create(opts, tooltip = false) {
		return tooltip ? new FloatingAnchorState(opts, FloatingTooltipRootContext.get()) : new FloatingAnchorState(opts, FloatingRootContext.get());
	}
	opts;
	root;
	constructor(opts, root) {
		this.opts = opts;
		this.root = root;
		if (opts.virtualEl && opts.virtualEl.current) root.triggerNode = boxFrom(opts.virtualEl.current);
		else root.triggerNode = opts.ref;
	}
};
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/bits/utilities/floating-layer/components/floating-layer.svelte
function Floating_layer($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { children, tooltip = false } = $$props;
		FloatingRootState.create(run$1(() => tooltip));
		children?.($$renderer);
		$$renderer.push(`<!---->`);
	});
}
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/internal/floating-svelte/floating-utils.svelte.js
function get(valueOrGetValue) {
	return typeof valueOrGetValue === "function" ? valueOrGetValue() : valueOrGetValue;
}
function getDPR(element) {
	if (typeof window === "undefined") return 1;
	return (element.ownerDocument.defaultView || window).devicePixelRatio || 1;
}
function roundByDPR(element, value) {
	const dpr = getDPR(element);
	return Math.round(value * dpr) / dpr;
}
function getFloatingContentCSSVars(name) {
	return {
		[`--bits-${name}-content-transform-origin`]: `var(--bits-floating-transform-origin)`,
		[`--bits-${name}-content-available-width`]: `var(--bits-floating-available-width)`,
		[`--bits-${name}-content-available-height`]: `var(--bits-floating-available-height)`,
		[`--bits-${name}-anchor-width`]: `var(--bits-floating-anchor-width)`,
		[`--bits-${name}-anchor-height`]: `var(--bits-floating-anchor-height)`
	};
}
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/bits/utilities/floating-layer/components/floating-layer-anchor.svelte
function Floating_layer_anchor($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { id, children, virtualEl, ref, tooltip = false } = $$props;
		FloatingAnchorState.create({
			id: boxWith(() => id),
			virtualEl: boxWith(() => virtualEl),
			ref: run$1(() => ref)
		}, run$1(() => tooltip));
		children?.($$renderer);
		$$renderer.push(`<!---->`);
	});
}
// node_modules/.pnpm/@floating-ui+utils@0.2.12/node_modules/@floating-ui/utils/dist/floating-ui.utils.mjs
/**
* Custom positioning reference element.
* @see https://floating-ui.com/docs/virtual-elements
*/
var sides = [
	"top",
	"right",
	"bottom",
	"left"
];
var min = Math.min;
var max = Math.max;
var round = Math.round;
var floor = Math.floor;
var createCoords = (v) => ({
	x: v,
	y: v
});
var oppositeSideMap = {
	left: "right",
	right: "left",
	bottom: "top",
	top: "bottom"
};
function clamp(start, value, end) {
	return max(start, min(value, end));
}
function evaluate(value, param) {
	return typeof value === "function" ? value(param) : value;
}
function getSide(placement) {
	return placement.split("-")[0];
}
function getAlignment(placement) {
	return placement.split("-")[1];
}
function getOppositeAxis(axis) {
	return axis === "x" ? "y" : "x";
}
function getAxisLength(axis) {
	return axis === "y" ? "height" : "width";
}
function getSideAxis(placement) {
	const firstChar = placement[0];
	return firstChar === "t" || firstChar === "b" ? "y" : "x";
}
function getAlignmentAxis(placement) {
	return getOppositeAxis(getSideAxis(placement));
}
function getAlignmentSides(placement, rects, rtl) {
	if (rtl === void 0) rtl = false;
	const alignment = getAlignment(placement);
	const alignmentAxis = getAlignmentAxis(placement);
	const length = getAxisLength(alignmentAxis);
	let mainAlignmentSide = alignmentAxis === "x" ? alignment === (rtl ? "end" : "start") ? "right" : "left" : alignment === "start" ? "bottom" : "top";
	if (rects.reference[length] > rects.floating[length]) mainAlignmentSide = getOppositePlacement(mainAlignmentSide);
	return [mainAlignmentSide, getOppositePlacement(mainAlignmentSide)];
}
function getExpandedPlacements(placement) {
	const oppositePlacement = getOppositePlacement(placement);
	return [
		getOppositeAlignmentPlacement(placement),
		oppositePlacement,
		getOppositeAlignmentPlacement(oppositePlacement)
	];
}
function getOppositeAlignmentPlacement(placement) {
	return placement.includes("start") ? placement.replace("start", "end") : placement.replace("end", "start");
}
var lrPlacement = ["left", "right"];
var rlPlacement = ["right", "left"];
var tbPlacement = ["top", "bottom"];
var btPlacement = ["bottom", "top"];
function getSideList(side, isStart, rtl) {
	switch (side) {
		case "top":
		case "bottom":
			if (rtl) return isStart ? rlPlacement : lrPlacement;
			return isStart ? lrPlacement : rlPlacement;
		case "left":
		case "right": return isStart ? tbPlacement : btPlacement;
		default: return [];
	}
}
function getOppositeAxisPlacements(placement, flipAlignment, direction, rtl) {
	const alignment = getAlignment(placement);
	let list = getSideList(getSide(placement), direction === "start", rtl);
	if (alignment) {
		list = list.map((side) => side + "-" + alignment);
		if (flipAlignment) list = list.concat(list.map(getOppositeAlignmentPlacement));
	}
	return list;
}
function getOppositePlacement(placement) {
	const side = getSide(placement);
	return oppositeSideMap[side] + placement.slice(side.length);
}
function expandPaddingObject(padding) {
	var _padding$top, _padding$right, _padding$bottom, _padding$left;
	return {
		top: (_padding$top = padding.top) != null ? _padding$top : 0,
		right: (_padding$right = padding.right) != null ? _padding$right : 0,
		bottom: (_padding$bottom = padding.bottom) != null ? _padding$bottom : 0,
		left: (_padding$left = padding.left) != null ? _padding$left : 0
	};
}
function getPaddingObject(padding) {
	return typeof padding !== "number" ? expandPaddingObject(padding) : {
		top: padding,
		right: padding,
		bottom: padding,
		left: padding
	};
}
function rectToClientRect(rect) {
	const { x, y, width, height } = rect;
	return {
		width,
		height,
		top: y,
		left: x,
		right: x + width,
		bottom: y + height,
		x,
		y
	};
}
// node_modules/.pnpm/@floating-ui+core@1.8.0/node_modules/@floating-ui/core/dist/floating-ui.core.mjs
function computeCoordsFromPlacement(_ref, placement, rtl) {
	let { reference, floating } = _ref;
	const sideAxis = getSideAxis(placement);
	const alignmentAxis = getAlignmentAxis(placement);
	const alignLength = getAxisLength(alignmentAxis);
	const side = getSide(placement);
	const isVertical = sideAxis === "y";
	const commonX = reference.x + reference.width / 2 - floating.width / 2;
	const commonY = reference.y + reference.height / 2 - floating.height / 2;
	const commonAlign = reference[alignLength] / 2 - floating[alignLength] / 2;
	let coords;
	switch (side) {
		case "top":
			coords = {
				x: commonX,
				y: reference.y - floating.height
			};
			break;
		case "bottom":
			coords = {
				x: commonX,
				y: reference.y + reference.height
			};
			break;
		case "right":
			coords = {
				x: reference.x + reference.width,
				y: commonY
			};
			break;
		case "left":
			coords = {
				x: reference.x - floating.width,
				y: commonY
			};
			break;
		default: coords = {
			x: reference.x,
			y: reference.y
		};
	}
	const alignment = getAlignment(placement);
	if (alignment) coords[alignmentAxis] += commonAlign * (alignment === "end" ? 1 : -1) * (rtl && isVertical ? -1 : 1);
	return coords;
}
/**
* Resolves with an object of overflow side offsets that determine how much the
* element is overflowing a given clipping boundary on each side.
* - positive = overflowing the boundary by that number of pixels
* - negative = how many pixels left before it will overflow
* - 0 = lies flush with the boundary
* @see https://floating-ui.com/docs/detectOverflow
*/
async function detectOverflow(state, options) {
	var _await$platform$isEle;
	if (options === void 0) options = {};
	const { x, y, platform, rects, elements, strategy } = state;
	const { boundary = "clippingAncestors", rootBoundary = "viewport", elementContext = "floating", altBoundary = false, padding = 0 } = evaluate(options, state);
	const paddingObject = getPaddingObject(padding);
	const element = elements[altBoundary ? elementContext === "floating" ? "reference" : "floating" : elementContext];
	const clippingClientRect = rectToClientRect(await platform.getClippingRect({
		element: ((_await$platform$isEle = await (platform.isElement == null ? void 0 : platform.isElement(element))) != null ? _await$platform$isEle : true) ? element : element.contextElement || await (platform.getDocumentElement == null ? void 0 : platform.getDocumentElement(elements.floating)),
		boundary,
		rootBoundary,
		strategy
	}));
	const rect = elementContext === "floating" ? {
		x,
		y,
		width: rects.floating.width,
		height: rects.floating.height
	} : rects.reference;
	const offsetParent = await (platform.getOffsetParent == null ? void 0 : platform.getOffsetParent(elements.floating));
	const offsetScale = await (platform.isElement == null ? void 0 : platform.isElement(offsetParent)) && await (platform.getScale == null ? void 0 : platform.getScale(offsetParent)) || {
		x: 1,
		y: 1
	};
	const elementClientRect = rectToClientRect(platform.convertOffsetParentRelativeRectToViewportRelativeRect ? await platform.convertOffsetParentRelativeRectToViewportRelativeRect({
		elements,
		rect,
		offsetParent,
		strategy
	}) : rect);
	return {
		top: (clippingClientRect.top - elementClientRect.top + paddingObject.top) / offsetScale.y,
		bottom: (elementClientRect.bottom - clippingClientRect.bottom + paddingObject.bottom) / offsetScale.y,
		left: (clippingClientRect.left - elementClientRect.left + paddingObject.left) / offsetScale.x,
		right: (elementClientRect.right - clippingClientRect.right + paddingObject.right) / offsetScale.x
	};
}
var MAX_RESET_COUNT = 50;
/**
* Computes the `x` and `y` coordinates that will place the floating element
* next to a given reference element.
*
* This export does not have any `platform` interface logic. You will need to
* write one for the platform you are using Floating UI with.
*/
var computePosition$1 = async (reference, floating, config) => {
	const { placement = "bottom", strategy = "absolute", middleware = [], platform } = config;
	const platformWithDetectOverflow = platform.detectOverflow ? platform : {
		...platform,
		detectOverflow
	};
	const rtl = await (platform.isRTL == null ? void 0 : platform.isRTL(floating));
	let rects = await platform.getElementRects({
		reference,
		floating,
		strategy
	});
	let { x, y } = computeCoordsFromPlacement(rects, placement, rtl);
	let statefulPlacement = placement;
	let resetCount = 0;
	const middlewareData = {};
	for (let i = 0; i < middleware.length; i++) {
		const currentMiddleware = middleware[i];
		if (!currentMiddleware) continue;
		const { name, fn } = currentMiddleware;
		const { x: nextX, y: nextY, data, reset } = await fn({
			x,
			y,
			initialPlacement: placement,
			placement: statefulPlacement,
			strategy,
			middlewareData,
			rects,
			platform: platformWithDetectOverflow,
			elements: {
				reference,
				floating
			}
		});
		x = nextX != null ? nextX : x;
		y = nextY != null ? nextY : y;
		middlewareData[name] = {
			...middlewareData[name],
			...data
		};
		if (reset && resetCount < MAX_RESET_COUNT) {
			resetCount++;
			if (typeof reset === "object") {
				if (reset.placement) statefulPlacement = reset.placement;
				if (reset.rects) rects = reset.rects === true ? await platform.getElementRects({
					reference,
					floating,
					strategy
				}) : reset.rects;
				({x, y} = computeCoordsFromPlacement(rects, statefulPlacement, rtl));
			}
			i = -1;
		}
	}
	return {
		x,
		y,
		placement: statefulPlacement,
		strategy,
		middlewareData
	};
};
/**
* Provides data to position an inner element of the floating element so that it
* appears centered to the reference element.
* @see https://floating-ui.com/docs/arrow
*/
var arrow$1 = (options) => ({
	name: "arrow",
	options,
	async fn(state) {
		const { x, y, placement, rects, platform, elements, middlewareData } = state;
		const { element, padding = 0 } = evaluate(options, state) || {};
		if (element == null) return {};
		const paddingObject = getPaddingObject(padding);
		const coords = {
			x,
			y
		};
		const axis = getAlignmentAxis(placement);
		const length = getAxisLength(axis);
		const arrowDimensions = await platform.getDimensions(element);
		const isYAxis = axis === "y";
		const minProp = isYAxis ? "top" : "left";
		const maxProp = isYAxis ? "bottom" : "right";
		const clientProp = isYAxis ? "clientHeight" : "clientWidth";
		const endDiff = rects.reference[length] + rects.reference[axis] - coords[axis] - rects.floating[length];
		const startDiff = coords[axis] - rects.reference[axis];
		const arrowOffsetParent = await (platform.getOffsetParent == null ? void 0 : platform.getOffsetParent(element));
		let clientSize = arrowOffsetParent ? arrowOffsetParent[clientProp] : 0;
		if (!clientSize || !await (platform.isElement == null ? void 0 : platform.isElement(arrowOffsetParent))) clientSize = elements.floating[clientProp] || rects.floating[length];
		const centerToReference = endDiff / 2 - startDiff / 2;
		const largestPossiblePadding = clientSize / 2 - arrowDimensions[length] / 2 - 1;
		const minPadding = min(paddingObject[minProp], largestPossiblePadding);
		const maxPadding = min(paddingObject[maxProp], largestPossiblePadding);
		const max = clientSize - arrowDimensions[length] - maxPadding;
		const center = clientSize / 2 - arrowDimensions[length] / 2 + centerToReference;
		const offset = clamp(minPadding, center, max);
		const shouldAddOffset = !middlewareData.arrow && getAlignment(placement) != null && center !== offset && rects.reference[length] / 2 - (center < minPadding ? minPadding : maxPadding) - arrowDimensions[length] / 2 < 0;
		const alignmentOffset = shouldAddOffset ? center < minPadding ? center - minPadding : center - max : 0;
		return {
			[axis]: coords[axis] + alignmentOffset,
			data: {
				[axis]: offset,
				centerOffset: center - offset - alignmentOffset,
				...shouldAddOffset && { alignmentOffset }
			},
			reset: shouldAddOffset
		};
	}
});
/**
* Optimizes the visibility of the floating element by flipping the `placement`
* in order to keep it in view when the preferred placement(s) will overflow the
* clipping boundary. Alternative to `autoPlacement`.
* @see https://floating-ui.com/docs/flip
*/
var flip$1 = function(options) {
	if (options === void 0) options = {};
	return {
		name: "flip",
		options,
		async fn(state) {
			var _middlewareData$arrow, _middlewareData$flip;
			const { placement, middlewareData, rects, initialPlacement, platform, elements } = state;
			const { mainAxis: checkMainAxis = true, crossAxis: checkCrossAxis = true, fallbackPlacements: specifiedFallbackPlacements, fallbackStrategy = "bestFit", fallbackAxisSideDirection = "none", flipAlignment = true, ...detectOverflowOptions } = evaluate(options, state);
			if ((_middlewareData$arrow = middlewareData.arrow) != null && _middlewareData$arrow.alignmentOffset) return {};
			const side = getSide(placement);
			const initialSideAxis = getSideAxis(initialPlacement);
			const isBasePlacement = getSide(initialPlacement) === initialPlacement;
			const rtl = await (platform.isRTL == null ? void 0 : platform.isRTL(elements.floating));
			const fallbackPlacements = specifiedFallbackPlacements || (isBasePlacement || !flipAlignment ? [getOppositePlacement(initialPlacement)] : getExpandedPlacements(initialPlacement));
			const hasFallbackAxisSideDirection = fallbackAxisSideDirection !== "none";
			if (!specifiedFallbackPlacements && hasFallbackAxisSideDirection) fallbackPlacements.push(...getOppositeAxisPlacements(initialPlacement, flipAlignment, fallbackAxisSideDirection, rtl));
			const placements = [initialPlacement, ...fallbackPlacements];
			const overflow = await platform.detectOverflow(state, detectOverflowOptions);
			const overflows = [];
			let overflowsData = ((_middlewareData$flip = middlewareData.flip) == null ? void 0 : _middlewareData$flip.overflows) || [];
			if (checkMainAxis) overflows.push(overflow[side]);
			if (checkCrossAxis) {
				const sides = getAlignmentSides(placement, rects, rtl);
				overflows.push(overflow[sides[0]], overflow[sides[1]]);
			}
			overflowsData = [...overflowsData, {
				placement,
				overflows
			}];
			if (!overflows.every((side) => side <= 0)) {
				var _middlewareData$flip2, _overflowsData$filter;
				const nextIndex = (((_middlewareData$flip2 = middlewareData.flip) == null ? void 0 : _middlewareData$flip2.index) || 0) + 1;
				const nextPlacement = placements[nextIndex];
				if (nextPlacement) {
					if (!(checkCrossAxis === "alignment" ? initialSideAxis !== getSideAxis(nextPlacement) : false) || overflowsData.every((d) => getSideAxis(d.placement) === initialSideAxis ? d.overflows[0] > 0 : true)) return {
						data: {
							index: nextIndex,
							overflows: overflowsData
						},
						reset: { placement: nextPlacement }
					};
				}
				let resetPlacement = (_overflowsData$filter = overflowsData.filter((d) => d.overflows[0] <= 0).sort((a, b) => a.overflows[1] - b.overflows[1])[0]) == null ? void 0 : _overflowsData$filter.placement;
				if (!resetPlacement) switch (fallbackStrategy) {
					case "bestFit": {
						var _overflowsData$filter2;
						const placement = (_overflowsData$filter2 = overflowsData.filter((d) => {
							if (hasFallbackAxisSideDirection) {
								const currentSideAxis = getSideAxis(d.placement);
								return currentSideAxis === initialSideAxis || currentSideAxis === "y";
							}
							return true;
						}).map((d) => [d.placement, d.overflows.filter((overflow) => overflow > 0).reduce((acc, overflow) => acc + overflow, 0)]).sort((a, b) => a[1] - b[1])[0]) == null ? void 0 : _overflowsData$filter2[0];
						if (placement) resetPlacement = placement;
						break;
					}
					case "initialPlacement": resetPlacement = initialPlacement;
				}
				if (placement !== resetPlacement) return { reset: { placement: resetPlacement } };
			}
			return {};
		}
	};
};
function getSideOffsets(overflow, rect) {
	return {
		top: overflow.top - rect.height,
		right: overflow.right - rect.width,
		bottom: overflow.bottom - rect.height,
		left: overflow.left - rect.width
	};
}
function isAnySideFullyClipped(overflow) {
	return sides.some((side) => overflow[side] >= 0);
}
/**
* Provides data to hide the floating element in applicable situations, such as
* when it is not in the same clipping context as the reference element.
* @see https://floating-ui.com/docs/hide
*/
var hide$1 = function(options) {
	if (options === void 0) options = {};
	return {
		name: "hide",
		options,
		async fn(state) {
			const { rects, platform } = state;
			const { strategy = "referenceHidden", ...detectOverflowOptions } = evaluate(options, state);
			switch (strategy) {
				case "referenceHidden": {
					const offsets = getSideOffsets(await platform.detectOverflow(state, {
						...detectOverflowOptions,
						elementContext: "reference"
					}), rects.reference);
					return { data: {
						referenceHiddenOffsets: offsets,
						referenceHidden: isAnySideFullyClipped(offsets)
					} };
				}
				case "escaped": {
					const offsets = getSideOffsets(await platform.detectOverflow(state, {
						...detectOverflowOptions,
						altBoundary: true
					}), rects.floating);
					return { data: {
						escapedOffsets: offsets,
						escaped: isAnySideFullyClipped(offsets)
					} };
				}
				default: return {};
			}
		}
	};
};
var originSides = /*#__PURE__*/ new Set(["left", "top"]);
async function convertValueToCoords(state, options) {
	const { placement, platform, elements } = state;
	const rtl = await (platform.isRTL == null ? void 0 : platform.isRTL(elements.floating));
	const side = getSide(placement);
	const alignment = getAlignment(placement);
	const isVertical = getSideAxis(placement) === "y";
	const mainAxisMulti = originSides.has(side) ? -1 : 1;
	const crossAxisMulti = rtl && isVertical ? -1 : 1;
	const rawValue = evaluate(options, state);
	let { mainAxis, crossAxis, alignmentAxis } = typeof rawValue === "number" ? {
		mainAxis: rawValue,
		crossAxis: 0,
		alignmentAxis: null
	} : {
		mainAxis: rawValue.mainAxis || 0,
		crossAxis: rawValue.crossAxis || 0,
		alignmentAxis: rawValue.alignmentAxis
	};
	if (alignment && typeof alignmentAxis === "number") crossAxis = alignment === "end" ? alignmentAxis * -1 : alignmentAxis;
	return isVertical ? {
		x: crossAxis * crossAxisMulti,
		y: mainAxis * mainAxisMulti
	} : {
		x: mainAxis * mainAxisMulti,
		y: crossAxis * crossAxisMulti
	};
}
/**
* Modifies the placement by translating the floating element along the
* specified axes.
* A number (shorthand for `mainAxis` or distance), or an axes configuration
* object may be passed.
* @see https://floating-ui.com/docs/offset
*/
var offset$1 = function(options) {
	if (options === void 0) options = 0;
	return {
		name: "offset",
		options,
		async fn(state) {
			var _middlewareData$offse, _middlewareData$arrow;
			const { x, y, placement, middlewareData } = state;
			const diffCoords = await convertValueToCoords(state, options);
			if (placement === ((_middlewareData$offse = middlewareData.offset) == null ? void 0 : _middlewareData$offse.placement) && (_middlewareData$arrow = middlewareData.arrow) != null && _middlewareData$arrow.alignmentOffset) return {};
			return {
				x: x + diffCoords.x,
				y: y + diffCoords.y,
				data: {
					...diffCoords,
					placement
				}
			};
		}
	};
};
/**
* Optimizes the visibility of the floating element by shifting it in order to
* keep it in view when it will overflow the clipping boundary.
* @see https://floating-ui.com/docs/shift
*/
var shift$1 = function(options) {
	if (options === void 0) options = {};
	return {
		name: "shift",
		options,
		async fn(state) {
			const { x, y, placement, platform } = state;
			const { mainAxis: checkMainAxis = true, crossAxis: checkCrossAxis = false, limiter = { fn: (_ref) => {
				let { x, y } = _ref;
				return {
					x,
					y
				};
			} }, ...detectOverflowOptions } = evaluate(options, state);
			const coords = {
				x,
				y
			};
			const overflow = await platform.detectOverflow(state, detectOverflowOptions);
			const crossAxis = getSideAxis(placement);
			const mainAxis = getOppositeAxis(crossAxis);
			let mainAxisCoord = coords[mainAxis];
			let crossAxisCoord = coords[crossAxis];
			const clampCoord = (axis, coord) => clamp(coord + overflow[axis === "y" ? "top" : "left"], coord, coord - overflow[axis === "y" ? "bottom" : "right"]);
			if (checkMainAxis) mainAxisCoord = clampCoord(mainAxis, mainAxisCoord);
			if (checkCrossAxis) crossAxisCoord = clampCoord(crossAxis, crossAxisCoord);
			const limitedCoords = limiter.fn({
				...state,
				[mainAxis]: mainAxisCoord,
				[crossAxis]: crossAxisCoord
			});
			return {
				...limitedCoords,
				data: {
					x: limitedCoords.x - x,
					y: limitedCoords.y - y,
					enabled: {
						[mainAxis]: checkMainAxis,
						[crossAxis]: checkCrossAxis
					}
				}
			};
		}
	};
};
/**
* Built-in `limiter` that will stop `shift()` at a certain point.
*/
var limitShift$1 = function(options) {
	if (options === void 0) options = {};
	return {
		options,
		fn(state) {
			var _rawOffset$mainAxis, _rawOffset$crossAxis;
			const { x, y, placement, rects, middlewareData } = state;
			const { offset = 0, mainAxis: checkMainAxis = true, crossAxis: checkCrossAxis = true } = evaluate(options, state);
			const coords = {
				x,
				y
			};
			const crossAxis = getSideAxis(placement);
			const mainAxis = getOppositeAxis(crossAxis);
			let mainAxisCoord = coords[mainAxis];
			let crossAxisCoord = coords[crossAxis];
			const rawOffset = evaluate(offset, state);
			const computedOffset = typeof rawOffset === "number" ? {
				mainAxis: rawOffset,
				crossAxis: 0
			} : {
				mainAxis: (_rawOffset$mainAxis = rawOffset.mainAxis) != null ? _rawOffset$mainAxis : 0,
				crossAxis: (_rawOffset$crossAxis = rawOffset.crossAxis) != null ? _rawOffset$crossAxis : 0
			};
			if (checkMainAxis) {
				const len = mainAxis === "y" ? "height" : "width";
				const limitMin = rects.reference[mainAxis] - rects.floating[len] + computedOffset.mainAxis;
				const limitMax = rects.reference[mainAxis] + rects.reference[len] - computedOffset.mainAxis;
				if (mainAxisCoord < limitMin) mainAxisCoord = limitMin;
				else if (mainAxisCoord > limitMax) mainAxisCoord = limitMax;
			}
			if (checkCrossAxis) {
				var _middlewareData$offse, _middlewareData$offse2;
				const len = mainAxis === "y" ? "width" : "height";
				const isOriginSide = originSides.has(getSide(placement));
				const limitMin = rects.reference[crossAxis] - rects.floating[len] + (isOriginSide ? ((_middlewareData$offse = middlewareData.offset) == null ? void 0 : _middlewareData$offse[crossAxis]) || 0 : 0) + (isOriginSide ? 0 : computedOffset.crossAxis);
				const limitMax = rects.reference[crossAxis] + rects.reference[len] + (isOriginSide ? 0 : ((_middlewareData$offse2 = middlewareData.offset) == null ? void 0 : _middlewareData$offse2[crossAxis]) || 0) - (isOriginSide ? computedOffset.crossAxis : 0);
				if (crossAxisCoord < limitMin) crossAxisCoord = limitMin;
				else if (crossAxisCoord > limitMax) crossAxisCoord = limitMax;
			}
			return {
				[mainAxis]: mainAxisCoord,
				[crossAxis]: crossAxisCoord
			};
		}
	};
};
/**
* Provides data that allows you to change the size of the floating element —
* for instance, prevent it from overflowing the clipping boundary or match the
* width of the reference element.
* @see https://floating-ui.com/docs/size
*/
var size$1 = function(options) {
	if (options === void 0) options = {};
	return {
		name: "size",
		options,
		async fn(state) {
			const { placement, rects, platform, elements } = state;
			const { apply = () => {}, ...detectOverflowOptions } = evaluate(options, state);
			const overflow = await platform.detectOverflow(state, detectOverflowOptions);
			const side = getSide(placement);
			const alignment = getAlignment(placement);
			const isYAxis = getSideAxis(placement) === "y";
			const { width, height } = rects.floating;
			let heightSide;
			let widthSide;
			if (side === "top" || side === "bottom") {
				heightSide = side;
				widthSide = alignment === (await (platform.isRTL == null ? void 0 : platform.isRTL(elements.floating)) ? "start" : "end") ? "left" : "right";
			} else {
				widthSide = side;
				heightSide = alignment === "end" ? "top" : "bottom";
			}
			const maximumClippingHeight = height - overflow.top - overflow.bottom;
			const maximumClippingWidth = width - overflow.left - overflow.right;
			const overflowAvailableHeight = min(height - overflow[heightSide], maximumClippingHeight);
			const overflowAvailableWidth = min(width - overflow[widthSide], maximumClippingWidth);
			const shiftData = state.middlewareData.shift;
			const noShift = !shiftData;
			let availableHeight = overflowAvailableHeight;
			let availableWidth = overflowAvailableWidth;
			if (shiftData != null && shiftData.enabled.x) availableWidth = maximumClippingWidth;
			if (shiftData != null && shiftData.enabled.y) availableHeight = maximumClippingHeight;
			if (noShift && !alignment) {
				if (isYAxis) availableWidth = width - 2 * max(overflow.left, overflow.right);
				else availableHeight = height - 2 * max(overflow.top, overflow.bottom);
			}
			await apply({
				...state,
				availableWidth,
				availableHeight
			});
			const nextDimensions = await platform.getDimensions(elements.floating);
			if (width !== nextDimensions.width || height !== nextDimensions.height) return { reset: { rects: true } };
			return {};
		}
	};
};
// node_modules/.pnpm/@floating-ui+utils@0.2.12/node_modules/@floating-ui/utils/dist/floating-ui.utils.dom.mjs
function hasWindow() {
	return typeof window !== "undefined";
}
function getNodeName(node) {
	if (isNode(node)) return (node.nodeName || "").toLowerCase();
	return "#document";
}
function getWindow(node) {
	var _node$ownerDocument;
	return (node == null || (_node$ownerDocument = node.ownerDocument) == null ? void 0 : _node$ownerDocument.defaultView) || window;
}
function getDocumentElement(node) {
	var _ref;
	return (_ref = (isNode(node) ? node.ownerDocument : node.document) || window.document) == null ? void 0 : _ref.documentElement;
}
function isNode(value) {
	if (!hasWindow()) return false;
	return value instanceof Node || value instanceof getWindow(value).Node;
}
function isElement(value) {
	if (!hasWindow()) return false;
	return value instanceof Element || value instanceof getWindow(value).Element;
}
function isHTMLElement(value) {
	if (!hasWindow()) return false;
	return value instanceof HTMLElement || value instanceof getWindow(value).HTMLElement;
}
function isShadowRoot(value) {
	if (!hasWindow() || typeof ShadowRoot === "undefined") return false;
	return value instanceof ShadowRoot || value instanceof getWindow(value).ShadowRoot;
}
function isOverflowElement(element) {
	const { overflow, overflowX, overflowY, display } = getComputedStyle$1(element);
	return /auto|scroll|overlay|hidden|clip/.test(overflow + overflowY + overflowX) && display !== "inline" && display !== "contents";
}
function isTableElement(element) {
	return /^(table|td|th)$/.test(getNodeName(element));
}
function isTopLayer(element) {
	try {
		if (element.matches(":popover-open")) return true;
	} catch (_e) {}
	try {
		return element.matches(":modal");
	} catch (_e) {
		return false;
	}
}
var willChangeRe = /transform|translate|scale|rotate|perspective|filter/;
var containRe = /paint|layout|strict|content/;
var isNotNone = (value) => !!value && value !== "none";
var isWebKitValue;
function isContainingBlock(elementOrCss) {
	const css = isElement(elementOrCss) ? getComputedStyle$1(elementOrCss) : elementOrCss;
	return isNotNone(css.transform) || isNotNone(css.translate) || isNotNone(css.scale) || isNotNone(css.rotate) || isNotNone(css.perspective) || !isWebKit() && (isNotNone(css.backdropFilter) || isNotNone(css.filter)) || willChangeRe.test(css.willChange || "") || containRe.test(css.contain || "");
}
function getContainingBlock(element) {
	let currentNode = getParentNode(element);
	while (isHTMLElement(currentNode) && !isLastTraversableNode(currentNode)) {
		if (isContainingBlock(currentNode)) return currentNode;
		else if (isTopLayer(currentNode)) return null;
		currentNode = getParentNode(currentNode);
	}
	return null;
}
function isWebKit() {
	if (isWebKitValue == null) isWebKitValue = typeof CSS !== "undefined" && CSS.supports && CSS.supports("-webkit-backdrop-filter", "none");
	return isWebKitValue;
}
function isLastTraversableNode(node) {
	return /^(html|body|#document)$/.test(getNodeName(node));
}
function getComputedStyle$1(element) {
	return getWindow(element).getComputedStyle(element);
}
function getNodeScroll(element) {
	if (isElement(element)) return {
		scrollLeft: element.scrollLeft,
		scrollTop: element.scrollTop
	};
	return {
		scrollLeft: element.scrollX,
		scrollTop: element.scrollY
	};
}
function getParentNode(node) {
	if (getNodeName(node) === "html") return node;
	const result = node.assignedSlot || node.parentNode || isShadowRoot(node) && node.host || getDocumentElement(node);
	return isShadowRoot(result) ? result.host : result;
}
function getNearestOverflowAncestor(node) {
	const parentNode = getParentNode(node);
	if (isLastTraversableNode(parentNode)) return (node.ownerDocument || node).body;
	if (isHTMLElement(parentNode) && isOverflowElement(parentNode)) return parentNode;
	return getNearestOverflowAncestor(parentNode);
}
function getOverflowAncestors(node, list, traverseIframes) {
	var _node$ownerDocument2;
	if (list === void 0) list = [];
	if (traverseIframes === void 0) traverseIframes = true;
	const scrollableAncestor = getNearestOverflowAncestor(node);
	const isBody = scrollableAncestor === ((_node$ownerDocument2 = node.ownerDocument) == null ? void 0 : _node$ownerDocument2.body);
	const win = getWindow(scrollableAncestor);
	if (isBody) {
		const frameElement = getFrameElement(win);
		return list.concat(win, win.visualViewport || [], isOverflowElement(scrollableAncestor) ? scrollableAncestor : [], frameElement && traverseIframes ? getOverflowAncestors(frameElement) : []);
	} else return list.concat(scrollableAncestor, getOverflowAncestors(scrollableAncestor, [], traverseIframes));
}
function getFrameElement(win) {
	return win.parent && Object.getPrototypeOf(win.parent) ? win.frameElement : null;
}
// node_modules/.pnpm/@floating-ui+dom@1.8.0/node_modules/@floating-ui/dom/dist/floating-ui.dom.mjs
function getCssDimensions(element) {
	const css = getComputedStyle$1(element);
	let width = parseFloat(css.width) || 0;
	let height = parseFloat(css.height) || 0;
	const hasOffset = isHTMLElement(element);
	const offsetWidth = hasOffset ? element.offsetWidth : width;
	const offsetHeight = hasOffset ? element.offsetHeight : height;
	const shouldFallback = round(width) !== offsetWidth || round(height) !== offsetHeight;
	if (shouldFallback) {
		width = offsetWidth;
		height = offsetHeight;
	}
	return {
		width,
		height,
		$: shouldFallback
	};
}
function unwrapElement(element) {
	return !isElement(element) ? element.contextElement : element;
}
function getScale(element) {
	const domElement = unwrapElement(element);
	if (!isHTMLElement(domElement)) return createCoords(1);
	const rect = domElement.getBoundingClientRect();
	const { width, height, $ } = getCssDimensions(domElement);
	let x = ($ ? round(rect.width) : rect.width) / width;
	let y = ($ ? round(rect.height) : rect.height) / height;
	if (!x || !Number.isFinite(x)) x = 1;
	if (!y || !Number.isFinite(y)) y = 1;
	return {
		x,
		y
	};
}
var noOffsets = /*#__PURE__*/ createCoords(0);
function getVisualOffsets(element) {
	const win = getWindow(element);
	if (!isWebKit() || !win.visualViewport) return noOffsets;
	return {
		x: win.visualViewport.offsetLeft,
		y: win.visualViewport.offsetTop
	};
}
function shouldAddVisualOffsets(element, isFixed, floatingOffsetParent) {
	if (isFixed === void 0) isFixed = false;
	return !!floatingOffsetParent && isFixed && floatingOffsetParent === getWindow(element);
}
function getBoundingClientRect(element, includeScale, isFixedStrategy, offsetParent) {
	if (includeScale === void 0) includeScale = false;
	if (isFixedStrategy === void 0) isFixedStrategy = false;
	const clientRect = element.getBoundingClientRect();
	const domElement = unwrapElement(element);
	let scale = createCoords(1);
	if (includeScale) {
		if (offsetParent) {
			if (isElement(offsetParent)) scale = getScale(offsetParent);
		} else scale = getScale(element);
	}
	const visualOffsets = shouldAddVisualOffsets(domElement, isFixedStrategy, offsetParent) ? getVisualOffsets(domElement) : createCoords(0);
	let x = (clientRect.left + visualOffsets.x) / scale.x;
	let y = (clientRect.top + visualOffsets.y) / scale.y;
	let width = clientRect.width / scale.x;
	let height = clientRect.height / scale.y;
	if (domElement && offsetParent) {
		const win = getWindow(domElement);
		const offsetWin = isElement(offsetParent) ? getWindow(offsetParent) : offsetParent;
		let currentWin = win;
		let currentIFrame = getFrameElement(currentWin);
		while (currentIFrame && offsetWin !== currentWin) {
			const iframeScale = getScale(currentIFrame);
			const iframeRect = currentIFrame.getBoundingClientRect();
			const css = getComputedStyle$1(currentIFrame);
			const left = iframeRect.left + (currentIFrame.clientLeft + parseFloat(css.paddingLeft)) * iframeScale.x;
			const top = iframeRect.top + (currentIFrame.clientTop + parseFloat(css.paddingTop)) * iframeScale.y;
			x *= iframeScale.x;
			y *= iframeScale.y;
			width *= iframeScale.x;
			height *= iframeScale.y;
			x += left;
			y += top;
			currentWin = getWindow(currentIFrame);
			currentIFrame = getFrameElement(currentWin);
		}
	}
	return rectToClientRect({
		width,
		height,
		x,
		y
	});
}
function getWindowScrollBarX(element, rect) {
	const leftScroll = getNodeScroll(element).scrollLeft;
	if (!rect) return getBoundingClientRect(getDocumentElement(element)).left + leftScroll;
	return rect.left + leftScroll;
}
function getHTMLOffset(documentElement, scroll) {
	const htmlRect = documentElement.getBoundingClientRect();
	return {
		x: htmlRect.left + scroll.scrollLeft - getWindowScrollBarX(documentElement, htmlRect),
		y: htmlRect.top + scroll.scrollTop
	};
}
function convertOffsetParentRelativeRectToViewportRelativeRect(_ref) {
	let { elements, rect, offsetParent, strategy } = _ref;
	const isFixed = strategy === "fixed";
	const documentElement = getDocumentElement(offsetParent);
	const topLayer = elements ? isTopLayer(elements.floating) : false;
	if (offsetParent === documentElement || topLayer && isFixed) return rect;
	let scroll = {
		scrollLeft: 0,
		scrollTop: 0
	};
	let scale = createCoords(1);
	const offsets = createCoords(0);
	const isOffsetParentAnElement = isHTMLElement(offsetParent);
	if (isOffsetParentAnElement || !isFixed) {
		if (getNodeName(offsetParent) !== "body" || isOverflowElement(documentElement)) scroll = getNodeScroll(offsetParent);
		if (isOffsetParentAnElement) {
			const offsetRect = getBoundingClientRect(offsetParent);
			scale = getScale(offsetParent);
			offsets.x = offsetRect.x + offsetParent.clientLeft;
			offsets.y = offsetRect.y + offsetParent.clientTop;
		}
	}
	const htmlOffset = documentElement && !isOffsetParentAnElement && !isFixed ? getHTMLOffset(documentElement, scroll) : createCoords(0);
	return {
		width: rect.width * scale.x,
		height: rect.height * scale.y,
		x: rect.x * scale.x - scroll.scrollLeft * scale.x + offsets.x + htmlOffset.x,
		y: rect.y * scale.y - scroll.scrollTop * scale.y + offsets.y + htmlOffset.y
	};
}
function getClientRects(element) {
	return element.getClientRects ? Array.from(element.getClientRects()) : [];
}
function getDocumentRect(html) {
	const scroll = getNodeScroll(html);
	const body = html.ownerDocument.body;
	const width = max(html.scrollWidth, html.clientWidth, body.scrollWidth, body.clientWidth);
	const height = max(html.scrollHeight, html.clientHeight, body.scrollHeight, body.clientHeight);
	let x = -scroll.scrollLeft + getWindowScrollBarX(html);
	const y = -scroll.scrollTop;
	if (getComputedStyle$1(body).direction === "rtl") x += max(html.clientWidth, body.clientWidth) - width;
	return {
		width,
		height,
		x,
		y
	};
}
var SCROLLBAR_MAX = 25;
function getViewportRect(element, strategy, rootBoundary) {
	if (rootBoundary === void 0) rootBoundary = "viewport";
	const isLayoutViewport = rootBoundary === "layoutViewport";
	const win = getWindow(element);
	const html = getDocumentElement(element);
	const visualViewport = win.visualViewport;
	let width = html.clientWidth;
	let height = html.clientHeight;
	let x = 0;
	let y = 0;
	if (visualViewport) {
		const layoutRelativeClientCoords = !isWebKit() || strategy === "fixed";
		if (isLayoutViewport) {
			if (!layoutRelativeClientCoords) {
				x = -visualViewport.offsetLeft;
				y = -visualViewport.offsetTop;
			}
		} else {
			width = visualViewport.width;
			height = visualViewport.height;
			if (layoutRelativeClientCoords) {
				x = visualViewport.offsetLeft;
				y = visualViewport.offsetTop;
			}
		}
	}
	if (getWindowScrollBarX(html) <= 0) {
		const doc = html.ownerDocument;
		const body = doc.body;
		const bodyStyles = getComputedStyle(body);
		const bodyMarginInline = doc.compatMode === "CSS1Compat" ? parseFloat(bodyStyles.marginLeft) + parseFloat(bodyStyles.marginRight) || 0 : 0;
		const reservedWidth = Math.abs(html.clientWidth - body.clientWidth - bodyMarginInline);
		const gutter = getComputedStyle(html).scrollbarGutter === "stable both-edges" ? reservedWidth / 2 : reservedWidth;
		if (gutter <= SCROLLBAR_MAX) width -= gutter;
	}
	return {
		width,
		height,
		x,
		y
	};
}
function getInnerBoundingClientRect(element, strategy) {
	const clientRect = getBoundingClientRect(element, true, strategy === "fixed");
	const top = clientRect.top + element.clientTop;
	const left = clientRect.left + element.clientLeft;
	const scale = getScale(element);
	return {
		width: element.clientWidth * scale.x,
		height: element.clientHeight * scale.y,
		x: left * scale.x,
		y: top * scale.y
	};
}
function getClientRectFromClippingAncestor(element, clippingAncestor, strategy) {
	let rect;
	if (clippingAncestor === "viewport" || clippingAncestor === "layoutViewport") rect = getViewportRect(element, strategy, clippingAncestor);
	else if (clippingAncestor === "document") rect = getDocumentRect(getDocumentElement(element));
	else if (isElement(clippingAncestor)) rect = getInnerBoundingClientRect(clippingAncestor, strategy);
	else {
		const visualOffsets = getVisualOffsets(element);
		rect = {
			x: clippingAncestor.x - visualOffsets.x,
			y: clippingAncestor.y - visualOffsets.y,
			width: clippingAncestor.width,
			height: clippingAncestor.height
		};
	}
	return rectToClientRect(rect);
}
function getClippingElementAncestors(element, cache) {
	const cachedResult = cache.get(element);
	if (cachedResult) return cachedResult;
	let result = getOverflowAncestors(element, [], false).filter((el) => isElement(el) && getNodeName(el) !== "body");
	let lastKeptComputedStyle = null;
	const elementIsFixed = getComputedStyle$1(element).position === "fixed";
	let currentNode = elementIsFixed ? getParentNode(element) : element;
	while (isElement(currentNode) && !isLastTraversableNode(currentNode)) {
		const computedStyle = getComputedStyle$1(currentNode);
		const currentNodeIsContaining = isContainingBlock(currentNode);
		const lastPosition = lastKeptComputedStyle ? lastKeptComputedStyle.position : elementIsFixed ? "fixed" : "";
		if (!currentNodeIsContaining && (lastPosition === "fixed" || lastPosition === "absolute" && computedStyle.position === "static")) result = result.filter((ancestor) => ancestor !== currentNode);
		else lastKeptComputedStyle = computedStyle;
		currentNode = getParentNode(currentNode);
	}
	cache.set(element, result);
	return result;
}
function getClippingRect(_ref) {
	let { element, boundary, rootBoundary, strategy } = _ref;
	const clippingAncestors = [...boundary === "clippingAncestors" ? isTopLayer(element) ? [] : getClippingElementAncestors(element, this._c) : [].concat(boundary), rootBoundary];
	const firstRect = getClientRectFromClippingAncestor(element, clippingAncestors[0], strategy);
	let top = firstRect.top;
	let right = firstRect.right;
	let bottom = firstRect.bottom;
	let left = firstRect.left;
	for (let i = 1; i < clippingAncestors.length; i++) {
		const rect = getClientRectFromClippingAncestor(element, clippingAncestors[i], strategy);
		top = max(rect.top, top);
		right = min(rect.right, right);
		bottom = min(rect.bottom, bottom);
		left = max(rect.left, left);
	}
	return {
		width: right - left,
		height: bottom - top,
		x: left,
		y: top
	};
}
function getDimensions(element) {
	const { width, height } = getCssDimensions(element);
	return {
		width,
		height
	};
}
function getRectRelativeToOffsetParent(element, offsetParent, strategy) {
	const isOffsetParentAnElement = isHTMLElement(offsetParent);
	const documentElement = getDocumentElement(offsetParent);
	const isFixed = strategy === "fixed";
	const rect = getBoundingClientRect(element, true, isFixed, offsetParent);
	let scroll = {
		scrollLeft: 0,
		scrollTop: 0
	};
	const offsets = createCoords(0);
	if (isOffsetParentAnElement || !isFixed) {
		if (getNodeName(offsetParent) !== "body" || isOverflowElement(documentElement)) scroll = getNodeScroll(offsetParent);
		if (isOffsetParentAnElement) {
			const offsetRect = getBoundingClientRect(offsetParent, true, isFixed, offsetParent);
			offsets.x = offsetRect.x + offsetParent.clientLeft;
			offsets.y = offsetRect.y + offsetParent.clientTop;
		}
	}
	if (!isOffsetParentAnElement && documentElement) offsets.x = getWindowScrollBarX(documentElement);
	const htmlOffset = documentElement && !isOffsetParentAnElement && !isFixed ? getHTMLOffset(documentElement, scroll) : createCoords(0);
	return {
		x: rect.left + scroll.scrollLeft - offsets.x - htmlOffset.x,
		y: rect.top + scroll.scrollTop - offsets.y - htmlOffset.y,
		width: rect.width,
		height: rect.height
	};
}
function isStaticPositioned(element) {
	return getComputedStyle$1(element).position === "static";
}
function getTrueOffsetParent(element, polyfill) {
	if (!isHTMLElement(element) || getComputedStyle$1(element).position === "fixed") return null;
	if (polyfill) return polyfill(element);
	let rawOffsetParent = element.offsetParent;
	if (getDocumentElement(element) === rawOffsetParent) rawOffsetParent = rawOffsetParent.ownerDocument.body;
	return rawOffsetParent;
}
function getOffsetParent(element, polyfill) {
	const win = getWindow(element);
	if (isTopLayer(element)) return win;
	if (!isHTMLElement(element)) {
		let svgOffsetParent = getParentNode(element);
		while (svgOffsetParent && !isLastTraversableNode(svgOffsetParent)) {
			if (isElement(svgOffsetParent) && !isStaticPositioned(svgOffsetParent)) return svgOffsetParent;
			svgOffsetParent = getParentNode(svgOffsetParent);
		}
		return win;
	}
	let offsetParent = getTrueOffsetParent(element, polyfill);
	while (offsetParent && isTableElement(offsetParent) && isStaticPositioned(offsetParent)) offsetParent = getTrueOffsetParent(offsetParent, polyfill);
	if (offsetParent && isLastTraversableNode(offsetParent) && isStaticPositioned(offsetParent) && !isContainingBlock(offsetParent)) return win;
	return offsetParent || getContainingBlock(element) || win;
}
var getElementRects = async function(data) {
	const getOffsetParentFn = this.getOffsetParent || getOffsetParent;
	const getDimensionsFn = this.getDimensions;
	const floatingDimensions = await getDimensionsFn(data.floating);
	return {
		reference: getRectRelativeToOffsetParent(data.reference, await getOffsetParentFn(data.floating), data.strategy),
		floating: {
			x: 0,
			y: 0,
			width: floatingDimensions.width,
			height: floatingDimensions.height
		}
	};
};
function isRTL(element) {
	return getComputedStyle$1(element).direction === "rtl";
}
var platform = {
	convertOffsetParentRelativeRectToViewportRelativeRect,
	getDocumentElement,
	getClippingRect,
	getOffsetParent,
	getElementRects,
	getClientRects,
	getDimensions,
	getScale,
	isElement,
	isRTL
};
function rectsAreEqual(a, b) {
	return a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height;
}
function observeMove(element, onMove, ancestorResize) {
	let io = null;
	let timeoutId;
	const root = getDocumentElement(element);
	function cleanup() {
		var _io;
		clearTimeout(timeoutId);
		(_io = io) == null || _io.disconnect();
		io = null;
	}
	function refresh(skip, threshold) {
		if (skip === void 0) skip = false;
		if (threshold === void 0) threshold = 1;
		cleanup();
		const elementRectForRootMargin = element.getBoundingClientRect();
		const { left, top, width, height } = elementRectForRootMargin;
		if (!skip) onMove();
		if (!width || !height) return;
		const insetTop = floor(top);
		const insetRight = floor(root.clientWidth - (left + width));
		const insetBottom = floor(root.clientHeight - (top + height));
		const insetLeft = floor(left);
		const options = {
			rootMargin: -insetTop + "px " + -insetRight + "px " + -insetBottom + "px " + -insetLeft + "px",
			threshold: max(0, min(1, threshold)) || 1
		};
		let isFirstUpdate = true;
		function handleObserve(entries) {
			const ratio = entries[0].intersectionRatio;
			if (!rectsAreEqual(elementRectForRootMargin, element.getBoundingClientRect())) return refresh();
			if (ratio !== threshold) {
				if (!isFirstUpdate) return refresh();
				if (!ratio) timeoutId = setTimeout(() => {
					refresh(false, 1e-7);
				}, 1e3);
				else refresh(false, ratio);
			}
			isFirstUpdate = false;
		}
		try {
			io = new IntersectionObserver(handleObserve, {
				...options,
				root: root.ownerDocument
			});
		} catch (_e) {
			io = new IntersectionObserver(handleObserve, options);
		}
		io.observe(element);
	}
	const win = getWindow(element);
	const handleResize = () => refresh(ancestorResize);
	win.addEventListener("resize", handleResize);
	refresh(true);
	return () => {
		win.removeEventListener("resize", handleResize);
		cleanup();
	};
}
/**
* Automatically updates the position of the floating element when necessary.
* Should only be called when the floating element is mounted on the DOM or
* visible on the screen.
* @returns cleanup function that should be invoked when the floating element is
* removed from the DOM or hidden from the screen.
* @see https://floating-ui.com/docs/autoUpdate
*/
function autoUpdate(reference, floating, update, options) {
	if (options === void 0) options = {};
	const { ancestorScroll = true, ancestorResize = true, elementResize = typeof ResizeObserver === "function", layoutShift = typeof IntersectionObserver === "function", animationFrame = false } = options;
	const referenceEl = unwrapElement(reference);
	const ancestors = ancestorScroll || ancestorResize ? [...referenceEl ? getOverflowAncestors(referenceEl) : [], ...floating ? getOverflowAncestors(floating) : []] : [];
	ancestors.forEach((ancestor) => {
		ancestorScroll && ancestor.addEventListener("scroll", update);
		ancestorResize && ancestor.addEventListener("resize", update);
	});
	const cleanupIo = referenceEl && layoutShift ? observeMove(referenceEl, update, ancestorResize) : null;
	let reobserveFrame = -1;
	let resizeObserver = null;
	if (elementResize) {
		resizeObserver = new ResizeObserver((_ref) => {
			let [firstEntry] = _ref;
			if (firstEntry && firstEntry.target === referenceEl && resizeObserver && floating) {
				resizeObserver.unobserve(floating);
				cancelAnimationFrame(reobserveFrame);
				reobserveFrame = requestAnimationFrame(() => {
					var _resizeObserver;
					(_resizeObserver = resizeObserver) == null || _resizeObserver.observe(floating);
				});
			}
			update();
		});
		if (referenceEl && !animationFrame) resizeObserver.observe(referenceEl);
		if (floating) resizeObserver.observe(floating);
	}
	let frameId;
	let prevRefRect = animationFrame ? getBoundingClientRect(reference) : null;
	if (animationFrame) frameLoop();
	function frameLoop() {
		const nextRefRect = getBoundingClientRect(reference);
		if (prevRefRect && !rectsAreEqual(prevRefRect, nextRefRect)) update();
		prevRefRect = nextRefRect;
		frameId = requestAnimationFrame(frameLoop);
	}
	update();
	return () => {
		var _resizeObserver2;
		ancestors.forEach((ancestor) => {
			ancestorScroll && ancestor.removeEventListener("scroll", update);
			ancestorResize && ancestor.removeEventListener("resize", update);
		});
		cleanupIo?.();
		(_resizeObserver2 = resizeObserver) == null || _resizeObserver2.disconnect();
		resizeObserver = null;
		if (animationFrame) cancelAnimationFrame(frameId);
	};
}
/**
* Modifies the placement by translating the floating element along the
* specified axes.
* A number (shorthand for `mainAxis` or distance), or an axes configuration
* object may be passed.
* @see https://floating-ui.com/docs/offset
*/
var offset = offset$1;
/**
* Optimizes the visibility of the floating element by shifting it in order to
* keep it in view when it will overflow the clipping boundary.
* @see https://floating-ui.com/docs/shift
*/
var shift = shift$1;
/**
* Optimizes the visibility of the floating element by flipping the `placement`
* in order to keep it in view when the preferred placement(s) will overflow the
* clipping boundary. Alternative to `autoPlacement`.
* @see https://floating-ui.com/docs/flip
*/
var flip = flip$1;
/**
* Provides data that allows you to change the size of the floating element —
* for instance, prevent it from overflowing the clipping boundary or match the
* width of the reference element.
* @see https://floating-ui.com/docs/size
*/
var size = size$1;
/**
* Provides data to hide the floating element in applicable situations, such as
* when it is not in the same clipping context as the reference element.
* @see https://floating-ui.com/docs/hide
*/
var hide = hide$1;
/**
* Provides data to position an inner element of the floating element so that it
* appears centered to the reference element.
* @see https://floating-ui.com/docs/arrow
*/
var arrow = arrow$1;
/**
* Built-in `limiter` that will stop `shift()` at a certain point.
*/
var limitShift = limitShift$1;
/**
* Computes the `x` and `y` coordinates that will place the floating element
* next to a given reference element.
*/
var computePosition = (reference, floating, options) => {
	const cache = /* @__PURE__ */ new Map();
	const mergedOptions = options != null ? options : {};
	const platformWithCache = {
		...platform,
		...mergedOptions.platform,
		_c: cache
	};
	return computePosition$1(reference, floating, {
		...mergedOptions,
		platform: platformWithCache
	});
};
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/internal/floating-svelte/use-floating.svelte.js
function useFloating(options) {
	options.whileElementsMounted;
	derived(() => get(options.open) ?? true);
	derived(() => get(options.middleware));
	const transformOption = derived(() => get(options.transform) ?? true);
	const placementOption = derived(() => get(options.placement) ?? "bottom");
	const strategyOption = derived(() => get(options.strategy) ?? "absolute");
	derived(() => get(options.sideOffset) ?? 0);
	derived(() => get(options.alignOffset) ?? 0);
	const reference = options.reference;
	let latestOptions;
	/** State */
	let x = 0;
	let y = 0;
	const floating = simpleBox(null);
	let strategy = strategyOption();
	let placement = placementOption();
	let middlewareData = {};
	let isPositioned = false;
	let updateRequestId = 0;
	const floatingStyles = derived(() => {
		const xVal = floating.current ? roundByDPR(floating.current, x) : x;
		const yVal = floating.current ? roundByDPR(floating.current, y) : y;
		if (transformOption()) return {
			position: strategy,
			left: "0",
			top: "0",
			transform: `translate(${xVal}px, ${yVal}px)`,
			...floating.current && getDPR(floating.current) >= 1.5 && { willChange: "transform" }
		};
		return {
			position: strategy,
			left: `${xVal}px`,
			top: `${yVal}px`
		};
	});
	function update() {
		if (reference.current === null || floating.current === null) return;
		const referenceNode = reference.current;
		const floatingNode = floating.current;
		const requestId = ++updateRequestId;
		computePosition(referenceNode, floatingNode, {
			middleware: latestOptions.middleware,
			placement: latestOptions.placement,
			strategy: latestOptions.strategy
		}).then((position) => {
			if (requestId !== updateRequestId) return;
			if (reference.current !== referenceNode || floating.current !== floatingNode) return;
			if (isReferenceHidden(referenceNode)) {
				middlewareData = {
					...middlewareData,
					hide: {
						...middlewareData.hide,
						referenceHidden: true
					}
				};
				return;
			}
			if (!latestOptions.open && x !== 0 && y !== 0) {
				const maxExpectedOffset = Math.max(Math.abs(latestOptions.sideOffset), Math.abs(latestOptions.alignOffset), 15);
				if (position.x <= maxExpectedOffset && position.y <= maxExpectedOffset) return;
			}
			x = position.x;
			y = position.y;
			strategy = position.strategy;
			placement = position.placement;
			middlewareData = position.middlewareData;
			isPositioned = true;
		});
	}
	return {
		floating,
		reference,
		get strategy() {
			return strategy;
		},
		get placement() {
			return placement;
		},
		get middlewareData() {
			return middlewareData;
		},
		get isPositioned() {
			return isPositioned;
		},
		get floatingStyles() {
			return floatingStyles();
		},
		get update() {
			return update;
		}
	};
}
function isReferenceHidden(node) {
	if (!(node instanceof Element)) return false;
	if (!node.isConnected) return true;
	if (node instanceof HTMLElement && node.hidden) return true;
	return node.getClientRects().length === 0;
}
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/bits/utilities/floating-layer/use-floating-layer.svelte.js
var OPPOSITE_SIDE = {
	top: "bottom",
	right: "left",
	bottom: "top",
	left: "right"
};
var FloatingContentContext = new Context("Floating.Content");
var FloatingContentState = class FloatingContentState {
	static create(opts, tooltip = false) {
		return tooltip ? FloatingContentContext.set(new FloatingContentState(opts, FloatingTooltipRootContext.get())) : FloatingContentContext.set(new FloatingContentState(opts, FloatingRootContext.get()));
	}
	opts;
	root;
	contentRef = simpleBox(null);
	wrapperRef = simpleBox(null);
	arrowRef = simpleBox(null);
	contentAttachment = attachRef(this.contentRef);
	wrapperAttachment = attachRef(this.wrapperRef);
	arrowAttachment = attachRef(this.arrowRef);
	arrowId = simpleBox(useId());
	#transformedStyle = derived(() => {
		if (typeof this.opts.style === "string") return cssToStyleObj(this.opts.style);
		if (!this.opts.style) return {};
	});
	#updatePositionStrategy = void 0;
	#arrowSize = new ElementSize(() => this.arrowRef.current ?? void 0);
	#arrowWidth = derived(() => this.#arrowSize?.width ?? 0);
	#arrowHeight = derived(() => this.#arrowSize?.height ?? 0);
	#desiredPlacement = derived(() => this.opts.side?.current + (this.opts.align.current !== "center" ? `-${this.opts.align.current}` : ""));
	#boundary = derived(() => (Array.isArray(this.opts.collisionBoundary.current) ? this.opts.collisionBoundary.current : [this.opts.collisionBoundary.current]).filter(isNotNull));
	#hasExplicitBoundaries = derived(() => this.#boundary().length > 0);
	get hasExplicitBoundaries() {
		return this.#hasExplicitBoundaries();
	}
	set hasExplicitBoundaries($$value) {
		return this.#hasExplicitBoundaries($$value);
	}
	#detectOverflowOptions = derived(() => ({
		padding: this.opts.collisionPadding.current,
		boundary: this.#boundary(),
		altBoundary: this.hasExplicitBoundaries
	}));
	get detectOverflowOptions() {
		return this.#detectOverflowOptions();
	}
	set detectOverflowOptions($$value) {
		return this.#detectOverflowOptions($$value);
	}
	#availableWidth = void 0;
	#availableHeight = void 0;
	#anchorWidth = void 0;
	#anchorHeight = void 0;
	#middleware = derived(() => [
		offset({
			mainAxis: this.opts.sideOffset.current + this.#arrowHeight(),
			alignmentAxis: this.opts.alignOffset.current
		}),
		this.opts.avoidCollisions.current && shift({
			mainAxis: true,
			crossAxis: false,
			limiter: this.opts.sticky.current === "partial" ? limitShift() : void 0,
			...this.detectOverflowOptions
		}),
		this.opts.avoidCollisions.current && flip({ ...this.detectOverflowOptions }),
		size({
			...this.detectOverflowOptions,
			apply: ({ rects, availableWidth, availableHeight }) => {
				const { width: anchorWidth, height: anchorHeight } = rects.reference;
				this.#availableWidth = availableWidth;
				this.#availableHeight = availableHeight;
				this.#anchorWidth = anchorWidth;
				this.#anchorHeight = anchorHeight;
			}
		}),
		this.arrowRef.current && arrow({
			element: this.arrowRef.current,
			padding: this.opts.arrowPadding.current
		}),
		transformOrigin({
			arrowWidth: this.#arrowWidth(),
			arrowHeight: this.#arrowHeight()
		}),
		this.opts.hideWhenDetached.current && hide({
			strategy: "referenceHidden",
			...this.detectOverflowOptions
		}),
		this.opts.hideWhenDetached.current && !this.hasExplicitBoundaries && {
			...hide({
				strategy: "referenceHidden",
				boundary: "clippingAncestors"
			}),
			name: "hideClipping"
		}
	].filter(Boolean));
	get middleware() {
		return this.#middleware();
	}
	set middleware($$value) {
		return this.#middleware($$value);
	}
	floating;
	#placedSide = derived(() => getSideFromPlacement(this.floating.placement));
	get placedSide() {
		return this.#placedSide();
	}
	set placedSide($$value) {
		return this.#placedSide($$value);
	}
	#placedAlign = derived(() => getAlignFromPlacement(this.floating.placement));
	get placedAlign() {
		return this.#placedAlign();
	}
	set placedAlign($$value) {
		return this.#placedAlign($$value);
	}
	#arrowX = derived(() => this.floating.middlewareData.arrow?.x ?? 0);
	get arrowX() {
		return this.#arrowX();
	}
	set arrowX($$value) {
		return this.#arrowX($$value);
	}
	#arrowY = derived(() => this.floating.middlewareData.arrow?.y ?? 0);
	get arrowY() {
		return this.#arrowY();
	}
	set arrowY($$value) {
		return this.#arrowY($$value);
	}
	#cannotCenterArrow = derived(() => this.floating.middlewareData.arrow?.centerOffset !== 0);
	get cannotCenterArrow() {
		return this.#cannotCenterArrow();
	}
	set cannotCenterArrow($$value) {
		return this.#cannotCenterArrow($$value);
	}
	contentZIndex = "auto";
	#arrowBaseSide = derived(() => OPPOSITE_SIDE[this.placedSide]);
	get arrowBaseSide() {
		return this.#arrowBaseSide();
	}
	set arrowBaseSide($$value) {
		return this.#arrowBaseSide($$value);
	}
	#wrapperProps = derived(() => ({
		id: this.opts.wrapperId.current,
		"data-bits-floating-content-wrapper": "",
		style: {
			...this.floating.floatingStyles,
			transform: this.floating.isPositioned ? this.floating.floatingStyles.transform : "translate(0, -200%)",
			minWidth: "max-content",
			zIndex: this.contentZIndex,
			"--bits-floating-transform-origin": `${this.floating.middlewareData.transformOrigin?.x} ${this.floating.middlewareData.transformOrigin?.y}`,
			"--bits-floating-available-width": `${this.#availableWidth}px`,
			"--bits-floating-available-height": `${this.#availableHeight}px`,
			"--bits-floating-anchor-width": `${this.#anchorWidth}px`,
			"--bits-floating-anchor-height": `${this.#anchorHeight}px`,
			...(this.floating.middlewareData.hide?.referenceHidden || this.floating.middlewareData.hideClipping?.referenceHidden) && {
				visibility: "hidden",
				"pointer-events": "none"
			},
			...this.#transformedStyle()
		},
		dir: this.opts.dir.current,
		...this.wrapperAttachment
	}));
	get wrapperProps() {
		return this.#wrapperProps();
	}
	set wrapperProps($$value) {
		return this.#wrapperProps($$value);
	}
	#props = derived(() => ({
		"data-side": this.placedSide,
		"data-align": this.placedAlign,
		style: styleToString({ ...this.#transformedStyle() }),
		...this.contentAttachment
	}));
	get props() {
		return this.#props();
	}
	set props($$value) {
		return this.#props($$value);
	}
	#arrowStyle = derived(() => ({
		position: "absolute",
		left: this.arrowX ? `${this.arrowX}px` : void 0,
		top: this.arrowY ? `${this.arrowY}px` : void 0,
		[this.arrowBaseSide]: 0,
		"transform-origin": {
			top: "",
			right: "0 0",
			bottom: "center 0",
			left: "100% 0"
		}[this.placedSide],
		transform: {
			top: "translateY(100%)",
			right: "translateY(50%) rotate(90deg) translateX(-50%)",
			bottom: "rotate(180deg)",
			left: "translateY(50%) rotate(-90deg) translateX(50%)"
		}[this.placedSide],
		visibility: this.cannotCenterArrow ? "hidden" : void 0
	}));
	get arrowStyle() {
		return this.#arrowStyle();
	}
	set arrowStyle($$value) {
		return this.#arrowStyle($$value);
	}
	constructor(opts, root) {
		this.opts = opts;
		this.root = root;
		this.#updatePositionStrategy = opts.updatePositionStrategy;
		if (opts.customAnchor) this.root.customAnchorNode.current = opts.customAnchor.current;
		watch(() => opts.customAnchor.current, (customAnchor) => {
			this.root.customAnchorNode.current = customAnchor;
		});
		this.floating = useFloating({
			strategy: () => this.opts.strategy.current,
			placement: () => this.#desiredPlacement(),
			middleware: () => this.middleware,
			reference: this.root.anchorNode,
			whileElementsMounted: (...args) => {
				return autoUpdate(...args, { animationFrame: this.#updatePositionStrategy?.current === "always" });
			},
			open: () => this.opts.enabled.current,
			sideOffset: () => this.opts.sideOffset.current,
			alignOffset: () => this.opts.alignOffset.current
		});
		watch([() => this.contentRef.current, () => this.opts.enabled.current], ([contentNode, enabled]) => {
			if (!contentNode || !enabled) return;
			const win = getWindow$1(contentNode);
			const rafId = win.requestAnimationFrame(() => {
				if (this.contentRef.current !== contentNode || !this.opts.enabled.current) return;
				const zIndex = win.getComputedStyle(contentNode).zIndex;
				if (zIndex !== this.contentZIndex) this.contentZIndex = zIndex;
			});
			return () => {
				win.cancelAnimationFrame(rafId);
			};
		});
	}
};
function transformOrigin(options) {
	return {
		name: "transformOrigin",
		options,
		fn(data) {
			const { placement, rects, middlewareData } = data;
			const isArrowHidden = middlewareData.arrow?.centerOffset !== 0;
			const arrowWidth = isArrowHidden ? 0 : options.arrowWidth;
			const arrowHeight = isArrowHidden ? 0 : options.arrowHeight;
			const [placedSide, placedAlign] = getSideAndAlignFromPlacement(placement);
			const noArrowAlign = {
				start: "0%",
				center: "50%",
				end: "100%"
			}[placedAlign];
			const arrowXCenter = (middlewareData.arrow?.x ?? 0) + arrowWidth / 2;
			const arrowYCenter = (middlewareData.arrow?.y ?? 0) + arrowHeight / 2;
			let x = "";
			let y = "";
			if (placedSide === "bottom") {
				x = isArrowHidden ? noArrowAlign : `${arrowXCenter}px`;
				y = `${-arrowHeight}px`;
			} else if (placedSide === "top") {
				x = isArrowHidden ? noArrowAlign : `${arrowXCenter}px`;
				y = `${rects.floating.height + arrowHeight}px`;
			} else if (placedSide === "right") {
				x = `${-arrowHeight}px`;
				y = isArrowHidden ? noArrowAlign : `${arrowYCenter}px`;
			} else if (placedSide === "left") {
				x = `${rects.floating.width + arrowHeight}px`;
				y = isArrowHidden ? noArrowAlign : `${arrowYCenter}px`;
			}
			return { data: {
				x,
				y
			} };
		}
	};
}
function getSideAndAlignFromPlacement(placement) {
	const [side, align = "center"] = placement.split("-");
	return [side, align];
}
function getSideFromPlacement(placement) {
	return getSideAndAlignFromPlacement(placement)[0];
}
function getAlignFromPlacement(placement) {
	return getSideAndAlignFromPlacement(placement)[1];
}
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/bits/utilities/floating-layer/components/floating-layer-content.svelte
function Floating_layer_content($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		const uid = props_id($$renderer);
		let { content, side = "bottom", sideOffset = 0, align = "center", alignOffset = 0, id, arrowPadding = 0, avoidCollisions = true, collisionBoundary = [], collisionPadding = 0, hideWhenDetached = false, onPlaced = () => {}, sticky = "partial", updatePositionStrategy = "optimized", strategy = "fixed", dir, style = {}, wrapperId = createId(uid), customAnchor = null, enabled, tooltip = false } = $$props;
		const contentState = FloatingContentState.create({
			side: boxWith(() => side),
			sideOffset: boxWith(() => sideOffset),
			align: boxWith(() => align),
			alignOffset: boxWith(() => alignOffset),
			id: boxWith(() => id),
			arrowPadding: boxWith(() => arrowPadding),
			avoidCollisions: boxWith(() => avoidCollisions),
			collisionBoundary: boxWith(() => collisionBoundary),
			collisionPadding: boxWith(() => collisionPadding),
			hideWhenDetached: boxWith(() => hideWhenDetached),
			onPlaced: boxWith(() => onPlaced),
			sticky: boxWith(() => sticky),
			updatePositionStrategy: boxWith(() => updatePositionStrategy),
			strategy: boxWith(() => strategy),
			dir: resolveDirProp(() => dir),
			style: boxWith(() => style),
			enabled: boxWith(() => enabled),
			wrapperId: boxWith(() => wrapperId),
			customAnchor: boxWith(() => customAnchor)
		}, run$1(() => tooltip));
		const mergedProps = derived(() => mergeProps(contentState.wrapperProps, { style: { pointerEvents: "auto" } }));
		content?.($$renderer, {
			props: contentState.props,
			wrapperProps: mergedProps()
		});
		$$renderer.push(`<!---->`);
	});
}
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/bits/utilities/floating-layer/components/floating-layer-content-static.svelte
function Floating_layer_content_static($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { content, onPlaced } = $$props;
		content?.($$renderer, {
			props: {},
			wrapperProps: {}
		});
		$$renderer.push(`<!---->`);
	});
}
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/bits/utilities/popper-layer/popper-content.svelte
function Popper_content($$renderer, $$props) {
	let { content, isStatic = false, onPlaced, $$slots, $$events, ...restProps } = $$props;
	if (isStatic) {
		$$renderer.push("<!--[0-->");
		Floating_layer_content_static($$renderer, {
			content,
			onPlaced
		});
	} else {
		$$renderer.push("<!--[-1-->");
		Floating_layer_content($$renderer, spread_props([{
			content,
			onPlaced
		}, restProps]));
	}
	$$renderer.push(`<!--]-->`);
}
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/bits/utilities/popper-layer/popper-layer-inner.svelte
function Popper_layer_inner($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { popper, onEscapeKeydown, escapeKeydownBehavior, preventOverflowTextSelection, id, onPointerDown, onPointerUp, side, sideOffset, align, alignOffset, arrowPadding, avoidCollisions, collisionBoundary, collisionPadding, sticky, hideWhenDetached, updatePositionStrategy, strategy, dir, preventScroll, wrapperId, style, onPlaced, onInteractOutside, onCloseAutoFocus, onOpenAutoFocus, onFocusOutside, interactOutsideBehavior = "close", loop, trapFocus = true, isValidEvent = () => false, customAnchor = null, isStatic = false, enabled, forceMount, ref, tooltip = false, contentPointerEvents = "auto", $$slots, $$events, ...restProps } = $$props;
		const resolvedPreventScroll = derived(() => preventScroll ?? true);
		const effectiveStrategy = derived(() => strategy ?? (resolvedPreventScroll() ? "fixed" : "absolute"));
		{
			function content($$renderer, { props: floatingProps, wrapperProps }) {
				if (forceMount && enabled) {
					$$renderer.push("<!--[0-->");
					Scroll_lock($$renderer, { preventScroll: resolvedPreventScroll() });
				} else if (!forceMount) {
					$$renderer.push("<!--[1-->");
					Scroll_lock($$renderer, { preventScroll: resolvedPreventScroll() });
				} else $$renderer.push("<!--[-1-->");
				$$renderer.push(`<!--]--> `);
				{
					function focusScope($$renderer, { props: focusScopeProps }) {
						Escape_layer($$renderer, {
							onEscapeKeydown,
							escapeKeydownBehavior,
							enabled,
							ref,
							children: ($$renderer) => {
								{
									function children($$renderer, { props: dismissibleProps }) {
										Text_selection_layer($$renderer, {
											id,
											preventOverflowTextSelection,
											onPointerDown,
											onPointerUp,
											enabled,
											ref,
											children: ($$renderer) => {
												popper?.($$renderer, {
													props: mergeProps(restProps, floatingProps, dismissibleProps, focusScopeProps, {
														id,
														style: { pointerEvents: contentPointerEvents }
													}),
													wrapperProps
												});
												$$renderer.push(`<!---->`);
											},
											$$slots: { default: true }
										});
									}
									Dismissible_layer($$renderer, {
										id,
										onInteractOutside,
										onFocusOutside,
										interactOutsideBehavior,
										isValidEvent,
										enabled,
										ref,
										children,
										$$slots: { default: true }
									});
								}
							},
							$$slots: { default: true }
						});
					}
					Focus_scope($$renderer, {
						onOpenAutoFocus,
						onCloseAutoFocus,
						loop,
						enabled,
						trapFocus,
						forceMount,
						ref,
						focusScope,
						$$slots: { focusScope: true }
					});
				}
				$$renderer.push(`<!---->`);
			}
			Popper_content($$renderer, {
				isStatic,
				id,
				side,
				sideOffset,
				align,
				alignOffset,
				arrowPadding,
				avoidCollisions,
				collisionBoundary,
				collisionPadding,
				sticky,
				hideWhenDetached,
				updatePositionStrategy,
				strategy: effectiveStrategy(),
				dir,
				wrapperId,
				style,
				onPlaced,
				customAnchor,
				enabled,
				tooltip,
				content,
				$$slots: { content: true }
			});
		}
	});
}
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/bits/utilities/popper-layer/popper-layer.svelte
function Popper_layer($$renderer, $$props) {
	let { popper, open, onEscapeKeydown, escapeKeydownBehavior, preventOverflowTextSelection, id, onPointerDown, onPointerUp, side, sideOffset, align, alignOffset, arrowPadding, avoidCollisions, collisionBoundary, collisionPadding, sticky, hideWhenDetached, updatePositionStrategy, strategy, dir, preventScroll, wrapperId, style, onPlaced, onInteractOutside, onCloseAutoFocus, onOpenAutoFocus, onFocusOutside, interactOutsideBehavior = "close", loop, trapFocus = true, isValidEvent = () => false, customAnchor = null, isStatic = false, ref, shouldRender, $$slots, $$events, ...restProps } = $$props;
	if (shouldRender) {
		$$renderer.push("<!--[0-->");
		Popper_layer_inner($$renderer, spread_props([{
			popper,
			onEscapeKeydown,
			escapeKeydownBehavior,
			preventOverflowTextSelection,
			id,
			onPointerDown,
			onPointerUp,
			side,
			sideOffset,
			align,
			alignOffset,
			arrowPadding,
			avoidCollisions,
			collisionBoundary,
			collisionPadding,
			sticky,
			hideWhenDetached,
			updatePositionStrategy,
			strategy,
			dir,
			preventScroll,
			wrapperId,
			style,
			onPlaced,
			customAnchor,
			isStatic,
			enabled: open,
			onInteractOutside,
			onCloseAutoFocus,
			onOpenAutoFocus,
			interactOutsideBehavior,
			loop,
			trapFocus,
			isValidEvent,
			onFocusOutside,
			forceMount: false,
			ref
		}, restProps]));
	} else $$renderer.push("<!--[-1-->");
	$$renderer.push(`<!--]-->`);
}
// node_modules/.pnpm/bits-ui@2.22.0_@internation_2f2f5ceaa00b89eb5bdd93c0f7c45244/node_modules/bits-ui/dist/bits/utilities/popper-layer/popper-layer-force-mount.svelte
function Popper_layer_force_mount($$renderer, $$props) {
	let { popper, onEscapeKeydown, escapeKeydownBehavior, preventOverflowTextSelection, id, onPointerDown, onPointerUp, side, sideOffset, align, alignOffset, arrowPadding, avoidCollisions, collisionBoundary, collisionPadding, sticky, hideWhenDetached, updatePositionStrategy, strategy, dir, preventScroll, wrapperId, style, onPlaced, onInteractOutside, onCloseAutoFocus, onOpenAutoFocus, onFocusOutside, interactOutsideBehavior = "close", loop, trapFocus = true, isValidEvent = () => false, customAnchor = null, isStatic = false, enabled, $$slots, $$events, ...restProps } = $$props;
	Popper_layer_inner($$renderer, spread_props([
		{
			popper,
			onEscapeKeydown,
			escapeKeydownBehavior,
			preventOverflowTextSelection,
			id,
			onPointerDown,
			onPointerUp,
			side,
			sideOffset,
			align,
			alignOffset,
			arrowPadding,
			avoidCollisions,
			collisionBoundary,
			collisionPadding,
			sticky,
			hideWhenDetached,
			updatePositionStrategy,
			strategy,
			dir,
			preventScroll,
			wrapperId,
			style,
			onPlaced,
			customAnchor,
			isStatic,
			enabled,
			onInteractOutside,
			onCloseAutoFocus,
			onOpenAutoFocus,
			interactOutsideBehavior,
			loop,
			trapFocus,
			isValidEvent,
			onFocusOutside
		},
		restProps,
		{ forceMount: true }
	]));
}
// src/lib/components/ui/button/button.svelte
var buttonVariants = tv({
	base: "focus-visible:border-ring focus-visible:ring-ring/50 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:aria-invalid:border-destructive/50 rounded-md border border-transparent bg-clip-padding text-sm font-medium focus-visible:ring-3 aria-invalid:ring-3 active:not-aria-[haspopup]:translate-y-px [&_svg:not([class*='size-'])]:size-4 group/button inline-flex shrink-0 items-center justify-center whitespace-nowrap transition-all outline-none select-none disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0",
	variants: {
		variant: {
			default: "bg-primary text-primary-foreground hover:bg-primary/80",
			outline: "border-border bg-background hover:bg-muted hover:text-foreground dark:bg-input/30 dark:border-input dark:hover:bg-input/50 aria-expanded:bg-muted aria-expanded:text-foreground shadow-xs",
			secondary: "bg-secondary text-secondary-foreground hover:bg-[color-mix(in_oklch,var(--secondary),var(--foreground)_5%)] aria-expanded:bg-secondary aria-expanded:text-secondary-foreground",
			ghost: "hover:bg-muted hover:text-foreground dark:hover:bg-muted/50 aria-expanded:bg-muted aria-expanded:text-foreground",
			destructive: "bg-destructive/10 hover:bg-destructive/20 focus-visible:ring-destructive/20 dark:focus-visible:ring-destructive/40 dark:bg-destructive/20 text-destructive focus-visible:border-destructive/40 dark:hover:bg-destructive/30",
			link: "text-primary underline-offset-4 hover:underline"
		},
		size: {
			default: "h-9 gap-1.5 px-2.5 in-data-[slot=button-group]:rounded-md has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2",
			xs: "h-6 gap-1 rounded-[min(var(--radius-md),8px)] px-2 text-xs in-data-[slot=button-group]:rounded-md has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&_svg:not([class*='size-'])]:size-3",
			sm: "h-8 gap-1 rounded-[min(var(--radius-md),10px)] px-2.5 in-data-[slot=button-group]:rounded-md has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5",
			lg: "h-10 gap-1.5 px-2.5 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2",
			icon: "size-9",
			"icon-xs": "size-6 rounded-[min(var(--radius-md),8px)] in-data-[slot=button-group]:rounded-md [&_svg:not([class*='size-'])]:size-3",
			"icon-sm": "size-8 rounded-[min(var(--radius-md),10px)] in-data-[slot=button-group]:rounded-md",
			"icon-lg": "size-10"
		}
	},
	defaultVariants: {
		variant: "default",
		size: "default"
	}
});
function Button($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { class: className, variant = "default", size = "default", ref = null, href = void 0, type = "button", disabled, children, $$slots, $$events, ...restProps } = $$props;
		if (href) {
			$$renderer.push(`<!--[0--><a${attributes({
				"data-slot": "button",
				class: clsx$1(cn$1(buttonVariants({
					variant,
					size
				}), className)),
				href: disabled ? void 0 : href,
				"aria-disabled": disabled,
				role: disabled ? "link" : void 0,
				tabindex: disabled ? -1 : void 0,
				...restProps
			})}>`);
			children?.($$renderer);
			$$renderer.push(`<!----></a>`);
		} else {
			$$renderer.push(`<!--[-1--><button${attributes({
				"data-slot": "button",
				class: clsx$1(cn$1(buttonVariants({
					variant,
					size
				}), className)),
				type,
				disabled,
				...restProps
			})}>`);
			children?.($$renderer);
			$$renderer.push(`<!----></button>`);
		}
		$$renderer.push(`<!--]-->`);
		bind_props($$props, { ref });
	});
}
// node_modules/.pnpm/@lucide+svelte@1.84.0_svelte@5.57.3/node_modules/@lucide/svelte/dist/utils/defaultAttributes.js
/**
* @file
* @license @lucide/svelte v1.84.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var defaultAttributes = {
	xmlns: "http://www.w3.org/2000/svg",
	width: 24,
	height: 24,
	viewBox: "0 0 24 24",
	fill: "none",
	stroke: "currentColor",
	"stroke-width": 2,
	"stroke-linecap": "round",
	"stroke-linejoin": "round"
};
// node_modules/.pnpm/@lucide+svelte@1.84.0_svelte@5.57.3/node_modules/@lucide/svelte/dist/utils/mergeClasses.js
/**
* @file
* @license @lucide/svelte v1.84.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* Merges classes into a single string
*
* @param {array} classes
* @returns {string} A string of classes
*/
var mergeClasses = (...classes) => {
	const tokens = /* @__PURE__ */ new Set();
	for (const cls of classes) {
		if (typeof cls !== "string") continue;
		for (const token of cls.split(/\s+/)) if (token) tokens.add(token);
	}
	return [...tokens].join(" ");
};
// node_modules/.pnpm/@lucide+svelte@1.84.0_svelte@5.57.3/node_modules/@lucide/svelte/dist/utils/buildLucideIconNode.js
/**
* @file
* @license @lucide/svelte v1.84.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
function isDefined(value) {
	return value !== null && value !== void 0;
}
/**
* Creates a Lucide icon node (an svgson-like format) from a Lucide icon object.
*
* @param icon The icon to build.
* @param params Additional build parameters.
*/
function buildLucideIconNode(icon, params = {}) {
	const attributeNames = params.attributeNames ?? {};
	const getAttributeName = (attributeName) => attributeNames[attributeName] ?? attributeName;
	const viewBoxWidth = icon.size ?? icon.width ?? defaultAttributes["width"];
	const viewBoxHeight = icon.size ?? icon.height ?? defaultAttributes["height"];
	const aliasClassNames = icon.aliases?.filter((alias) => typeof alias === "string" && alias.trim() !== "").map((alias) => `lucide-${alias}`) ?? [];
	const iconClassNames = [...icon.name ? [`lucide-${icon.name}`] : [], ...aliasClassNames];
	const classNamesFromClassName = params.className?.split(" ").filter(Boolean) ?? [];
	const className = params.includeDefaultClasses === false ? mergeClasses(...classNamesFromClassName) : mergeClasses("lucide", ...iconClassNames, ...classNamesFromClassName);
	let calculatedStrokeWidth = params.strokeWidth ?? defaultAttributes["stroke-width"];
	if (params.absoluteStrokeWidth) {
		const scaled = Number(calculatedStrokeWidth) * Number(icon.size ?? icon.width ?? defaultAttributes["width"]) / Number(params.size ?? params.width ?? defaultAttributes["width"]);
		if (Number.isFinite(scaled)) calculatedStrokeWidth = scaled;
	}
	return [
		"svg",
		{
			...Object.entries(defaultAttributes).reduce((attrs, [attrName, value]) => {
				attrs[getAttributeName(attrName)] = value;
				return attrs;
			}, {}),
			..."color" in params && params.color && { [getAttributeName("stroke")]: params.color },
			..."size" in params && isDefined(params.size) && {
				[getAttributeName("width")]: params.size,
				[getAttributeName("height")]: params.size
			},
			..."width" in params && isDefined(params.width) && { [getAttributeName("width")]: params.width },
			..."height" in params && isDefined(params.height) && { [getAttributeName("height")]: params.height },
			[getAttributeName("stroke-width")]: calculatedStrokeWidth,
			...className && { [getAttributeName("class")]: className },
			[getAttributeName("viewBox")]: `0 0 ${viewBoxWidth} ${viewBoxHeight}`,
			...params.hasA11yProp === false ? { [getAttributeName("aria-hidden")]: "true" } : {},
			..."attributes" in params && params.attributes
		},
		icon.node.map((child) => {
			const [name, attrs, children] = child;
			const nextAttrs = params.nonScalingStroke ? {
				[getAttributeName("vector-effect")]: "non-scaling-stroke",
				...attrs
			} : attrs;
			return children ? [
				name,
				nextAttrs,
				children
			] : [name, nextAttrs];
		})
	];
}
// node_modules/.pnpm/@lucide+svelte@1.84.0_svelte@5.57.3/node_modules/@lucide/svelte/dist/utils/hasA11yProp.js
/**
* @file
* @license @lucide/svelte v1.84.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* Check if a component has an accessibility prop
*
* @param {object} [props]
* @returns {boolean} Whether the component has an accessibility prop
*/
var hasA11yProp = (props) => {
	if (props == null || typeof props !== "object") return false;
	for (const prop in props) if (Object.prototype.hasOwnProperty.call(props, prop) && (prop.startsWith("aria-") || prop === "role" || prop === "title") && props[prop] != null) return true;
	return false;
};
// node_modules/.pnpm/@lucide+svelte@1.84.0_svelte@5.57.3/node_modules/@lucide/svelte/dist/context.js
/**
* @file
* @license @lucide/svelte v1.84.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var LucideContext = Symbol("lucide-context");
var getLucideContext = () => getContext(LucideContext);
// node_modules/.pnpm/@lucide+svelte@1.84.0_svelte@5.57.3/node_modules/@lucide/svelte/dist/Icon.svelte
function Icon($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		const globalProps = getLucideContext() ?? {};
		const { color = globalProps.color ?? "currentColor", size = globalProps.size ?? 24, width = size, height = size, strokeWidth = globalProps.strokeWidth ?? 2, absoluteStrokeWidth = globalProps.absoluteStrokeWidth ?? false, nonScalingStroke = globalProps.nonScalingStroke ?? false, iconNode = [], icon = {
			node: iconNode,
			aliases: [],
			size: 24
		}, class: propsClass, children, $$slots, $$events, ...props } = $$props;
		const hasAccessibleProp = derived(() => Boolean(children) || hasA11yProp(props));
		const $$d = derived(() => buildLucideIconNode(icon, {
			color,
			width,
			height,
			strokeWidth,
			absoluteStrokeWidth,
			nonScalingStroke,
			className: mergeClasses("lucide-icon", globalProps.class),
			hasA11yProp: hasAccessibleProp(),
			attributes: props
		})), $$derived_array = derived(() => to_array($$d(), 3)), svgAttributes = derived(() => $$derived_array()[1]), builtIconNode = derived(() => fallback($$derived_array()[2], () => [], true));
		const iconAttributes = derived(() => ({
			...svgAttributes(),
			class: [...svgAttributes().class.split(" "), propsClass]
		}));
		$$renderer.push(`<svg${attributes({ ...iconAttributes() }, void 0, void 0, void 0, 3)}><!--[-->`);
		const each_array = ensure_array_like(builtIconNode());
		for (let $$index = 0, $$length = each_array.length; $$index < $$length; $$index++) {
			let [tag, attrs] = each_array[$$index];
			element($$renderer, tag, () => {
				$$renderer.push(`${attributes({ ...attrs }, void 0, void 0, void 0, 3)}`);
			});
		}
		$$renderer.push(`<!--]-->`);
		children?.($$renderer);
		$$renderer.push(`<!----></svg>`);
	});
}
/Android/i.test(navigator.userAgent);
// node_modules/.pnpm/svelte-sonner@1.2.3_svelte@5.57.3/node_modules/svelte-sonner/dist/internal/helpers.js
function cn(...classes) {
	return classes.filter(Boolean).join(" ");
}
var isBrowser = typeof document !== "undefined";
// node_modules/.pnpm/svelte-sonner@1.2.3_svelte@5.57.3/node_modules/svelte-sonner/dist/toast-state.svelte.js
var toastsCounter = 0;
function getToastId(data) {
	return typeof data?.id === "number" || typeof data?.id === "string" && data.id.length > 0 ? data.id : toastsCounter++;
}
var ToastState = class {
	toasts = [];
	heights = [];
	#pendingRemovals = /* @__PURE__ */ new Map();
	#findToastIdx = (id) => {
		const idx = this.toasts.findIndex((toast) => toast.id === id);
		if (idx === -1) return null;
		return idx;
	};
	#findHeightIdx = (toastId) => this.heights.findIndex((height) => height.toastId === toastId);
	addToast = (data) => {
		if (!isBrowser) return;
		this.toasts.unshift(data);
	};
	updateToast = ({ id, data, type, message }) => {
		const toastIdx = this.toasts.findIndex((toast) => toast.id === id);
		const toastToUpdate = this.toasts[toastIdx];
		this.toasts[toastIdx] = {
			...toastToUpdate,
			...data,
			id,
			title: message,
			type,
			dismiss: false,
			delete: false,
			updated: true
		};
	};
	markDismissed = (id) => {
		const toastIdx = this.#findToastIdx(id);
		if (toastIdx === null) return;
		const toast = this.toasts[toastIdx];
		if (!toast) return;
		if (!toast.dismiss || !toast.delete) this.toasts[toastIdx] = {
			...toast,
			dismiss: true,
			delete: true
		};
	};
	scheduleRemoval = (id, delay) => {
		this.cancelRemoval(id);
		this.#pendingRemovals.set(id, setTimeout(() => {
			this.#pendingRemovals.delete(id);
			this.remove(id);
		}, delay));
	};
	cancelRemoval = (id) => {
		const timeout = this.#pendingRemovals.get(id);
		if (timeout !== void 0) {
			clearTimeout(timeout);
			this.#pendingRemovals.delete(id);
		}
	};
	create = (data) => {
		const { message, ...rest } = data;
		const id = getToastId(data);
		const dismissible = data.dismissible !== void 0 ? data.dismissible : data.dismissable !== void 0 ? data.dismissable : true;
		const type = data.type === void 0 ? "default" : data.type;
		run$1(() => {
			this.cancelRemoval(id);
			const alreadyExists = this.toasts.find((toast) => toast.id === id);
			if (alreadyExists?.dismiss || alreadyExists?.delete) {
				this.remove(id);
				this.addToast({
					...rest,
					id,
					title: message,
					dismissible,
					type,
					updated: true
				});
			} else if (alreadyExists) this.updateToast({
				id,
				data,
				type,
				message,
				dismissible
			});
			else this.addToast({
				...rest,
				id,
				title: message,
				dismissible,
				type
			});
		});
		return id;
	};
	dismiss = (id) => {
		run$1(() => {
			if (id === void 0) {
				this.toasts = this.toasts.map((toast) => toast.dismiss ? toast : {
					...toast,
					dismiss: true
				});
				return;
			}
			const toastIdx = this.toasts.findIndex((toast) => toast.id === id);
			if (this.toasts[toastIdx]) this.toasts[toastIdx] = {
				...this.toasts[toastIdx],
				dismiss: true
			};
		});
		return id;
	};
	remove = (id) => {
		if (id === void 0) {
			this.toasts = [];
			return;
		}
		const toastIdx = this.#findToastIdx(id);
		if (toastIdx === null) return;
		this.toasts.splice(toastIdx, 1);
		return id;
	};
	message = (message, data) => {
		return this.create({
			...data,
			type: "default",
			message
		});
	};
	error = (message, data) => {
		return this.create({
			...data,
			type: "error",
			message
		});
	};
	success = (message, data) => {
		return this.create({
			...data,
			type: "success",
			message
		});
	};
	info = (message, data) => {
		return this.create({
			...data,
			type: "info",
			message
		});
	};
	warning = (message, data) => {
		return this.create({
			...data,
			type: "warning",
			message
		});
	};
	loading = (message, data) => {
		return this.create({
			...data,
			type: "loading",
			message
		});
	};
	promise = (promise, data) => {
		if (!data) return;
		let id = void 0;
		if (data.loading !== void 0) id = this.create({
			...data,
			promise,
			type: "loading",
			message: typeof data.loading === "string" ? data.loading : data.loading()
		});
		const p = promise instanceof Promise ? promise : promise();
		let shouldDismiss = id !== void 0;
		p.then((response) => {
			if (typeof response === "object" && response && "ok" in response && typeof response.ok === "boolean" && !response.ok) {
				shouldDismiss = false;
				const message = constructPromiseErrorMessage(response);
				this.create({
					id,
					type: "error",
					message
				});
			} else if (data.success !== void 0) {
				shouldDismiss = false;
				const message = typeof data.success === "function" ? data.success(response) : data.success;
				this.create({
					id,
					type: "success",
					message
				});
			}
		}).catch((error) => {
			if (data.error !== void 0) {
				shouldDismiss = false;
				const message = typeof data.error === "function" ? data.error(error) : data.error;
				this.create({
					id,
					type: "error",
					message
				});
			}
		}).finally(() => {
			if (shouldDismiss) {
				this.dismiss(id);
				id = void 0;
			}
			data.finally?.();
		});
		return id;
	};
	custom = (component, data) => {
		const id = getToastId(data);
		this.create({
			component,
			...data,
			id
		});
		return id;
	};
	removeHeight = (id) => {
		this.heights = this.heights.filter((height) => height.toastId !== id);
	};
	setHeight = (data) => {
		run$1(() => {
			const heightIdx = this.#findHeightIdx(data.toastId);
			if (heightIdx !== -1) {
				this.heights[heightIdx] = data;
				return;
			}
			const order = new Map(this.toasts.map((toast, idx) => [toast.id, idx]));
			const toastOrder = order.get(data.toastId) ?? -1;
			const insertIdx = this.heights.findIndex((height) => (order.get(height.toastId) ?? Infinity) > toastOrder);
			if (insertIdx === -1) this.heights.push(data);
			else this.heights.splice(insertIdx, 0, data);
		});
	};
	reset = () => {
		this.toasts = [];
		this.heights = [];
		this.#pendingRemovals.forEach((timeout) => clearTimeout(timeout));
		this.#pendingRemovals.clear();
	};
};
function constructPromiseErrorMessage(response) {
	if (response && typeof response === "object" && "status" in response) return `HTTP error! Status: ${response.status}`;
	return `Error! ${response}`;
}
var toastState = new ToastState();
function toastFunction(message, data) {
	return toastState.message(message, data);
}
var SonnerState = class {
	/**
	* A derived state of the toasts that are not dismissed.
	*/
	#activeToasts = derived(() => toastState.toasts.filter((toast) => !toast.dismiss));
	get toasts() {
		return this.#activeToasts();
	}
};
var toast = Object.assign(toastFunction, {
	success: toastState.success,
	info: toastState.info,
	warning: toastState.warning,
	error: toastState.error,
	custom: toastState.custom,
	message: toastState.message,
	promise: toastState.promise,
	dismiss: toastState.dismiss,
	loading: toastState.loading,
	getActiveToasts: () => {
		return toastState.toasts.filter((toast) => !toast.dismiss);
	}
});
// node_modules/.pnpm/@lucide+svelte@1.84.0_svelte@5.57.3/node_modules/@lucide/svelte/dist/icons/loader-circle.svelte
var __iconData$1 = {
	"name": "loader-circle",
	"size": 24,
	"node": [["path", { "d": "M21 12a9 9 0 1 1-6.219-8.56" }]],
	"aliases": ["loader-2"]
};
__iconData$1.node;
function Loader_circle($$renderer, $$props) {
	let { $$slots, $$events, ...props } = $$props;
	Icon($$renderer, spread_props([props, { icon: __iconData$1 }]));
}
// src/lib/tags.ts
function parseTags(text) {
	const tags = text.split(/[,\n]/).map((t) => t.trim()).filter(Boolean);
	return [...new Set(tags)];
}
function formatTags(tags) {
	return tags.join(", ");
}
function joinTags(...parts) {
	return parts.map((p) => p.trim().replace(/,$/, "")).filter(Boolean).join(", ");
}
var tagKey = (tag) => tag.trim().toLowerCase().replace(/_/g, " ").replace(/\s+/g, " ");
function groupSameTags(items, tagsOf) {
	const groups = /* @__PURE__ */ new Map();
	for (const item of items) {
		const keys = [...new Set(tagsOf(item).map(tagKey).filter(Boolean))];
		const order = keys.join(",");
		const group = groups.get(keys.toSorted().join(","));
		if (group) group.members.push({
			item,
			reordered: order !== group.order
		});
		else groups.set(keys.toSorted().join(","), {
			order,
			members: [{
				item,
				reordered: false
			}]
		});
	}
	return [...groups.values()].map((group) => group.members);
}
var MARKER_SOURCE = [
	"//",
	"/c",
	"/u",
	"/x"
].join("|");
var MARKER = new RegExp(MARKER_SOURCE, "g");
var MARKER_RUN = new RegExp(`^(?:${MARKER_SOURCE})+`);
var CONTINUES_CHARACTER = new RegExp(`^\\s*(?:/x|/u)(?=[\\s,]|$)`);
var CONTINUES_CHARACTER_OVERLAY = new RegExp(`^\\s*(?:/c|/x|/u)(?=[\\s,]|$)`);
new RegExp(`(?<=^|[\\s,])(?:${MARKER_SOURCE}|/)(?=[\\s,]|$)`, "g");
// src/lib/overlayText.ts
var OVERLAY_TOKEN = new RegExp(`(?<=^|[\\s,])(?:/o|/t)(?=[\\s,]|$)`, "g");
function overlayTokens(line) {
	if (!line.includes("/o") && !line.includes("/t")) return [];
	const matches = [...line.matchAll(OVERLAY_TOKEN)];
	return matches.map((match, index) => {
		const start = match.index;
		const marker = match[0];
		const opens = index === 0 && !line.slice(0, start).trim();
		const rest = line.slice(start + marker.length, matches[index + 1]?.index ?? line.length);
		const name = rest.trim();
		if (!opens || !name || name.startsWith(",")) return {
			marker,
			start,
			end: start + marker.length,
			name: null,
			nameStart: start + marker.length
		};
		const nameStart = start + marker.length + rest.indexOf(name);
		return {
			marker,
			start,
			end: nameStart + name.length,
			name,
			nameStart
		};
	});
}
var CHARACTER_HEADER = new RegExp(`^\\s*/co[ \\t]+(\\S(?:.*\\S)?)\\s*$`);
var headerName = (line) => line.match(CHARACTER_HEADER)?.[1] ?? null;
function characterHeaders(text) {
	if (!text.includes("/co")) return [];
	const headers = [];
	let offset = 0;
	for (const [index, line] of text.split("\n").entries()) {
		const name = headerName(line);
		if (name !== null) {
			const nameStart = offset + line.indexOf(name, line.indexOf("/co") + 3);
			headers.push({
				name,
				line: index,
				start: offset,
				nameStart,
				nameEnd: nameStart + name.length
			});
		}
		offset += line.length + 1;
	}
	return headers;
}
function overlaySpans(text) {
	if (!text.includes("/o") && !text.includes("/t")) return [];
	const spans = [];
	const open = [];
	let offset = 0;
	for (const line of text.split("\n")) {
		for (const token of overlayTokens(line)) {
			if (token.name !== null) {
				const nameStart = offset + token.nameStart;
				const nameEnd = offset + token.end;
				const span = {
					marker: token.marker,
					name: token.name,
					start: offset + token.start,
					nameStart,
					nameEnd,
					bodyEnd: text.length,
					end: text.length,
					closed: false
				};
				spans.push(span);
				open.push(span);
				continue;
			}
			const index = open.findLastIndex((span) => span.marker === token.marker);
			if (index === -1) continue;
			const [span] = open.splice(index, 1);
			Object.assign(span, {
				bodyEnd: offset + token.start,
				end: offset + token.end,
				closed: true
			});
		}
		offset += line.length + 1;
	}
	const headerStarts = characterHeaders(text).map((header) => header.start);
	for (const span of open) {
		const next = Math.min(spans.find((each) => each.start > span.start)?.start ?? text.length, headerStarts.find((start) => start > span.start) ?? text.length);
		const end = span.nameEnd + text.slice(span.nameEnd, next).trimEnd().length;
		Object.assign(span, {
			bodyEnd: end,
			end
		});
	}
	return spans;
}
var innermostSpan = (spans, offset) => spans.findLast((span) => span.start <= offset && offset < span.end);
var spanBody = (text, span) => text.slice(span.nameEnd, span.bodyEnd).trim();
var MARKERS_AND_WEIGHTS = new RegExp(`//|(?:${[
	"/c",
	"/u",
	"/x"
].join("|")})(?=\\s|$)|(?<=^|\\s)/(?=\\s|$)|[{}[\\]]|-?[\\d.]+::|::`, "g");
var bareTag = (piece) => piece.replace(MARKERS_AND_WEIGHTS, "").trim();
function tagKeys(text) {
	const stripped = text.split("\n").map((line) => headerName(line) !== null ? "" : overlayTokens(line).reduceRight((rest, token) => rest.slice(0, token.start) + rest.slice(token.end), line));
	return [...new Set(stripped.flatMap((line) => line.split(",")).map((piece) => tagKey(bareTag(piece))))].filter(Boolean);
}
function mergeOverlayChange(copy, before, after) {
	const beforeKeys = new Set(tagKeys(before));
	const copyKeys = new Set(tagKeys(copy));
	const added = copy.split(/[,\n]/).map((piece) => bareTag(piece.slice(0, overlayTokens(piece)[0]?.start))).filter((tag) => tag && !beforeKeys.has(tagKey(tag)));
	const removed = new Set([...beforeKeys].filter((key) => !copyKeys.has(key)));
	const kept = removed.size ? after.split("\n").map((line) => line.split(",").filter((piece) => !removed.has(tagKey(bareTag(piece)))).join(",").trim()).join("\n") : after;
	const addedNew = added.filter((tag) => !tagKeys(kept).includes(tagKey(tag)));
	return [kept.replace(/,\s*$/, ""), ...addedNew].filter(Boolean).join(", ");
}
function renameSpans(text, rename) {
	return [...overlaySpans(text), ...characterHeaders(text)].toSorted((first, second) => second.nameStart - first.nameStart).reduce((result, named) => {
		const name = rename(named.name);
		return name === void 0 ? result : result.slice(0, named.nameStart) + name + result.slice(named.nameEnd);
	}, text);
}
var withoutBlankEnd = (text) => text.replace(/\n\s*$/, "");
var closed = (marker, name, body) => `${marker} ${name}\n${body.trim()} ${marker}`;
function withOverlay(text, name, body, marker = "/o") {
	return [withoutBlankEnd(text), closed(marker, name, body)].filter((part) => part.trim()).join("\n\n");
}
// src/lib/prompt.ts
var LORA_TAG = /(<lora:[^<>\n]*>)/i;
var LORA_TAGS = new RegExp(LORA_TAG.source, "gi");
var LORA_PARTS = /^<lora:(.+?)(?::\s*(-?\d*\.?\d+)\s*)?>$/i;
var EMPHASIS = /(-?\d*\.?\d+::|::|[{}[\]])/;
var BRACKET_STEP = 1.05;
function parsePrompt(text) {
	const lines = [];
	const blocks = [];
	const emptyBlock = () => ({
		character: false,
		positive: "",
		undesired: "",
		ownPositive: "",
		ownUndesired: "",
		extrasPositive: "",
		extrasUndesired: "",
		overlay: null,
		characterOverlay: null,
		freeSlot: false,
		startLine: -1,
		endLine: -1,
		startsAtLineStart: false
	});
	let block = emptyBlock();
	let inUndesired = false;
	let inExtras = false;
	let disabled = false;
	let numericWeight = 1;
	let numericSet = false;
	let openBrackets = 0;
	let bracketWeight = 1;
	let characterCount = 0;
	const finishBlock = () => {
		if (block.positive.trim() || block.undesired.trim() || block.characterOverlay !== null || block.freeSlot) blocks.push(block);
		block = emptyBlock();
		inUndesired = inExtras = disabled = false;
		numericWeight = bracketWeight = 1;
		numericSet = false;
		openBrackets = 0;
	};
	let afterLora = false;
	const addContent = (content) => {
		if (disabled) return;
		if (afterLora && content.trim()) {
			content = content.replace(/^\s*,/, "");
			afterLora = false;
		}
		if (inUndesired) block.undesired += content;
		else block.positive += content;
		if (inExtras && inUndesired) block.extrasUndesired += content;
		else if (inExtras) block.extrasPositive += content;
		else if (inUndesired) block.ownUndesired += content;
		else block.ownPositive += content;
	};
	const spans = overlaySpans(text);
	const textLines = text.split("\n");
	let lineOffset = 0;
	for (const [lineIndex, line] of textLines.entries()) {
		const offset = lineOffset;
		lineOffset += line.length + 1;
		const segments = [];
		lines.push(segments);
		if (!line.trim()) {
			finishBlock();
			continue;
		}
		const startsLine = () => !segments.some((segment) => segment.text.trim() && !segment.text.startsWith("/o") && !segment.text.startsWith("/t"));
		const emit = (segmentText, kind) => {
			if (block.startLine === -1 && segmentText.trim()) {
				block.startLine = lineIndex;
				block.startsAtLineStart = startsLine();
				block.overlay = innermostSpan(spans, offset + line.length - line.trimStart().length)?.name ?? null;
			}
			if (segmentText.trim()) block.endLine = lineIndex;
			const weight = kind === "text" ? numericWeight * bracketWeight : 1;
			const emphasised = kind === "text" && (numericSet || openBrackets > 0);
			const characterNumber = block.character ? characterCount - 1 : null;
			const last = segments.at(-1);
			if (last && last.kind === kind && kind !== "lora" && last.disabled === disabled && last.weight === weight && last.emphasised === emphasised && last.characterNumber === characterNumber) last.text += segmentText;
			else segments.push({
				text: segmentText,
				kind,
				disabled,
				weight,
				emphasised,
				characterNumber
			});
		};
		const emitContent = (content) => {
			addContent(content);
			for (const part of content.split(EMPHASIS)) {
				if (!part) continue;
				if (!EMPHASIS.test(part)) {
					emit(part, "text");
					continue;
				}
				if (part === "{" || part === "]") bracketWeight *= BRACKET_STEP;
				else if (part === "}" || part === "[") bracketWeight /= BRACKET_STEP;
				if (part === "{" || part === "[") openBrackets++;
				else if (part === "}" || part === "]") openBrackets = Math.max(openBrackets - 1, 0);
				else {
					numericWeight = part === "::" ? 1 : Number(part.slice(0, -2));
					numericSet = part !== "::";
					openBrackets = 0;
					bracketWeight = 1;
				}
				emit(part, "emphasis");
			}
		};
		const readText = (part) => {
			for (const piece of part.split(LORA_TAG)) if (LORA_TAG.test(piece)) {
				emit(piece, "lora");
				afterLora = !disabled;
			} else readWords(piece);
		};
		const readWords = (part) => {
			for (const token of part.split(/(\s+|,)/)) {
				if (!token) continue;
				if (!token.trim()) {
					emit(token, "text");
					addContent(token);
				} else if (token === ",") emitContent(token);
				else if (token === "/") {
					emit(token, "marker");
					if (block.character) disabled = false;
					else finishBlock();
				} else {
					const run = token.match(MARKER_RUN)?.[0] ?? "";
					if (!run || run !== token && !run.endsWith("//")) {
						emitContent(token);
						continue;
					}
					for (const marker of run.match(MARKER)) if (marker === "/c" && !disabled) {
						if (block.positive.trim() || block.undesired.trim()) finishBlock();
						if (!block.character) {
							block.character = true;
							characterCount++;
						}
						emit(marker, "marker");
					} else {
						if (marker === "/u") inUndesired = true;
						else if (marker === "/x" && !block.character && !disabled && startsLine()) {
							finishBlock();
							block.character = true;
							block.freeSlot = true;
							characterCount++;
							inExtras = true;
						} else if (marker === "/x" && block.character) {
							inExtras = true;
							inUndesired = false;
							block.positive += "\n";
							block.undesired += "\n";
						} else if (marker === "//") disabled = true;
						emit(marker, "marker");
					}
					if (run !== token) emitContent(token.slice(run.length));
				}
			}
		};
		const characterOverlay = headerName(line);
		const isHeader = characterOverlay !== null;
		if (isHeader) {
			finishBlock();
			block.character = true;
			block.characterOverlay = characterOverlay;
			characterCount++;
			const markerEnd = line.indexOf("/co") + 3;
			emit(line.slice(0, markerEnd), "marker");
			segments.push({
				text: line.slice(markerEnd),
				kind: "marker",
				disabled: false,
				weight: 1,
				emphasised: false,
				characterNumber: characterCount - 1
			});
		}
		if (!isHeader && BARE_CHARACTER_OVERLAY.test(line)) {
			segments.push({
				text: line,
				kind: "marker",
				disabled: false,
				weight: 1,
				emphasised: false,
				characterNumber: null
			});
			if (block.character) finishBlock();
			continue;
		}
		const tokens = isHeader ? [] : overlayTokens(line);
		let read = 0;
		for (const token of tokens) {
			readText(line.slice(read, token.start));
			segments.push({
				text: line.slice(token.start, token.end),
				kind: "marker",
				disabled: false,
				weight: 1,
				emphasised: false,
				characterNumber: null
			});
			read = token.end;
			if (/[^\s,]$/.test(line.slice(0, token.start).trimEnd()) && /^\s*[^\s,]/.test(line.slice(read))) addContent(",");
		}
		if (!isHeader) readText(line.slice(read));
		if (afterLora) {
			if (inUndesired) block.undesired = block.undesired.replace(/,\s*$/, "");
			else block.positive = block.positive.replace(/,\s*$/, "");
			afterLora = false;
		}
		const sendsTags = segments.some((segment) => (segment.kind === "text" || segment.kind === "emphasis") && !segment.disabled && segment.text.trim());
		disabled = false;
		if (sendsTags) addContent("\n");
		const continues = isHeader ? CONTINUES_CHARACTER_OVERLAY : CONTINUES_CHARACTER;
		if (block.character && !continues.test(textLines[lineIndex + 1] ?? "")) finishBlock();
	}
	finishBlock();
	return {
		lines,
		blocks,
		spans
	};
}
function highlightLines(text, { lines, spans }, savedTags) {
	const textLines = text.split("\n");
	let lineStart = 0;
	return lines.map((segments, lineIndex) => {
		let offset = lineStart;
		lineStart += textLines[lineIndex].length + 1;
		return segments.map((segment) => {
			return {
				segment,
				parts: segment.text.split(/(,)/).map((piece) => {
					let ghost = false;
					if (segment.kind === "text" && piece !== "," && piece.trim()) {
						const span = innermostSpan(spans, offset);
						const key = tagKey(bareTag(piece));
						ghost = !!span && !!key && (savedTags.get(span.name)?.has(key) ?? false);
					}
					offset += piece.length;
					return {
						piece,
						ghost
					};
				})
			};
		});
	});
}
function blockEnds(text, { lines, spans }) {
	const lastLineOf = /* @__PURE__ */ new Map();
	for (const [lineIndex, segments] of lines.entries()) for (const { characterNumber } of segments) if (characterNumber !== null) lastLineOf.set(characterNumber, lineIndex);
	const ends = lines.map((segments, lineIndex) => {
		const characterNumber = segments.findLast((segment) => segment.characterNumber !== null)?.characterNumber ?? null;
		return characterNumber !== null && lastLineOf.get(characterNumber) === lineIndex ? [{
			marker: "/c",
			characterNumber
		}] : [];
	});
	for (const span of spans) {
		if (span.closed || !spanBody(text, span)) continue;
		ends[text.slice(0, span.end).split("\n").length - 1]?.push({
			marker: span.marker,
			characterNumber: null
		});
	}
	return ends;
}
var loraTag = (lora) => `<lora:${lora.name}:${lora.strength}>`;
function parseLoraTag(tag) {
	const match = tag.match(LORA_PARTS);
	const name = match?.[1].trim();
	return name ? {
		name,
		strength: match[2] ? Number(match[2]) : 1
	} : null;
}
function loraTagsIn(text) {
	const found = [];
	const textLines = text.split("\n");
	let lineStart = 0;
	for (const [lineIndex, segments] of parsePrompt(text).lines.entries()) {
		let offset = lineStart;
		for (const segment of segments) {
			const lora = segment.kind === "lora" && !segment.disabled ? parseLoraTag(segment.text) : null;
			if (lora) found.push({
				...lora,
				start: offset,
				end: offset + segment.text.length
			});
			offset += segment.text.length;
		}
		lineStart += textLines[lineIndex].length + 1;
	}
	return found;
}
function promptLoras(text) {
	const byName = /* @__PURE__ */ new Map();
	for (const { name, strength } of loraTagsIn(text)) if (!byName.has(name.toLowerCase())) byName.set(name.toLowerCase(), {
		name,
		strength
	});
	return [...byName.values()];
}
function withPromptLoras(text, loras) {
	const wanted = new Map(loras.map((lora) => [lora.name.toLowerCase(), lora]));
	const written = /* @__PURE__ */ new Set();
	const tags = loraTagsIn(text);
	let result = text;
	for (const tag of tags.toReversed()) {
		const key = tag.name.toLowerCase();
		const lora = wanted.get(key);
		if (lora && !tags.some((other) => other.start < tag.start && other.name.toLowerCase() === key)) {
			written.add(key);
			result = result.slice(0, tag.start) + loraTag(lora) + result.slice(tag.end);
			continue;
		}
		const rest = result.slice(tag.end);
		const after = rest.match(/^[ \t]*,[ \t]*/)?.[0].length ?? 0;
		const before = !after && /^[ \t]*(\n|$)/.test(rest) ? result.slice(0, tag.start).match(/,?[ \t]*$/)?.[0].length ?? 0 : 0;
		result = result.slice(0, tag.start - before) + result.slice(tag.end + after);
	}
	const added = loras.filter((lora) => !written.has(lora.name.toLowerCase())).map(loraTag);
	if (!added.length) return result;
	const trimmed = result.trimEnd();
	if (!trimmed) return added.join(", ");
	if (!!trimmed.slice(trimmed.lastIndexOf("\n") + 1).replace(LORA_TAGS, "").replace(/[\s,]/g, "")) return `${trimmed}\n${added.join(", ")}`;
	return trimmed + (trimmed.endsWith(",") ? " " : ", ") + added.join(", ");
}
function buildPromptFromBlocks(blocks) {
	const base = blocks.filter((block) => !block.character);
	const tags = (texts) => texts.map((text) => text.split("\n").flatMap((line) => {
		const lineTags = parseTags(line);
		return lineTags.length ? [formatTags(lineTags) + (line.trim().endsWith(",") ? "," : "")] : [];
	}).join("\n")).filter(Boolean).join("\n\n");
	return {
		base: tags(base.map((block) => block.positive)),
		undesired: tags(base.map((block) => block.undesired)),
		characters: blocks.filter((block) => block.character).map((block) => ({
			prompt: tags([block.positive]),
			undesired: tags([block.undesired])
		})).filter((character) => character.prompt || character.undesired),
		blocks: blocks.map((block) => block.positive.trim()).filter(Boolean)
	};
}
function buildPrompt(text) {
	return buildPromptFromBlocks(parsePrompt(text).blocks);
}
var ANIMA_RATINGS = {
	general: "safe",
	sensitive: "sensitive",
	questionable: "nsfw",
	explicit: "explicit"
};
function toAnimaText(text) {
	const renamed = text.replace(/[()]/g, "\\$&").replace(/(?<!\w)artist:\s*/g, "@").replace(/(?<!\w)rating:(general|sensitive|questionable|explicit)\b/g, (_, rating) => ANIMA_RATINGS[rating]);
	let numericWeight = 1;
	let bracketWeight = 1;
	let output = "";
	for (const part of renamed.split(EMPHASIS)) {
		if (!part) continue;
		if (EMPHASIS.test(part)) {
			if (part === "{" || part === "]") bracketWeight *= BRACKET_STEP;
			else if (part === "}" || part === "[") bracketWeight /= BRACKET_STEP;
			else {
				numericWeight = part === "::" ? 1 : Number(part.slice(0, -2));
				bracketWeight = 1;
			}
			continue;
		}
		const weight = Math.round(numericWeight * bracketWeight * 100) / 100;
		output += weight === 1 ? part : part.replace(/[^,\n]+/g, (piece) => piece.trim() ? piece.replace(piece.trim(), `(${piece.trim()}:${weight})`) : piece);
	}
	return output;
}
var ANIMA_GROUPS = [
	"quality",
	"count",
	"character",
	"series",
	"artist",
	"general"
];
var orderByGroup = (items, groupOf) => ANIMA_GROUPS.flatMap((group) => items.filter((item) => groupOf(item) === group));
var QUALITY_WORDS = /* @__PURE__ */ new Set([
	"masterpiece",
	"best quality",
	"amazing quality",
	"great quality",
	"high quality",
	"good quality",
	"normal quality",
	"low quality",
	"bad quality",
	"worst quality",
	"very aesthetic",
	"aesthetic",
	"displeasing",
	"very displeasing",
	"newest",
	"recent",
	"mid",
	"early",
	"old",
	"safe",
	"sensitive",
	"nsfw",
	"explicit"
]);
var isQualityWord = (key) => QUALITY_WORDS.has(key) || /^score \d+(\s*up)?$/.test(key) || /^year \d{4}$/.test(key);
var COUNT_TAG = /^(\d+\+?|multiple) ?(girl|boy|other)s?$/;
var pieceTag = (piece) => piece.replace(/^\((.*):-?[\d.]+\)$/, "$1").replace(/\\(.)/g, "$1");
function tagGroup(tag, category, isCharacter = false) {
	if (tag.startsWith("@")) return "artist";
	const key = tagKey(tag);
	if (isQualityWord(key) || category === "meta" || category === "rating") return "quality";
	if (COUNT_TAG.test(key)) return "count";
	if (isCharacter || category === "character") return "character";
	if (/\(series\)$/.test(key) || category === "copyright") return "series";
	if (category === "artist") return "artist";
	return "general";
}
function animaGroup(piece, characterKeys, categories) {
	const tag = pieceTag(piece);
	const key = tagKey(tag);
	return tagGroup(tag, categories.get(key), characterKeys.has(key));
}
function animaLookupTags(text) {
	const built = buildPrompt(text);
	return parseTags(joinTags(built.base, ...built.characters.map((character) => character.prompt))).map(plainTag).filter((tag) => {
		const key = tagKey(tag);
		return tag && !tag.startsWith("@") && !/^artist:/.test(key) && !isQualityWord(key) && !COUNT_TAG.test(key) && !/\(series\)$/.test(key);
	});
}
var plainTag = (tag) => tag.replace(/[{}[\]]|-?[\d.]+::|::/g, "").trim();
var GENDER_WORDS = /* @__PURE__ */ new Set([
	"girl",
	"boy",
	"other",
	"woman",
	"man",
	"female",
	"male",
	"1girl",
	"1boy",
	"1other"
]);
function characterName(tags, overlay, categories) {
	const categoryOf = (tag) => categories.get(tagKey(plainTag(tag)));
	return tags.find((tag) => categoryOf(tag) === "character") ?? tags.find((tag) => overlay !== null && tagKey(plainTag(tag)) === tagKey(overlay)) ?? tags.find((tag) => categoryOf(tag) === "artist" && !/^(@|artist:)/.test(plainTag(tag))) ?? null;
}
function buildAnimaPrompt(text, quality, ucPresetTags, categories = /* @__PURE__ */ new Map()) {
	const { blocks } = parsePrompt(text);
	const built = buildPromptFromBlocks(blocks);
	const characters = blocks.filter((block) => block.character && (block.positive.trim() || block.undesired.trim())).map((block) => {
		const tags = parseTags(block.positive).filter((tag) => !GENDER_WORDS.has(tagKey(plainTag(tag))));
		const name = characterName(tags, block.overlay, categories);
		return {
			name,
			traits: tags.filter((tag) => tag !== name)
		};
	});
	const names = characters.flatMap((character) => character.name ?? []);
	const characterKeys = new Set(names.map((name) => tagKey(pieceTag(toAnimaText(name)))));
	const baseText = blocks.filter((block) => !block.character).map((block) => block.positive.trim()).filter(Boolean).join("\n\n");
	const piecesOf = (line) => line.split(",").map((piece) => piece.trim()).filter(Boolean);
	const groupOf = (piece) => animaGroup(piece, characterKeys, categories);
	const keyOf = (piece) => tagKey(pieceTag(piece));
	const qualityPieces = piecesOf(toAnimaText(quality));
	const [firstLine = [], ...laterLines] = toAnimaText(baseText).split("\n").map(piecesOf);
	const inHeader = new Set([...qualityPieces, ...firstLine].map(keyOf));
	const takeIntoHeader = (piece) => !inHeader.has(keyOf(piece)) && !!inHeader.add(keyOf(piece));
	const later = laterLines.map((line) => {
		const movesUp = line.map((piece) => groupOf(piece) !== "general" && takeIntoHeader(piece));
		return {
			moved: line.filter((_, index) => movesUp[index]),
			stays: line.filter((_, index) => !movesUp[index])
		};
	});
	const namePieces = names.flatMap((name) => piecesOf(toAnimaText(name))).filter(takeIntoHeader);
	const header = orderByGroup([
		...qualityPieces,
		...firstLine,
		...later.flatMap((line) => line.moved),
		...namePieces
	], groupOf);
	const typedLines = baseText.split("\n");
	const comma = (index) => typedLines[index].trim().endsWith(",") ? "," : "";
	const body = later.map((line, index) => {
		const stays = line.stays.join(", ");
		return {
			text: stays && stays + comma(index + 1),
			blank: !typedLines[index + 1].trim()
		};
	});
	const baseLines = [header.join(", ") + (laterLines.length && header.length ? comma(0) : ""), ...body.filter((line) => line.text || line.blank).map((line) => line.text)].join("\n").replace(/\n{3,}/g, "\n\n").trim();
	const characterLines = characters.flatMap((character, index) => character.traits.length ? [toAnimaText(`${character.name ?? `character ${index + 1}`}: ${character.traits.join(", ")}`)] : []);
	const separator = characters.some((character) => character.name === null) ? "\n\n" : "\n";
	return {
		positive: [baseLines, characterLines.join(separator)].filter(Boolean).join("\n\n"),
		negative: toAnimaText(joinTags(ucPresetTags, built.undesired, ...built.characters.map((character) => character.undesired)))
	};
}
function buildTypedPrompt(text, quality, ucPresetTags) {
	const { blocks } = parsePrompt(text);
	const built = buildPromptFromBlocks(blocks);
	return {
		positive: toAnimaText([blocks.map((block) => block.positive.trim()).filter(Boolean).join("\n\n"), quality].filter(Boolean).join(", ")),
		negative: toAnimaText(joinTags(ucPresetTags, built.undesired, ...built.characters.map((character) => character.undesired)))
	};
}
var GENDER_WORD = {
	female: "girl",
	male: "boy",
	other: "other"
};
var GENDER_TAGS = {
	female: /* @__PURE__ */ new Set([
		"girl",
		"1girl",
		"woman",
		"female"
	]),
	male: /* @__PURE__ */ new Set([
		"boy",
		"1boy",
		"man",
		"male"
	]),
	other: /* @__PURE__ */ new Set(["other", "1other"])
};
var isGenderWord = (tag) => GENDER_WORDS.has(tagKey(plainTag(tag)));
function genderOf(tags) {
	const keys = tags.map(tagKey);
	const found = Object.keys(GENDER_TAGS).filter((gender) => keys.some((key) => GENDER_TAGS[gender].has(key)));
	return found.length === 1 ? found[0] : null;
}
function baseGender(blocks) {
	const words = blocks.filter((block) => !block.character).flatMap((block) => parseTags(block.positive)).flatMap((tag) => tagKey(tag).match(COUNT_TAG)?.[2] ?? []);
	if (words.length && words.every((word) => word === "girl")) return "female";
	if (words.length && words.every((word) => word === "boy")) return "male";
	if (words.length && words.every((word) => word === "other")) return "other";
	return null;
}
function partText(positive, undesired) {
	const wanted = formatTags(parseTags(positive));
	const unwanted = formatTags(parseTags(undesired));
	return [wanted, unwanted && `/u ${unwanted}`].filter(Boolean).join(" ");
}
var ownPositive = (block) => block.character ? block.ownPositive : block.positive;
var ownUndesired = (block) => block.character ? block.ownUndesired : block.undesired;
var characterBlockText = (block) => ["/c", partText(block.ownPositive, block.ownUndesired)].filter(Boolean).join(" ");
var extrasLine = (block) => `/x ${partText(block.extrasPositive, block.extrasUndesired)}`;
function characterTags(text) {
	const blocks = parsePrompt(text).blocks;
	return partText(formatTags([...blocks.flatMap((block) => parseTags(ownPositive(block))).filter((tag) => !isGenderWord(tag)), ...promptLoras(text).map(loraTag)]), blocks.map(ownUndesired).join(","));
}
var BARE_CHARACTER_OVERLAY = new RegExp(`^\\s*/co\\s*$`);
var STARTS_BLOCK = new RegExp(`^\\s*(?:${[
	"/o",
	"/c",
	"/u",
	"/"
].join("|")})`);
var countTag = (count, word) => count >= 6 ? `6+${word}s` : count === 1 ? `1${word}` : `${count}${word}s`;
function countTags(genders) {
	if (!genders.length || genders.includes(null)) return "";
	const count = (gender) => genders.filter((each) => each === gender).length;
	return [
		[count("female"), "girl"],
		[count("male"), "boy"],
		[count("other"), "other"]
	].flatMap(([number, word]) => number ? [countTag(number, word)] : []).join(", ");
}
var isCountTag = (tag) => COUNT_TAG.test(tagKey(plainTag(tag)));
var hasCountTag = (blocks) => blocks.some((block) => !block.character && parseTags(block.positive).some(isCountTag));
function withCountTags(text, count) {
	const lines = text.split("\n");
	const startsBlock = (line) => STARTS_BLOCK.test(line);
	let first = 0;
	while (first < lines.length - 1) {
		const tokens = overlayTokens(lines[first]);
		if (!(tokens.length === 1 && tokens[0].name !== null && tokens[0].end === lines[first].trimEnd().length)) break;
		first++;
	}
	if (!lines[first]?.trim() || startsBlock(lines[first])) return count ? `${count}\n\n${text.trimStart()}` : text;
	const cleared = [];
	for (let index = first; index < lines.length && lines[index].trim() && !startsBlock(lines[index]); index++) {
		lines[index] = lines[index].split(",").filter((piece) => !COUNT_TAG.test(tagKey(piece))).join(",").replace(/^\s*,\s*/, "");
		if (!lines[index].trim() && index > first) cleared.push(index);
	}
	lines[first] = [count, lines[first].trim()].filter(Boolean).join(", ");
	if (!lines[first]) cleared.unshift(first);
	for (let index = cleared.length - 1; index >= 0; index--) lines.splice(cleared[index], 1);
	if (first === 0 && !lines[0]?.trim()) while (lines.length && !lines[0].trim()) lines.shift();
	return lines.join("\n");
}
var isPlainPiece = (piece) => !!piece.trim() && !EMPHASIS.test(piece) && !/[/<>]/.test(piece);
var shuffleLookupTags = (text) => [...new Set(text.split(/[,\n]/).filter(isPlainPiece).map((piece) => piece.trim()))];
function shuffleTags(text, categories, random = Math.random) {
	let numericWeight = 1;
	let bracketWeight = 1;
	const movable = (piece) => isPlainPiece(piece) && categories.get(tagKey(piece)) === "tag" && !isCountTag(piece) && !isGenderWord(piece);
	return text.split("\n").map((line) => {
		const pieces = line.split(",");
		const groups = /* @__PURE__ */ new Map();
		let part = 0;
		let disabled = false;
		for (const [index, piece] of pieces.entries()) {
			if (piece.includes("//")) disabled = true;
			if (/\//.test(piece)) part++;
			const weight = numericWeight * bracketWeight;
			for (const emphasis of piece.match(new RegExp(EMPHASIS, "g")) ?? []) if (emphasis === "{" || emphasis === "]") bracketWeight *= BRACKET_STEP;
			else if (emphasis === "}" || emphasis === "[") bracketWeight /= BRACKET_STEP;
			else {
				numericWeight = emphasis === "::" ? 1 : Number(emphasis.slice(0, -2));
				bracketWeight = 1;
			}
			if (disabled || !movable(piece)) continue;
			const key = `${part} ${weight}`;
			groups.set(key, [...groups.get(key) ?? [], index]);
		}
		for (const indexes of groups.values()) {
			const tags = indexes.map((index) => pieces[index].trim());
			for (let last = tags.length - 1; last > 0; last--) {
				const swap = Math.floor(random() * (last + 1));
				[tags[last], tags[swap]] = [tags[swap], tags[last]];
			}
			indexes.forEach((index, order) => pieces[index] = pieces[index].replace(pieces[index].trim(), tags[order]));
		}
		return pieces.join(",");
	}).join("\n");
}
// src/lib/oldPromptSyntax.ts
var OLD_PLACEHOLDER = "<char>";
var PLACEHOLDER_BLOCK = new RegExp(`^(\\s*)/c\\s+${OLD_PLACEHOLDER}\\s*(?:/x(?=[\\s,]|$))?\\s*(.*)$`);
var BASE_PLACEHOLDER = new RegExp(`${OLD_PLACEHOLDER}\\s*,\\s*|\\s*,?\\s*${OLD_PLACEHOLDER}`, "g");
var hasOldPlaceholder = (text) => text.includes(OLD_PLACEHOLDER);
function fromPlaceholderTemplate(text) {
	return text.split("\n").flatMap((line) => {
		if (!line.includes(OLD_PLACEHOLDER)) return [line];
		const slot = line.match(PLACEHOLDER_BLOCK);
		if (slot) return [`${slot[1]}/x ${slot[2]}`.trimEnd()];
		const emptied = line.replace(BASE_PLACEHOLDER, "").trimEnd();
		return emptied.trim() ? [emptied] : [];
	}).join("\n");
}
var OLD_START = /(?<=^|[\s,])\/char(?=[\s,/]|$)/g;
var OLD_END = /(?<=^|[\s,])\/c(?=[\s,]|$)/;
var CLOSING_OVERLAYS = new RegExp(`^(?:\\s*/o(?=[\\s,]|$))+`);
function fromOldSyntax(text) {
	if (!OLD_START.test(text)) return text;
	OLD_START.lastIndex = 0;
	let result = "";
	let read = 0;
	for (const start of text.matchAll(OLD_START)) {
		if (start.index < read) continue;
		result += text.slice(read, start.index);
		const bodyStart = start.index + start[0].length;
		const end = text.slice(bodyStart).search(OLD_END);
		const bodyEnd = end === -1 ? text.length : bodyStart + end;
		const body = text.slice(bodyStart, bodyEnd).split("\n").map((line) => line.trim()).filter(Boolean).reduce((joined, line) => {
			if (!joined) return line;
			if (CONTINUES_CHARACTER.test(line)) return `${joined}\n${line}`;
			return `${joined}${joined.endsWith(",") ? " " : ", "}${line}`;
		}, "");
		result += ["/c", body].filter(Boolean).join(" ");
		if (end === -1) {
			read = text.length;
			break;
		}
		const afterEnd = bodyEnd + 2;
		const lineEnd = text.indexOf("\n", afterEnd);
		const rest = text.slice(afterEnd, lineEnd === -1 ? text.length : lineEnd);
		const closes = rest.match(CLOSING_OVERLAYS)?.[0] ?? "";
		result += closes;
		read = afterEnd + closes.length;
		const gap = rest.slice(closes.length).match(/^\s*,?\s*/)[0];
		if (rest.slice(closes.length + gap.length)) {
			result += "\n";
			read += gap.length;
		}
	}
	return result + text.slice(read);
}
// src/lib/comfy.ts
var ComfyError = class extends Error {};
var ComfyUnreachableError = class extends ComfyError {};
var MODEL_INPUTS = ["unet_name", "ckpt_name"];
var SOCKET_FALLBACK_POLL_MS = 2500;
var FINISH_POLL_MS = 150;
var ANIMA_WORKFLOW = {
	"1": {
		class_type: "PreviewImage",
		inputs: { images: ["8", 0] }
	},
	"8": {
		class_type: "VAEDecode",
		inputs: {
			samples: ["19", 0],
			vae: ["15", 0]
		}
	},
	"11": {
		class_type: "CLIPTextEncode",
		inputs: {
			text: "",
			clip: ["45", 0]
		}
	},
	"12": {
		class_type: "CLIPTextEncode",
		inputs: {
			text: "",
			clip: ["45", 0]
		}
	},
	"15": {
		class_type: "VAELoader",
		inputs: { vae_name: "qwen_image_vae.safetensors" }
	},
	"19": {
		class_type: "KSampler",
		inputs: {
			seed: 0,
			steps: 30,
			cfg: 4,
			sampler_name: "er_sde",
			scheduler: "simple",
			denoise: 1,
			model: ["44", 0],
			positive: ["11", 0],
			negative: ["12", 0],
			latent_image: ["28", 0]
		}
	},
	"28": {
		class_type: "EmptyLatentImage",
		inputs: {
			width: 1024,
			height: 1024,
			batch_size: 1
		}
	},
	"44": {
		class_type: "UNETLoader",
		inputs: {
			unet_name: "",
			weight_dtype: "default"
		}
	},
	"45": {
		class_type: "CLIPLoader",
		inputs: {
			clip_name: "qwen_3_06b_base.safetensors",
			type: "stable_diffusion",
			device: "default"
		}
	}
};
var SCORED_QUALITY = "masterpiece, best quality, score_7";
var SCORED_NEGATIVE = "worst quality, low quality, score_1, score_2, score_3, artist name, blurry, jpeg artifacts, chromatic aberration";
var ANIMA_FAMILIES = [
	{
		id: "anima-turbo",
		label: "Anima Turbo",
		steps: 8,
		cfg: 1,
		quality: SCORED_QUALITY,
		negative: SCORED_NEGATIVE
	},
	{
		id: "anima-aesthetic",
		label: "Anima Aesthetic",
		steps: 30,
		cfg: 4,
		quality: "masterpiece, best quality",
		negative: "worst quality, low quality, artist name, blurry, jpeg artifacts, chromatic aberration"
	},
	{
		id: "anima-base",
		label: "Anima Base",
		steps: 30,
		cfg: 4,
		quality: SCORED_QUALITY,
		negative: SCORED_NEGATIVE
	}
];
var ANIMA_FINETUNES = [{
	name: /ultrareal/i,
	quality: "",
	negative: "score_1, score_2, score_3, score_4",
	asTyped: true,
	promptTags: [
		...[
			"@smartphone_photo",
			"@compact_digital_photo",
			"@film_photo",
			"@vhs_screencap",
			"@dslr_photo"
		],
		...[
			"@available_light",
			"@direct_flash",
			"@candid_photo",
			"@posed_photo",
			"@mirror_reflection",
			"@underexposed",
			"@overexposed"
		],
		...["@sfw", "@nsfw"],
		...[
			"@1995",
			"@2000",
			"@2005",
			"@2010",
			"@2020",
			"@2025"
		],
		...[
			"score_6",
			"score_7",
			"score_8",
			"score_9"
		]
	],
	guide: {
		tips: [
			"Write camera and look tags, then a plain English description, then an era tag and a score. Avoid tag soup",
			"Camera: @smartphone_photo, @compact_digital_photo, @film_photo, @vhs_screencap, @dslr_photo",
			"Look: @available_light, @direct_flash, @candid_photo, @posed_photo, @mirror_reflection, @underexposed, @overexposed",
			"Always add @sfw or @nsfw",
			"Era: @1995, @2000, @2005, @2010, @2020, @2025",
			"score_8 or score_9 for clean detail. score_6 or score_7 with a phone or compact camera for a lo-fi look",
			"Pouting doesn't work well yet",
			"The prompt is sent as typed, nothing is reordered"
		],
		settings: ["The card gives no sampling settings, these are Anima Base's: 30 steps, CFG 4, er_sde with simple", "Negative: score_1 to score_4"],
		link: "https://huggingface.co/Danrisi/UltraReal_FineTune_Anima_base1_v3"
	}
}, {
	name: /realcosplay/i,
	cfg: 4.5,
	quality: "masterpiece, best quality, newest, high resolution",
	negative: "worst quality, low quality, lowres, signature, text, logo",
	guide: {
		tips: [
			"Danbooru tags and artists like Anima",
			"For more realism add photo (medium), weighted 0.5 to 3, like 1.5::photo (medium)::",
			"Use solo focus instead of solo, which pushes it toward 2D",
			"Don't repeat tags like shirt, red shirt"
		],
		settings: [
			"CFG 3 to 5, 4.5 for realistic",
			"Sampler: er_sde, euler SDE, heun or dpmpp_2m_sde",
			"Scheduler: beta or simple",
			"Quality: masterpiece, best quality, newest, high resolution",
			"Negative: worst quality, low quality, lowres, signature, text, logo"
		],
		link: "https://huggingface.co/Sennke/RealCosplayAnima_All-IN-ONE_FullFinetuned"
	}
}];
var comfyModel = (id) => animaModel(id);
var MODEL_FILE = /\.(safetensors|ckpt|pt|bin|gguf)$/i;
var OFFICIAL_FILE = /^(anima-(?:turbo|aesthetic|base))-v([\d.]+)\.safetensors$/;
var fileBaseName = (file) => file.split(/[\\/]/).at(-1);
var normalizePath = (file) => file.replace(/\\/g, "/").toLowerCase();
var officialMatch = (file) => fileBaseName(file).match(OFFICIAL_FILE);
function serverLabel(address) {
	try {
		return new URL(address.trim()).host;
	} catch {
		return address.trim();
	}
}
function normalizeServerAddress(raw) {
	const trimmed = raw.trim().replace(/\/+$/, "");
	if (!trimmed) return "";
	return /^[a-z]+:\/\//i.test(trimmed) ? trimmed : `http://${trimmed}`;
}
var FAMILY_DEFAULTS = {
	sampler: "er_sde",
	scheduler: "simple",
	asTyped: false,
	promptTags: []
};
function animaModel(id) {
	const named = ANIMA_FAMILIES.find((family) => family.id === id);
	if (named) return {
		...named,
		...FAMILY_DEFAULTS,
		architecture: "anima",
		family: named.id
	};
	if (!MODEL_FILE.test(id)) return void 0;
	const [turbo, aesthetic, base] = ANIMA_FAMILIES;
	const family = /turbo/i.test(id) ? turbo : /aesthetic/i.test(id) ? aesthetic : base;
	const { name: _, ...finetune } = ANIMA_FINETUNES.find((each) => each.name.test(fileBaseName(id))) ?? { name: null };
	return {
		...family,
		...FAMILY_DEFAULTS,
		...finetune,
		id,
		architecture: "anima",
		family: family.id,
		label: loraName(id)
	};
}
var newestOfficial = (family, installed) => installed.filter((file) => officialMatch(file)?.[1] === family).toSorted((first, second) => officialMatch(first)[2].localeCompare(officialMatch(second)[2], void 0, { numeric: true })).at(-1);
var samePath = (file, installed) => installed.includes(file) ? file : installed.find((each) => normalizePath(each) === normalizePath(file));
var sameName = (file, installed) => installed.find((each) => fileBaseName(each).toLowerCase() === fileBaseName(file).toLowerCase());
function modelFile(id, options) {
	const installed = options.models;
	if (ANIMA_FAMILIES.some((family) => family.id === id)) return newestOfficial(id, installed);
	const pathMatch = samePath(id, installed);
	if (pathMatch) return pathMatch;
	const family = officialMatch(id)?.[1];
	if (family) return newestOfficial(family, installed);
	return sameName(id, installed);
}
function matchLora(lora, installed) {
	if (!lora) return "";
	const fileMatch = samePath(lora, installed) ?? sameName(lora, installed);
	if (fileMatch) return fileMatch;
	const stem = loraName(fileBaseName(lora)).toLowerCase();
	return installed.find((file) => loraName(fileBaseName(file)).toLowerCase() === stem);
}
function modelIdOfFile(file, installed) {
	const family = officialMatch(file)?.[1];
	return family && (!installed.includes(file) || newestOfficial(family, installed) === file) ? family : file;
}
function animaChoices(installed) {
	const files = installed.filter((file) => /anima/i.test(file));
	if (!files.length) return ANIMA_FAMILIES.map(({ id, label }) => ({
		value: id,
		label
	}));
	return files.map((file) => {
		const id = modelIdOfFile(file, installed);
		const family = ANIMA_FAMILIES.find((each) => each.id === id);
		return {
			value: id,
			label: family ? `${family.label} v${officialMatch(file)[2]}` : loraName(file)
		};
	});
}
function workflowModel(workflow, installed) {
	const nodes = findNodes(workflow);
	const file = workflow[nodes.loader].inputs[nodes.modelInput];
	if (typeof file !== "string") return null;
	return modelIdOfFile(file, installed);
}
var ANIMA_SAMPLERS = {
	labels: {
		euler: "default",
		ddim: "",
		ipndm: "",
		deis: "",
		cfgpp_ud10_ab: "",
		uni_pc: "shadows+",
		uni_pc_bh2: "shadows+",
		res_multistep: "shadows+",
		dpm_2: "shadows+",
		gradient_estimation: "ai+",
		euler_cfg_pp: "ai+",
		heun: "ai+",
		heunpp2: "ai+",
		exp_heun_2_x0: "ai+",
		dpmpp_2m: "ai+",
		lms: "bad at 10 steps",
		ipndm_v: "bad at 10 steps",
		euler_ancestral: "varied",
		er_sde: "varied",
		euler_ancestral_cfg_pp: "varied",
		exp_heun_2_x0_sde: "varied+",
		seeds_2: "varied+",
		seeds_3: "varied+ ai+",
		sa_solver: "colors+",
		sa_solver_pece: "colors+",
		dpmpp_2m_sde: "varied++",
		dpmpp_2m_sde_gpu: "varied++",
		dpmpp_2m_sde_heun: "varied++",
		dpmpp_2m_sde_heun_gpu: "varied++",
		dpmpp_3m_sde: "varied++",
		dpmpp_3m_sde_gpu: "varied++ ai+",
		dpmpp_sde: "ai++",
		dpmpp_sde_gpu: "varied+",
		dpm_2_ancestral: "ai++",
		dpmpp_2s_ancestral: "ai++",
		lcm: "looks the best on turbo lora"
	},
	addsNoise: /* @__PURE__ */ new Set([
		"euler_ancestral",
		"euler_ancestral_cfg_pp",
		"er_sde",
		"exp_heun_2_x0_sde",
		"seeds_2",
		"seeds_3",
		"sa_solver",
		"sa_solver_pece",
		"dpmpp_sde",
		"dpmpp_sde_gpu",
		"dpmpp_2m_sde",
		"dpmpp_2m_sde_gpu",
		"dpmpp_2m_sde_heun",
		"dpmpp_2m_sde_heun_gpu",
		"dpmpp_3m_sde",
		"dpmpp_3m_sde_gpu",
		"dpm_2_ancestral",
		"dpmpp_2s_ancestral",
		"lcm"
	]),
	time: {
		sa_solver: 1.1,
		dpmpp_2m_sde: 1.2,
		dpmpp_2m_sde_heun: 1.2,
		dpmpp_3m_sde: 1.3,
		heun: 1.8,
		exp_heun_2_x0: 1.8,
		exp_heun_2_x0_sde: 1.8,
		dpm_2: 1.8,
		dpm_2_ancestral: 1.8,
		dpmpp_2s_ancestral: 1.8,
		dpmpp_sde_gpu: 1.8,
		seeds_2: 1.8,
		sa_solver_pece: 1.8,
		euler_cfg_pp: 1.9,
		euler_ancestral_cfg_pp: 1.9,
		dpmpp_sde: 2.2,
		heunpp2: 2.4,
		seeds_3: 2.5
	},
	hidden: /* @__PURE__ */ new Set([
		"ddpm",
		"res_multistep_ancestral",
		"dpmpp_2m_cfg_pp",
		"res_multistep_cfg_pp",
		"res_multistep_ancestral_cfg_pp",
		"gradient_estimation_cfg_pp",
		"dpmpp_2s_ancestral_cfg_pp",
		"dpm_fast",
		"dpm_adaptive"
	])
};
var ANIMA_SCHEDULERS = { labels: {
	simple: "default",
	sgm_uniform: "looks identical",
	beta: "looks identical",
	normal: "looks identical",
	linear_quadratic: "slight variation",
	kl_optimal: "slight variation",
	ddim_uniform: "very different",
	karras: "blurry at 10 steps",
	exponential: "blurry at 10 steps"
} };
function linkedNode(workflow, id, input) {
	const value = workflow[id].inputs[input];
	if (Array.isArray(value) && typeof value[0] === "string" && workflow[value[0]]) return value[0];
	throw new ComfyError(`Nothing is connected to the ${input} input of ${workflow[id].class_type}`);
}
function findNodes(workflow) {
	const samplers = Object.keys(workflow).filter((id) => workflow[id].class_type === "KSampler");
	if (samplers.length !== 1) throw new ComfyError(`The workflow needs exactly one KSampler node, it has ${samplers.length}`);
	const [sampler] = samplers;
	const textNode = (input) => {
		const id = linkedNode(workflow, sampler, input);
		if (typeof workflow[id].inputs.text !== "string") throw new ComfyError(`The KSampler ${input} input needs to come straight from a CLIP Text Encode node`);
		return id;
	};
	const hasSize = (id) => [
		"width",
		"height",
		"batch_size"
	].every((input) => typeof workflow[id].inputs[input] === "number");
	const linkedLatent = linkedNode(workflow, sampler, "latent_image");
	const latent = hasSize(linkedLatent) ? linkedLatent : Object.keys(workflow).find((id) => workflow[id].class_type === "EmptyLatentImage" && hasSize(id));
	if (!latent) throw new ComfyError("The KSampler latent_image input needs to come from an Empty Latent Image node");
	const visited = /* @__PURE__ */ new Set();
	let loader = linkedNode(workflow, sampler, "model");
	let modelInput = MODEL_INPUTS.find((input) => typeof workflow[loader].inputs[input] === "string");
	while (!modelInput) {
		if (visited.has(loader)) throw new ComfyError("Couldn't find the node that loads the model");
		visited.add(loader);
		loader = linkedNode(workflow, loader, "model");
		modelInput = MODEL_INPUTS.find((input) => typeof workflow[loader].inputs[input] === "string");
	}
	return {
		sampler,
		positive: textNode("positive"),
		negative: textNode("negative"),
		latent,
		loader,
		modelInput
	};
}
function applySettings(workflow, nodes, settings, text) {
	const applied = structuredClone(workflow);
	Object.assign(applied[nodes.loader].inputs, { [nodes.modelInput]: settings.model });
	Object.assign(applied[nodes.sampler].inputs, {
		seed: settings.seed,
		steps: settings.steps,
		cfg: settings.cfg,
		sampler_name: settings.sampler,
		scheduler: settings.scheduler,
		denoise: settings.denoise
	});
	Object.assign(applied[nodes.latent].inputs, {
		width: settings.size.width,
		height: settings.size.height,
		batch_size: settings.batchSize
	});
	applied[nodes.positive].inputs.text = text.positive;
	applied[nodes.negative].inputs.text = text.negative;
	return applied;
}
function comfyBase(address) {
	let base;
	try {
		base = new URL(address.trim());
	} catch {
		throw new ComfyError(`"${address}" isn't a valid ComfyUI address`);
	}
	if (!base.pathname.endsWith("/")) base.pathname += "/";
	return base;
}
var REQUEST_TIMEOUT_MS = 3e4;
async function comfyFetch(address, path, init = {}) {
	const base = comfyBase(address);
	const timeout = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
	const either = new AbortController();
	for (const source of init.signal ? [init.signal, timeout] : [timeout]) if (source.aborted) either.abort(source.reason);
	else source.addEventListener("abort", () => either.abort(source.reason), {
		once: true,
		signal: either.signal
	});
	const { signal } = either;
	try {
		return await fetch(new URL(path, base), {
			...init,
			signal,
			headers: {
				...init.headers,
				Origin: base.origin
			}
		});
	} catch (e) {
		throw new ComfyUnreachableError(`Couldn't reach ComfyUI at ${base.origin}`, { cause: e });
	}
}
var REACH_TIMEOUT_MS = 3e3;
async function comfyReachable(address) {
	try {
		return (await comfyFetch(address, "system_stats", { signal: AbortSignal.timeout(REACH_TIMEOUT_MS) })).ok;
	} catch {
		return false;
	}
}
async function readBody(read) {
	try {
		return await read;
	} catch (e) {
		throw new ComfyUnreachableError("Lost the connection to ComfyUI", { cause: e });
	}
}
async function readJson(response) {
	const text = await readBody(response.text());
	try {
		return JSON.parse(text);
	} catch {
		throw new ComfyError(`ComfyUI sent an unexpected response (${response.status})`);
	}
}
function executionError(entry) {
	for (const [type, data] of entry.status.messages) {
		if (type === "execution_error") return `${data.node_type}: ${data.exception_message}`;
		if (type === "execution_interrupted") return "The generation was interrupted in ComfyUI";
	}
	return "ComfyUI failed to run the workflow";
}
async function getJson(address, path) {
	const response = await comfyFetch(address, path);
	if (!response.ok) throw new ComfyError(`ComfyUI error ${response.status}`);
	return readJson(response);
}
async function waitForResult(address, promptId, waitForNextPoll) {
	for (;;) {
		const queue = await getJson(address, "queue");
		const entry = (await getJson(address, `history/${promptId}`))[promptId];
		if (entry?.status.status_str === "error") throw new ComfyError(executionError(entry));
		if (entry?.status.completed) return entry;
		const queued = [...queue.queue_running, ...queue.queue_pending].some(([, id]) => id === promptId);
		if (!entry && !queued) throw new ComfyError("ComfyUI dropped the generation, it may have restarted");
		await waitForNextPoll();
	}
}
function previewMime(bytes) {
	if (bytes[0] === 137 && bytes[1] === 80) return "image/png";
	if (bytes[0] === 255 && bytes[1] === 216) return "image/jpeg";
	return "image/webp";
}
function imageFromFrame(frame) {
	const bytes = Uint8Array.from(frame);
	const view = new DataView(bytes.buffer);
	const event = view.getUint32(0);
	if (event !== 1 && event !== 4) return null;
	return bytes.subarray(event === 1 ? 8 : 8 + view.getUint32(4));
}
var WEBSOCKET_OUTPUT = "SaveImageWebsocket";
var withWebsocketOutput = (workflow) => Object.fromEntries(Object.entries(workflow).map(([id, node]) => [id, node.class_type === "PreviewImage" ? {
	class_type: WEBSOCKET_OUTPUT,
	inputs: { images: node.inputs.images }
} : node]));
async function cancelJob(address, promptId) {
	const post = (path, body) => comfyFetch(address, path, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify(body)
	});
	await Promise.allSettled([post("queue", { delete: [promptId] }), post("interrupt", { prompt_id: promptId })]);
}
var STAGES = {
	UNETLoader: "Loading model",
	CheckpointLoaderSimple: "Loading model",
	CLIPLoader: "Loading text encoder",
	VAELoader: "Loading VAE",
	CLIPTextEncode: "Encoding prompt",
	EmptyLatentImage: "Preparing",
	LoraLoaderModelOnly: "Loading LoRA",
	LoadImage: "Loading image",
	VAEEncode: "Encoding image",
	AnimaIPAdapterLoader: "Loading IP-Adapter",
	AnimaIPAdapterApply: "Reading reference",
	KSampler: "Sampling",
	VAEDecode: "Decoding",
	SaveImageWebsocket: "Saving",
	SaveImage: "Saving"
};
async function watchProgress(address, workflow, clientId, listeners, onwake) {
	const url = comfyBase(address);
	url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
	url.pathname += "ws";
	url.searchParams.set("clientId", clientId);
	let socket;
	try {
		socket = await WebSocket.connect(url.toString());
	} catch (error) {
		if (!await comfyReachable(address)) throw new ComfyUnreachableError(`Couldn't reach ComfyUI at ${url.origin}`, { cause: error });
		throw new ComfyError("Couldn't connect to ComfyUI's websocket, the images are sent over it", { cause: error });
	}
	const images = [];
	let closed = false;
	let markFinished = () => {};
	const finished = new Promise((resolve) => markFinished = resolve);
	let skippedStalePreview = false;
	let runningNode = null;
	socket.addListener((message) => {
		if (message.type === "Text") {
			const event = JSON.parse(message.data);
			if (event.type === "progress") listeners.onprogress?.(event.data.value, event.data.max);
			if (event.type === "executing") runningNode = event.data.node ?? null;
			if (event.type === "executing" && event.data.node) {
				const nodeClass = workflow[event.data.node]?.class_type ?? event.data.node;
				listeners.onstage?.(STAGES[nodeClass] ?? nodeClass);
			}
			if (event.type === "execution_success" || event.type === "execution_error" || event.type === "execution_interrupted" || event.type === "executing" && !event.data.node) {
				markFinished();
				onwake();
			}
		} else if (message.type === "Close") {
			closed = true;
			markFinished();
			onwake();
		} else if (message.type === "Binary") {
			const image = imageFromFrame(message.data);
			if (!image) return;
			if (runningNode && workflow[runningNode]?.class_type === WEBSOCKET_OUTPUT) images.push({
				bytes: image.slice(),
				extension: previewMime(image).slice(6)
			});
			else if (listeners.onpreview) {
				if (skippedStalePreview) listeners.onpreview(new Blob([image], { type: previewMime(image) }), 0);
				skippedStalePreview = true;
			}
		}
	});
	return {
		socket,
		images,
		finished,
		isClosed: () => closed
	};
}
async function generateComfyImages(address, workflow, listeners = {}) {
	const clientId = crypto.randomUUID();
	let wake = null;
	let woken = false;
	let finishing = false;
	const triggerWake = () => {
		finishing = true;
		if (wake) {
			const resolve = wake;
			wake = null;
			resolve();
		} else woken = true;
	};
	const sent = withWebsocketOutput(workflow);
	let watch = null;
	const waitForNextPoll = () => {
		if (woken) {
			woken = false;
			return Promise.resolve();
		}
		return new Promise((resolve) => {
			const timer = setTimeout(() => {
				wake = null;
				resolve();
			}, finishing ? FINISH_POLL_MS : SOCKET_FALLBACK_POLL_MS);
			wake = () => {
				clearTimeout(timer);
				resolve();
			};
		});
	};
	listeners.onstage?.("Waiting in queue");
	let promptId = null;
	const cancel = () => promptId && cancelJob(address, promptId);
	listeners.signal?.addEventListener("abort", cancel);
	try {
		watch = await watchProgress(address, sent, clientId, listeners, triggerWake);
		const queued = await comfyFetch(address, "prompt", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({
				prompt: sent,
				client_id: clientId,
				extra_data: listeners.onpreview ? { preview_method: "auto" } : {}
			})
		});
		if (!queued.ok) {
			const body = await readJson(queued);
			const nodeErrors = Object.entries(body.node_errors ?? {}).flatMap(([id, node]) => node.errors.map((error) => `${sent[id]?.class_type ?? id}: ${error.message}${error.details ? ` (${error.details})` : ""}`));
			throw new ComfyError([body.error?.message ?? `ComfyUI error ${queued.status}`, ...nodeErrors].join("\n"));
		}
		promptId = (await readJson(queued)).prompt_id;
		if (listeners.signal?.aborted) cancel();
		const entry = await waitForResult(address, promptId, waitForNextPoll);
		await Promise.race([watch.finished, new Promise((resolve) => setTimeout(resolve, REQUEST_TIMEOUT_MS))]);
		return await downloadResult(address, entry, watch.images, watch.isClosed());
	} catch (error) {
		if (error instanceof ComfyError && !(error instanceof ComfyUnreachableError)) {
			const prefix = `[${serverLabel(address)}] `;
			if (!error.message.startsWith(prefix)) throw new ComfyError(`${prefix}${error.message}`, { cause: error });
		}
		throw error;
	} finally {
		listeners.signal?.removeEventListener("abort", cancel);
		watch?.socket.disconnect().catch(() => {});
	}
}
async function downloadResult(address, entry, socketImages, socketClosed) {
	const images = Object.values(entry.outputs).flatMap((output) => output.images ?? []);
	const outputs = images.filter((image) => image.type === "output");
	if (!outputs.length && socketImages.length) return socketImages;
	const saved = outputs.length ? outputs : images;
	if (!saved.length) throw new ComfyError(socketClosed ? "Lost the websocket connection to ComfyUI before the images arrived" : "The workflow finished without making any images");
	return Promise.all(saved.map(async (image) => {
		const response = await comfyFetch(address, `view?${new URLSearchParams({
			filename: image.filename,
			subfolder: image.subfolder,
			type: image.type
		})}`);
		if (!response.ok) throw new ComfyError(`Couldn't download ${image.filename} from ComfyUI (${response.status})`);
		return {
			bytes: new Uint8Array(await readBody(response.arrayBuffer())),
			extension: image.filename.slice(image.filename.lastIndexOf(".") + 1)
		};
	}));
}
function comboOptions(info, nodeClass, input) {
	const spec = info[nodeClass]?.input.required[input];
	if (Array.isArray(spec?.[0])) return spec[0];
	const config = spec?.[1];
	if (spec?.[0] === "COMBO" && typeof config === "object" && config !== null && "options" in config && Array.isArray(config.options)) return config.options;
	throw new ComfyError(`ComfyUI didn't list the options for ${nodeClass} ${input}`);
}
async function getComfyOptions(address, workflow, nodes) {
	const loaderClass = workflow[nodes.loader].class_type;
	const [samplerInfo, loaderInfo, loraInfo, ipAdapterInfo] = await Promise.all([
		getJson(address, "object_info/KSampler"),
		getJson(address, `object_info/${encodeURIComponent(loaderClass)}`),
		getJson(address, "object_info/LoraLoaderModelOnly"),
		getJson(address, `object_info/${IP_ADAPTER_LOADER}`)
	]);
	return {
		models: comboOptions(loaderInfo, loaderClass, nodes.modelInput),
		samplers: comboOptions(samplerInfo, "KSampler", "sampler_name"),
		schedulers: comboOptions(samplerInfo, "KSampler", "scheduler"),
		loras: comboOptions(loraInfo, "LoraLoaderModelOnly", "lora_name"),
		ipAdapters: ipAdapterInfo[IP_ADAPTER_LOADER] ? comboOptions(ipAdapterInfo, IP_ADAPTER_LOADER, "ip_adapter_name") : []
	};
}
async function uploadComfyImage(address, name, bytes) {
	const form = new FormData();
	form.append("image", new Blob([bytes]), name);
	form.append("overwrite", "true");
	const response = await comfyFetch(address, "upload/image", {
		method: "POST",
		body: form
	});
	if (!response.ok) throw new ComfyError(`ComfyUI didn't take the image (error ${response.status})`);
	const uploaded = await readJson(response);
	return uploaded.subfolder ? `${uploaded.subfolder}/${uploaded.name}` : uploaded.name;
}
function withBaseImage(workflow, nodes, image, denoise) {
	const withImage = structuredClone(workflow);
	const latent = withImage[nodes.latent].inputs;
	const vae = Object.values(withImage).find((node) => node.class_type === "VAEDecode")?.inputs.vae;
	if (!vae) throw new ComfyError("The workflow needs a VAE Decode node to start from an image");
	withImage.baseImage = {
		class_type: "LoadImage",
		inputs: { image }
	};
	withImage.baseImageScaled = {
		class_type: "ImageScale",
		inputs: {
			image: ["baseImage", 0],
			upscale_method: "lanczos",
			width: latent.width,
			height: latent.height,
			crop: "center"
		}
	};
	withImage.baseLatent = {
		class_type: "VAEEncode",
		inputs: {
			pixels: ["baseImageScaled", 0],
			vae
		}
	};
	withImage.baseLatentBatch = {
		class_type: "RepeatLatentBatch",
		inputs: {
			samples: ["baseLatent", 0],
			amount: latent.batch_size
		}
	};
	Object.assign(withImage[nodes.sampler].inputs, {
		latent_image: ["baseLatentBatch", 0],
		denoise
	});
	return withImage;
}
var IP_ADAPTER_LOADER = "AnimaIPAdapterLoader";
function withReferenceImage(workflow, nodes, reference) {
	const withReference = structuredClone(workflow);
	withReference.referenceAdapter = {
		class_type: IP_ADAPTER_LOADER,
		inputs: {
			ip_adapter_name: reference.ipAdapter,
			auto_download: true
		}
	};
	withReference.referenceImage = {
		class_type: "LoadImage",
		inputs: { image: reference.image }
	};
	withReference.referenceApply = {
		class_type: "AnimaIPAdapterApply",
		inputs: {
			model: withReference[nodes.sampler].inputs.model,
			ip_adapter: ["referenceAdapter", 0],
			ref_image: ["referenceImage", 0],
			strength: reference.strength,
			ref_image_size: 512,
			siglip_layer: -1,
			ip_cfg_scale: 4,
			ip_cfg_separate: false,
			gray_null: false,
			use_lora: true
		}
	};
	withReference[nodes.sampler].inputs.model = ["referenceApply", 0];
	return withReference;
}
var loraName = (file) => file.replace(/\.(safetensors|ckpt|pt|bin)$/i, "");
function addLoras(workflow, nodes, loras) {
	const withLoras = structuredClone(workflow);
	let model = withLoras[nodes.sampler].inputs.model;
	loras.forEach((lora, index) => {
		const id = `lora${index}`;
		withLoras[id] = {
			class_type: "LoraLoaderModelOnly",
			inputs: {
				lora_name: lora.file,
				strength_model: lora.strength,
				model
			}
		};
		model = [id, 0];
	});
	withLoras[nodes.sampler].inputs.model = model;
	return withLoras;
}
function addEasyCache(workflow, nodes, cache) {
	const withCache = structuredClone(workflow);
	withCache.easyCache = {
		class_type: "EasyCache",
		inputs: {
			model: withCache[nodes.sampler].inputs.model,
			reuse_threshold: cache.reuseThreshold,
			start_percent: cache.startPercent,
			end_percent: cache.endPercent,
			verbose: false
		}
	};
	withCache[nodes.sampler].inputs.model = ["easyCache", 0];
	return withCache;
}
// src/lib/state/persisted.svelte.ts
async function persisted(file, defaults) {
	const store = await load(file, { autoSave: 100 });
	const state = {
		...structuredClone(defaults),
		...Object.fromEntries(await store.entries())
	};
	new Map(Object.entries(snapshot(state)).map(([key, value]) => [key, JSON.stringify(value)]));
	return state;
}
// src/lib/state/settings.svelte.ts
var RELATED_TAG_SORTS = [
	{
		value: "balance",
		label: "Typical (balance)"
	},
	{
		value: "focus",
		label: "Focused (focus)"
	},
	{
		value: "novelty",
		label: "Exploratory (novelty)"
	},
	{
		value: "common",
		label: "Common"
	},
	{
		value: "coverage",
		label: "Coverage"
	},
	{
		value: "overlap",
		label: "Overlap"
	},
	{
		value: "affinity",
		label: "Affinity"
	},
	{
		value: "conflict",
		label: "Conflict"
	},
	{
		value: "utility",
		label: "Utility"
	}
];
var TIPO_FILES = [{
	value: "q8_0",
	label: "TIPO v2.1 · 8-bit",
	hint: "1.07 GB, best"
}, {
	value: "q4_0",
	label: "TIPO v2.1 · 4-bit",
	hint: "556 MB, smaller download"
}];
var settings = await persisted("settings.json", {
	apiKey: null,
	historyOpen: true,
	sidebarWidth: 384,
	sidebarCollapsed: false,
	overlayListHeight: 192,
	streamGeneration: true,
	blurStreamed: true,
	scrollWhenFinished: true,
	relatedTagSort: "balance",
	comfyAddress: "http://127.0.0.1:8188",
	comfyAddresses: null,
	promptBlacklist: [],
	tipoFile: "q8_0",
	checkForUpdates: true,
	syncEnabled: false,
	syncAutoImport: false,
	customPresets: {
		novelai: {
			quality: [],
			uc: []
		},
		comfyui: {
			quality: [],
			uc: []
		}
	}
});
var blacklistKeys = derived(() => new Set(settings.promptBlacklist.map(tagKey)));
if (settings.comfyAddresses === null) {
	const legacy = settings.comfyAddress.trim();
	settings.comfyAddresses = legacy ? [legacy] : [];
}
var comfyAddresses = () => (settings.comfyAddresses ?? []).map((address) => address.trim()).filter(Boolean);
var isBlacklisted = (value) => blacklistKeys().has(tagKey(value));
// src/lib/presets.ts
var NOVELAI_QUALITY_TAGS = "very aesthetic, amazing quality, no text";
var qualityTags = (model) => comfyModel(model)?.quality ?? NOVELAI_QUALITY_TAGS;
var HEAVY_V45_V5 = "lowres, artistic error, film grain, scan artifacts, worst quality, bad quality, jpeg artifacts, very displeasing, chromatic aberration, dithering, halftone, screentone, multiple views, logo, too many watermarks, negative space, blank page";
var FURRY_FOCUS = "{worst quality}, distracting watermark, unfinished, bad quality, {widescreen}, upscale, {sequence}, {{grandfathered content}}, blurred foreground, chromatic aberration, sketch, everyone, [sketch background], simple, [flat colors], ych (character), outline, multiple scenes, [[horror (theme)]], comic";
var HUMAN_FOCUS = `${HEAVY_V45_V5}, @_@, mismatched pupils, glowing eyes, bad anatomy`;
var V5 = [
	{
		id: "heavy",
		label: "Heavy",
		tags: HEAVY_V45_V5
	},
	{
		id: "light",
		label: "Light",
		tags: "lowres, bad hands, bad anatomy, artistic error, sepia, white haze, worst quality, very displeasing, jpeg artifacts, 0::ai-generated::"
	},
	{
		id: "furryFocus",
		label: "Furry Focus",
		tags: FURRY_FOCUS
	},
	{
		id: "humanFocus",
		label: "Human Focus",
		tags: HUMAN_FOCUS
	},
	{
		id: "none",
		label: "None",
		tags: ""
	}
];
var UC_PRESETS = {
	"nai-diffusion-5-full": V5,
	"nai-diffusion-5-curated": V5,
	"nai-diffusion-4-5-full": [
		{
			id: "heavy",
			label: "Heavy",
			tags: HEAVY_V45_V5
		},
		{
			id: "light",
			label: "Light",
			tags: "lowres, artistic error, scan artifacts, worst quality, bad quality, jpeg artifacts, multiple views, very displeasing, too many watermarks, negative space, blank page"
		},
		{
			id: "furryFocus",
			label: "Furry Focus",
			tags: FURRY_FOCUS
		},
		{
			id: "humanFocus",
			label: "Human Focus",
			tags: HUMAN_FOCUS
		},
		{
			id: "none",
			label: "None",
			tags: ""
		}
	],
	"nai-diffusion-4-5-curated": [
		{
			id: "heavy",
			label: "Heavy",
			tags: "blurry, lowres, upscaled, artistic error, film grain, scan artifacts, worst quality, bad quality, jpeg artifacts, very displeasing, chromatic aberration, halftone, multiple views, logo, too many watermarks, negative space, blank page"
		},
		{
			id: "light",
			label: "Light",
			tags: "blurry, lowres, upscaled, artistic error, scan artifacts, jpeg artifacts, logo, too many watermarks, negative space, blank page"
		},
		{
			id: "humanFocus",
			label: "Human Focus",
			tags: "blurry, lowres, upscaled, artistic error, film grain, scan artifacts, bad anatomy, bad hands, worst quality, bad quality, jpeg artifacts, very displeasing, chromatic aberration, halftone, multiple views, logo, too many watermarks, @_@, mismatched pupils, glowing eyes, negative space, blank page"
		},
		{
			id: "none",
			label: "None",
			tags: ""
		}
	]
};
var customPresets = (model, kind) => settings.customPresets[comfyModel(model) ? "comfyui" : "novelai"][kind].map((tags) => ({
	id: `custom:${tags}`,
	label: tags,
	tags
}));
var qualityPresets = (model) => {
	const tags = qualityTags(model);
	return [
		...tags ? [{
			id: "standard",
			label: "Standard",
			tags
		}] : [],
		{
			id: "none",
			label: "None",
			tags: ""
		},
		...customPresets(model, "quality")
	];
};
var ucPresets = (model) => {
	const comfy = comfyModel(model);
	return [...comfy ? [{
		id: "recommended",
		label: "Recommended",
		tags: comfy.negative
	}, {
		id: "none",
		label: "None",
		tags: ""
	}] : UC_PRESETS[model] ?? [], ...customPresets(model, "uc")];
};
var findPreset = (presets, id) => presets.find((preset) => preset.id === id) ?? presets[0];
var RESOLUTIONS = {
	Small: {
		portrait: {
			width: 512,
			height: 768
		},
		landscape: {
			width: 768,
			height: 512
		},
		square: {
			width: 640,
			height: 640
		}
	},
	Normal: {
		portrait: {
			width: 832,
			height: 1216
		},
		landscape: {
			width: 1216,
			height: 832
		},
		square: {
			width: 1024,
			height: 1024
		}
	},
	Large: {
		portrait: {
			width: 1024,
			height: 1536
		},
		landscape: {
			width: 1536,
			height: 1024
		},
		square: {
			width: 1472,
			height: 1472
		}
	},
	Wallpaper: {
		portrait: {
			width: 1088,
			height: 1920
		},
		landscape: {
			width: 1920,
			height: 1088
		}
	}
};
function maxSamples(width, height, comfy) {
	if (comfy) return 8;
	return width * height <= 409600 ? 6 : 4;
}
// src/lib/state/generate.svelte.ts
var EASY_CACHE_DEFAULTS = {
	enabled: false,
	reuseThreshold: .2,
	startPercent: .15,
	endPercent: .95
};
function withLoraList(saved) {
	const { lora, loraStrength, ...rest } = saved;
	return {
		...rest,
		loras: lora ? [{
			file: lora,
			strength: loraStrength ?? 1
		}] : [...saved.loras ?? []]
	};
}
var isTurboModel = (model) => animaModel(model)?.family === "anima-turbo";
var isTurboLora = (file) => /turbo/i.test(file);
var hasTurboLora = (loras) => loras.some((lora) => isTurboLora(lora.file));
var isTurbo = (model, loras) => isTurboModel(model) || hasTurboLora(loras);
var comfyBucket = (model, loras) => isTurbo(model, loras) ? "turbo" : "normal";
var resolveComfyLoras = (model, loras) => isTurboModel(model) ? loras.filter((lora) => !isTurboLora(lora.file)) : [...loras];
function modelDefaults(model, loras = []) {
	const anima = animaModel(model);
	if (anima) {
		const turbo = hasTurboLora(loras);
		const presets = loras.length || isTurbo(model, loras) ? "none" : null;
		return {
			params: {
				steps: turbo ? 8 : anima.steps,
				scale: turbo ? 1 : anima.cfg,
				seed: null,
				sampler: turbo ? "euler" : anima.sampler,
				cfg_rescale: 0,
				scheduler: anima.scheduler,
				easyCache: { ...EASY_CACHE_DEFAULTS }
			},
			quality: presets ?? "standard",
			ucPreset: presets ?? "recommended"
		};
	}
	return {
		params: {
			steps: 23,
			scale: 7,
			seed: null,
			sampler: "k_euler_ancestral",
			cfg_rescale: 0,
			scheduler: "simple",
			easyCache: { ...EASY_CACHE_DEFAULTS }
		},
		quality: "standard",
		ucPreset: "heavy"
	};
}
var generationSettings = await persisted("generation.json", {
	model: "nai-diffusion-5-full",
	effort: "high",
	mode: "anime",
	quality: "standard",
	ucPreset: "heavy",
	size: {
		width: 832,
		height: 1216
	},
	samples: 1,
	params: modelDefaults("nai-diffusion-5-full").params,
	loras: [],
	shuffleTags: false
});
var legacySettings = generationSettings;
if (legacySettings.lora) {
	generationSettings.loras = withLoraList(legacySettings).loras;
	legacySettings.lora = "";
}
var withDefaultParams = (model, params) => ({
	...modelDefaults(model).params,
	...params
});
generationSettings.params = withDefaultParams(generationSettings.model, generationSettings.params);
var savedModelSettings = await persisted("model-settings.json", {
	byModel: {},
	comfy: null,
	comfySteps: {
		turbo: 8,
		normal: 30
	},
	comfyScale: {
		turbo: 1,
		normal: null
	},
	loraStrengths: {},
	loraAliases: {},
	loraLastUsed: {},
	loraFirstSeen: {}
});
if (savedModelSettings.comfy) savedModelSettings.comfy = withLoraList(savedModelSettings.comfy);
var loraStrengths = savedModelSettings.loraStrengths;
var loraAliases = savedModelSettings.loraAliases;
var loraLastUsed = savedModelSettings.loraLastUsed;
var loraFirstSeen = savedModelSettings.loraFirstSeen;
function savedPerModelSettings(model) {
	const defaults = modelDefaults(model);
	const saved = savedModelSettings.byModel[model];
	if (!saved) return defaults;
	return {
		params: {
			...defaults.params,
			...saved.params
		},
		quality: saved.quality ?? defaults.quality,
		ucPreset: saved.ucPreset
	};
}
function comfyStateFor(model, base, nextLoras) {
	const loras = nextLoras ? [...nextLoras] : resolveComfyLoras(model, base.loras);
	const bucket = comfyBucket(model, loras);
	const steps = savedModelSettings.comfySteps[bucket];
	const scale = savedModelSettings.comfyScale[bucket] ?? modelDefaults(model).params.scale;
	return {
		...base,
		loras,
		params: {
			...base.params,
			steps,
			scale
		}
	};
}
function saveBucket(model, loras, params) {
	const bucket = comfyBucket(model, loras);
	savedModelSettings.comfySteps[bucket] = params.steps;
	savedModelSettings.comfyScale[bucket] = params.scale;
}
function savedComfyState(model) {
	return comfyStateFor(model, savedModelSettings.comfy ? {
		...savedModelSettings.comfy,
		params: withDefaultParams(model, savedModelSettings.comfy.params)
	} : {
		...modelDefaults(model),
		loras: []
	});
}
function saveCurrent() {
	const snapshot = generationSettings;
	if (animaModel(snapshot.model)) {
		saveBucket(snapshot.model, snapshot.loras, snapshot.params);
		savedModelSettings.comfy = {
			params: snapshot.params,
			quality: snapshot.quality,
			ucPreset: snapshot.ucPreset,
			loras: snapshot.loras
		};
		return;
	}
	savedModelSettings.byModel[snapshot.model] = {
		params: snapshot.params,
		quality: snapshot.quality,
		ucPreset: snapshot.ucPreset
	};
}
function switchModel(model) {
	if (model === generationSettings.model) return;
	saveCurrent();
	const { width, height } = generationSettings.size;
	generationSettings.samples = Math.min(generationSettings.samples, maxSamples(width, height, !!animaModel(model)));
	if (animaModel(model)) {
		const next = animaModel(generationSettings.model) ? comfyStateFor(model, snapshot(generationSettings)) : savedComfyState(model);
		Object.assign(generationSettings, {
			model,
			...next
		});
		return;
	}
	Object.assign(generationSettings, {
		model,
		loras: [],
		...savedPerModelSettings(model)
	});
}
function switchLoras(loras) {
	if (!animaModel(generationSettings.model)) return;
	saveCurrent();
	Object.assign(generationSettings, comfyStateFor(generationSettings.model, snapshot(generationSettings), loras));
}
function resetModelSettings() {
	const { params, quality, ucPreset } = modelDefaults(generationSettings.model, generationSettings.loras);
	Object.assign(generationSettings, {
		params: {
			...params,
			seed: generationSettings.params.seed
		},
		quality,
		ucPreset
	});
}
var sameLoras = (first, second) => first.length === second.length && first.every((lora, index) => lora.file === second[index].file && lora.strength === second[index].strength);
function setupFor(model, loras, current) {
	const active = current ?? snapshot(generationSettings);
	const { effort, mode } = active;
	if (model === active.model && (loras === void 0 || sameLoras(loras, active.loras))) {
		const { params, quality, ucPreset } = active;
		return {
			model,
			effort,
			mode,
			params,
			quality,
			ucPreset,
			loras: [...active.loras]
		};
	}
	if (animaModel(model)) {
		if (animaModel(active.model)) {
			saveBucket(active.model, active.loras, active.params);
			return {
				model,
				effort,
				mode,
				...comfyStateFor(model, active, loras)
			};
		}
		return {
			model,
			effort,
			mode,
			...comfyStateFor(model, savedComfyState(model), loras)
		};
	}
	return {
		model,
		effort,
		mode,
		...savedPerModelSettings(model),
		loras: []
	};
}
var prompt = await persisted("prompt.json", { text: "" });
prompt.text = fromOldSyntax(prompt.text);
// src/lib/state/overlays.svelte.ts
var overlayStore = await persisted("overlays.json", {
	overlays: [],
	removedIds: []
});
var withNewSyntax = (overlays) => overlays.map((overlay) => {
	const text = fromOldSyntax(overlay.text);
	if (overlay.kind) return {
		...overlay,
		text
	};
	if (overlay.gender) return {
		...overlay,
		kind: "character",
		text: characterTags(text)
	};
	if (hasOldPlaceholder(text)) return {
		...overlay,
		kind: "template",
		text: fromPlaceholderTemplate(text),
		gender: null
	};
	return {
		...overlay,
		kind: "tags",
		text,
		gender: null
	};
});
overlayStore.overlays = withNewSyntax(overlayStore.overlays).map((overlay) => ({
	...overlay,
	id: overlay.id ?? crypto.randomUUID(),
	lastUsed: overlay.lastUsed ?? 0
}));
var byName = (name) => overlayStore.overlays.find((overlay) => overlay.name === name);
var toStored = (text) => renameSpans(text, (name) => byName(name) ? `@${byName(name).id}` : void 0);
var fromStored = (text) => renameSpans(text, (name) => overlayStore.overlays.find((overlay) => `@${overlay.id}` === name)?.name);
var characterNamed = (name) => {
	const overlay = byName(name);
	return overlay?.kind === "character" ? overlay : void 0;
};
function uniqueName(name) {
	const taken = new Set(overlayStore.overlays.map((overlay) => overlay.name));
	let unique = name;
	for (let number = 2; taken.has(unique); number++) unique = `${name} ${number}`;
	return unique;
}
function addOverlay(name, text, kind, gender = null) {
	const overlay = {
		id: crypto.randomUUID(),
		name: uniqueName(name),
		text,
		kind,
		gender: kind === "character" ? gender : null,
		lastUsed: Date.now()
	};
	overlayStore.overlays.push(overlay);
	return overlay;
}
function addChunkOverlays(chunks) {
	for (const chunk of chunks) {
		const text = chunk.trim().replace(/\n\s*\n/g, "\n");
		if (!text || overlayStore.overlays.some((overlay) => overlay.text === text)) continue;
		addOverlay("Unnamed", text, "tags");
	}
}
function setOverlayText(overlay, text, updated = /* @__PURE__ */ new Set()) {
	const before = overlay.text;
	overlay.text = text;
	overlay.lastUsed = Date.now();
	updated.add(overlay.id);
	for (const parent of overlayStore.overlays) {
		if (updated.has(parent.id)) continue;
		const merged = overlaySpans(parent.text).filter((span) => span.name === `@${overlay.id}`).reduceRight((result, span) => {
			const copy = mergeOverlayChange(spanBody(result, span), before, text);
			return `${result.slice(0, span.nameEnd)}\n${copy}${span.closed ? " " : ""}${result.slice(span.bodyEnd)}`;
		}, parent.text);
		if (merged !== parent.text) setOverlayText(parent, merged, updated);
	}
}
function overlayTags(overlay) {
	return tagKeys(fromStored(overlay.text));
}
var CHARACTER_LINE = new RegExp(`^\\s*/c(?=[\\s,]|$)`);
function characterLines(lines, header) {
	const typedLine = CHARACTER_LINE.test(lines[header + 1] ?? "") ? header + 1 : null;
	let end = (typedLine ?? header) + 1;
	while (end < lines.length && CONTINUES_CHARACTER.test(lines[end])) end++;
	return {
		typedLine,
		typed: typedLine === null ? "" : lines[typedLine].replace(CHARACTER_LINE, "").trim(),
		partsEnd: (typedLine ?? header) + 1,
		end
	};
}
function withSavedCharacterTags(text) {
	const lines = text.split("\n");
	for (const header of characterHeaders(text).toReversed()) {
		const overlay = characterNamed(header.name);
		if (!overlay) continue;
		const saved = fromStored(overlay.text);
		const { typedLine, typed } = characterLines(lines, header.line);
		if (tagKeys(typed).some((key) => tagKeys(saved).includes(key))) continue;
		const merged = characterTags(`/c ${saved}\n/c ${typed}`);
		if (typedLine === null) lines.splice(header.line + 1, 0, `/c ${merged}`);
		else lines[typedLine] = `${lines[typedLine].match(/^\s*/)[0]}/c ${merged}`;
	}
	return lines.join("\n");
}
function characterCount(text, blocks = parsePrompt(text).blocks) {
	if (hasCountTag(blocks)) return "";
	return countTags(blocks.filter((block) => block.character && (block.characterOverlay !== null || block.positive.trim() || block.undesired.trim())).map((block) => block.characterOverlay !== null ? characterNamed(block.characterOverlay)?.gender ?? null : genderOf(parseTags(block.positive))));
}
function expandOverlays(text) {
	const count = characterCount(text);
	const lines = text.split("\n");
	for (const header of characterHeaders(text).toReversed()) {
		const overlay = characterNamed(header.name);
		const { typedLine, typed } = characterLines(lines, header.line);
		const word = overlay?.gender ? GENDER_WORD[overlay.gender] : "";
		lines.splice(header.line, (typedLine ?? header.line) - header.line + 1, `/c ${joinTags(word, typed)}`.trimEnd());
	}
	const expanded = lines.join("\n");
	return count ? withCountTags(expanded, count) : expanded;
}
var savedCharacterText = (name) => fromStored(characterNamed(name)?.text ?? "");
function withCharacter(text, name, tags = savedCharacterText(name)) {
	const counted = withCountTags(text, "");
	const own = [`/co ${name}`, ["/c", tags].filter(Boolean).join(" ")];
	const slot = parsePrompt(counted).blocks.find((block) => block.freeSlot);
	if (!slot) return [withoutBlankEnd(counted), [...own, `/x `].join("\n")].filter((part) => part.trim()).join("\n\n");
	const lines = counted.split("\n");
	lines.splice(slot.startLine, 0, ...own);
	return lines.join("\n");
}
function asTemplate(body) {
	const lines = body.split("\n");
	for (const header of characterHeaders(body).toReversed()) lines.splice(header.line, characterLines(lines, header.line).partsEnd - header.line);
	return withCountTags(lines.join("\n"), "").trim();
}
function prepareOverlayItems(text, spans) {
	const overlayById = new Map(overlayStore.overlays.map((overlay) => [overlay.id, overlay]));
	const spanByName = /* @__PURE__ */ new Map();
	for (const span of spans) if (!spanByName.has(span.name)) spanByName.set(span.name, span);
	const lines = text.split("\n");
	const headerByName = new Map(characterHeaders(text).map((header) => [header.name, header]));
	return overlayStore.overlays.map((overlay) => {
		const displayText = renameSpans(overlay.text, (name) => name.startsWith("@") ? overlayById.get(name.slice(1))?.name : void 0);
		const saved = tagKeys(displayText);
		const span = spanByName.get(overlay.name);
		const header = headerByName.get(overlay.name);
		let changes = null;
		if (overlay.kind === "character" && header) {
			const current = tagKeys(characterLines(lines, header.line).typed).filter((key) => !isGenderWord(key));
			changes = {
				added: current.filter((key) => !saved.includes(key)).length,
				removed: saved.filter((key) => !current.includes(key)).length
			};
		} else if (span) {
			const body = spanBody(text, span);
			const template = overlay.kind === "template";
			const current = tagKeys(template ? asTemplate(body) : body);
			const counts = (key) => !template || !isCountTag(key);
			changes = {
				added: current.filter((key) => counts(key) && !saved.includes(key)).length,
				removed: saved.filter((key) => counts(key) && !current.includes(key)).length
			};
		}
		return {
			overlay,
			displayText,
			tagCount: saved.length,
			on: !!span || !!header,
			changes
		};
	});
}
function withBlockAsCharacter(text, block, name) {
	if (!block.startsAtLineStart) return withCharacter(text, name);
	const lines = text.split("\n");
	const closing = overlayTokens(lines[block.endLine]).filter((token) => token.name === null).map((token) => ` ${token.marker}`).join("");
	const own = ["/c", savedCharacterText(name)].filter(Boolean).join(" ");
	lines.splice(block.startLine, block.endLine - block.startLine + 1, `/co ${name}`, own, `${extrasLine(block)}${closing}`);
	return lines.join("\n");
}
function withNameAsCharacter(text, tag, name) {
	const { blocks } = parsePrompt(text);
	return withCharacter(text.split("\n").map((line, index) => {
		if (blocks.some((block) => block.character && block.startLine <= index && index <= block.endLine)) return line;
		const pieces = line.split(",");
		const kept = pieces.filter((piece) => tagKeys(piece)[0] !== tagKeys(tag)[0]);
		return kept.length === pieces.length ? line : kept.join(",").trim();
	}).join("\n"), name);
}
function withPromptAsTemplate(text, name) {
	return withOverlay("", name, text, "/t");
}
function removeOverlay(removed) {
	for (const overlay of overlayStore.overlays) overlay.text = renameSpans(overlay.text, (name) => name === `@${removed.id}` ? removed.name : void 0);
	overlayStore.overlays = overlayStore.overlays.filter((each) => each !== removed);
	overlayStore.removedIds.push(removed.id);
}
function overlayAdditions(incoming, skippedIds = /* @__PURE__ */ new Set()) {
	return incoming.filter((overlay) => !skippedIds.has(overlay.id) && !overlayStore.overlays.some((saved) => saved.id === overlay.id || saved.text === overlay.text));
}
function changedOverlays(incoming) {
	return incoming.filter((overlay) => {
		const saved = overlayStore.overlays.find((each) => each.id === overlay.id);
		return saved && (saved.text !== overlay.text || saved.name !== overlay.name || saved.kind !== overlay.kind || (saved.gender ?? null) !== (overlay.gender ?? null));
	});
}
function takeOverlayVersion(version) {
	const saved = overlayStore.overlays.find((overlay) => overlay.id === version.id);
	if (!saved) return null;
	if (saved.text !== version.text) setOverlayText(saved, version.text);
	saved.kind = version.kind;
	saved.gender = version.gender ?? null;
	const oldName = saved.name;
	if (version.name !== oldName) saved.name = overlayStore.overlays.some((overlay) => overlay !== saved && overlay.name === version.name) ? uniqueName(version.name) : version.name;
	return {
		oldName,
		newName: saved.name
	};
}
function importOverlays(incoming, skippedIds) {
	const savedIds = /* @__PURE__ */ new Map();
	for (const overlay of incoming) {
		const duplicate = overlayStore.overlays.find((saved) => saved.text === overlay.text && saved.id !== overlay.id);
		if (duplicate && overlay.id) savedIds.set(overlay.id, duplicate.id);
	}
	const added = overlayAdditions(incoming, skippedIds);
	for (const overlay of added) {
		const text = renameSpans(overlay.text, (name) => {
			const savedId = name.startsWith("@") ? savedIds.get(name.slice(1)) : void 0;
			return savedId && `@${savedId}`;
		});
		overlayStore.overlays.push({
			...overlay,
			id: overlay.id || crypto.randomUUID(),
			name: uniqueName(overlay.name),
			text,
			gender: overlay.gender ?? null,
			lastUsed: overlay.lastUsed ?? 0
		});
	}
	return added.length;
}
prompt.text = withSavedCharacterTags(prompt.text);
var isCharacterType = (type) => type !== "template" && type !== "tags";
function overlaySuggestions(source, categories) {
	const whole = source.trim();
	if (!whole) return [];
	const { blocks, spans } = parsePrompt(source);
	const isCharacter = (tag) => categories.get(tagKey(tag)) === "character";
	const savedTexts = new Set(overlayStore.overlays.map((overlay) => overlay.text));
	const savedNames = new Set(overlayStore.overlays.map((overlay) => overlay.name));
	const savedCharacters = new Set(overlayStore.overlays.filter((overlay) => overlay.kind === "character").flatMap(overlayTags));
	const typed = blocks.filter((block) => block.character && block.characterOverlay === null && !block.freeSlot);
	const tagsOf = (block) => parseTags(block.positive).map(bareTag);
	const genderFor = (tags) => genderOf(tags) ?? baseGender(blocks) ?? "female";
	const list = [];
	const names = [...new Set(blocks.filter((block) => block.characterOverlay === null).flatMap(tagsOf).filter(isCharacter))];
	for (const name of names.filter((each) => !savedCharacters.has(tagKey(each)))) {
		const own = typed.find((block) => tagsOf(block).some((tag) => tagKey(tag) === tagKey(name)));
		list.push({
			key: `name ${name}`,
			name,
			type: genderFor(own ? parseTags(own.positive) : []),
			tags: own ? characterTags(characterBlockText(own)) : name,
			convert: (text, saved) => own ? withBlockAsCharacter(text, own, saved) : withNameAsCharacter(text, name, saved)
		});
	}
	typed.forEach((block, index) => {
		const tags = characterTags(characterBlockText(block));
		if (!tags || tagsOf(block).some(isCharacter) || savedTexts.has(toStored(tags))) return;
		const name = `character ${index + 1}`;
		list.push({
			key: `block ${block.startLine}`,
			name,
			type: genderFor(parseTags(block.positive)),
			tags,
			convert: (text, saved) => withBlockAsCharacter(text, block, saved)
		});
	});
	for (const span of spans) {
		const body = spanBody(source, span);
		if (savedNames.has(span.name) || !body) continue;
		const template = span.marker === "/t";
		list.push({
			key: `span ${span.start}`,
			name: span.name,
			type: template ? "template" : "tags",
			tags: template ? asTemplate(body) : body,
			convert: (text, saved) => {
				return renameSpans(span.closed ? text : `${text.slice(0, span.bodyEnd)} ${span.marker}${text.slice(span.bodyEnd)}`, (name) => name === span.name ? saved : void 0);
			}
		});
	}
	if (!savedTexts.has(toStored(whole))) list.push({
		key: "prompt",
		name: "Prompt",
		type: "tags",
		tags: whole,
		convert: (text, saved) => withOverlay("", saved, text)
	});
	const template = asTemplate(whole);
	if (template && !spans.some((span) => span.marker === "/t") && !savedTexts.has(toStored(template))) list.push({
		key: "template",
		name: "Template",
		type: "template",
		tags: template,
		convert: withPromptAsTemplate
	});
	return list;
}
function saveOverlay(name, tags, type) {
	return isCharacterType(type) ? addOverlay(name, toStored(characterTags(tags)), "character", type) : addOverlay(name, toStored(tags.trim()), type);
}
function saveSuggestion(text, suggestion) {
	const overlay = saveOverlay(suggestion.name, suggestion.tags, suggestion.type);
	return suggestion.convert(text, overlay.name);
}
// src/lib/db/index.ts
var DatabaseError = class extends Error {};
async function open() {
	try {
		const database = await Database.load("sqlite:nai_ats.db");
		const [check] = await database.select("PRAGMA quick_check(1)");
		if (check.quick_check !== "ok") throw check.quick_check;
		return {
			database,
			error: null
		};
	} catch (e) {
		return {
			database: null,
			error: new DatabaseError(String(e))
		};
	}
}
var opened = await open();
opened.error;
async function run(query) {
	if (opened.error) throw opened.error;
	try {
		return await query(opened.database);
	} catch (e) {
		throw new DatabaseError(String(e));
	}
}
var db = {
	select: (sql, values) => run((d) => d.select(sql, values)),
	execute: (sql, values) => run((d) => d.execute(sql, values)),
	close: () => opened.database?.close()
};
// src/lib/tagSuggestions.ts
var CACHE_MAX_AGE_SECONDS = 2592e3;
var memoryCache = /* @__PURE__ */ new Map();
var staleRowsCleared = false;
async function cached(key, fetchValue) {
	const remembered = memoryCache.get(key);
	if (remembered) return remembered;
	const now = Math.floor(Date.now() / 1e3);
	const oldest = now - CACHE_MAX_AGE_SECONDS;
	try {
		if (!staleRowsCleared) {
			staleRowsCleared = true;
			await db.execute("DELETE FROM suggestion_cache WHERE fetched_at < $1", [oldest]);
		}
		const [row] = await db.select("SELECT value_json FROM suggestion_cache WHERE key = $1 AND fetched_at >= $2", [key, oldest]);
		if (row) {
			const value = JSON.parse(row.value_json);
			memoryCache.set(key, value);
			return value;
		}
	} catch (error) {
		console.warn("[tag-suggest] cache read failed", error);
	}
	const value = await fetchValue();
	memoryCache.set(key, value);
	db.execute("INSERT OR REPLACE INTO suggestion_cache (key, value_json, fetched_at) VALUES ($1, $2, $3)", [
		key,
		JSON.stringify(value),
		now
	]).catch((error) => console.warn("[tag-suggest] cache write failed", error));
	return value;
}
var toApiTag = (tag) => tag.trim().replace(/\s+/g, "_");
function dbTaggerCategory(type) {
	return type === "artist" || type === "copyright" || type === "character" || type === "meta" ? type : "tag";
}
function danbooruCategory(category) {
	if (category === 1) return "artist";
	if (category === 3) return "copyright";
	if (category === 4) return "character";
	if (category === 5) return "meta";
	return "tag";
}
var CATEGORY_BATCH_SIZE = 100;
async function tagCategories(tags) {
	const categories = /* @__PURE__ */ new Map();
	const cacheKey = (key) => `category|${key}`;
	let missing = [...new Set(tags.map(tagKey).filter(Boolean))].filter((key) => {
		const remembered = memoryCache.get(cacheKey(key));
		if (remembered) categories.set(key, remembered);
		return !remembered;
	});
	const now = Math.floor(Date.now() / 1e3);
	try {
		const rows = await db.select("SELECT key, value_json FROM suggestion_cache WHERE key IN (SELECT value FROM json_each($1)) AND fetched_at >= $2", [JSON.stringify(missing.map(cacheKey)), now - CACHE_MAX_AGE_SECONDS]);
		for (const row of rows) {
			const category = JSON.parse(row.value_json);
			const key = row.key.slice(9);
			categories.set(key, category);
			memoryCache.set(row.key, category);
		}
		missing = missing.filter((key) => !categories.has(key));
	} catch (error) {
		console.warn("[tag-categories] cache read failed", error);
	}
	for (let start = 0; start < missing.length; start += CATEGORY_BATCH_SIZE) {
		const batch = missing.slice(start, start + CATEGORY_BATCH_SIZE);
		const url = new URL("https://danbooru.donmai.us/tags.json");
		url.searchParams.set("search[name_comma]", batch.map(toApiTag).join(","));
		url.searchParams.set("only", "name,category");
		url.searchParams.set("limit", String(CATEGORY_BATCH_SIZE));
		try {
			const res = await fetch(url);
			if (!res.ok) throw new Error(`danbooru tags ${res.status}`);
			const found = new Map((await res.json()).map((tag) => [tagKey(tag.name), danbooruCategory(tag.category)]));
			const params = [];
			const rowsSql = batch.map((key) => {
				const category = found.get(key) ?? "tag";
				categories.set(key, category);
				memoryCache.set(cacheKey(key), category);
				const base = params.length;
				params.push(cacheKey(key), JSON.stringify(category), now);
				return `($${base + 1}, $${base + 2}, $${base + 3})`;
			});
			if (rowsSql.length) db.execute(`INSERT OR REPLACE INTO suggestion_cache (key, value_json, fetched_at) VALUES ${rowsSql.join(", ")}`, params).catch((error) => console.warn("[tag-categories] cache write failed", error));
		} catch (error) {
			console.warn("[tag-categories] Danbooru failed, treating the rest as general", error);
			break;
		}
	}
	return categories;
}
var RELATED_TAG_TYPES = [
	"general",
	"character",
	"copyright",
	"artist",
	"meta"
];
var typeCategory = (type) => type === "general" ? "tag" : type;
var TAG_COLOURS = {
	tag: "#009be6",
	artist: "#ff8a8b",
	copyright: "#c797ff",
	character: "#35c64a",
	meta: "#ead084",
	rating: void 0
};
var RELATED_PAGE_SIZE = 50;
function suggestRelatedTags(tag, types, sort, offset) {
	const apiTag = toApiTag(tag);
	const include = [...types].sort().join(",");
	return cached(`related|${apiTag}|${include}|${sort}|${offset}`, async () => {
		const url = new URL("https://dbtagger.com/api/related");
		url.searchParams.set("tag", apiTag);
		url.searchParams.set("include", include);
		url.searchParams.set("sort", sort);
		url.searchParams.set("limit", String(RELATED_PAGE_SIZE));
		url.searchParams.set("offset", String(offset));
		const res = await fetch(url);
		if (!res.ok) throw new Error(`dbtagger related ${res.status}`);
		const data = await res.json();
		return {
			items: data.results.map((result) => ({
				value: result.name,
				label: (result.display_name ?? result.name).replaceAll("_", " "),
				postCount: result.post_count,
				category: dbTaggerCategory(result.type),
				antecedent: null,
				sharedPosts: result.common_count,
				scores: result.scores
			})),
			hasMore: !!data.has_more
		};
	});
}
// src/lib/state/comfy.svelte.ts
var comfyOptions = {
	models: [],
	samplers: [],
	schedulers: [],
	loras: [],
	ipAdapters: [],
	server: null,
	error: ""
};
var comfyServerStatus = {};
var comfyUnavailable = { open: false };
function handleUnreachable(error) {
	if (!(error instanceof ComfyUnreachableError)) return false;
	comfyUnavailable.open = true;
	return true;
}
async function resolveActiveComfyServer(exclude) {
	const candidates = comfyAddresses().filter((address) => !exclude?.has(address));
	if (!candidates.length) return null;
	const checks = candidates.map(async (address) => {
		const ok = await comfyReachable(address);
		comfyServerStatus[address] = ok ? "online" : "offline";
		return ok ? address : null;
	});
	for (const check of checks) {
		const reachable = await check;
		if (reachable) return reachable;
	}
	return null;
}
async function anyComfyServerReachable() {
	const checks = comfyAddresses().map(async (address) => {
		const ok = await comfyReachable(address);
		comfyServerStatus[address] = ok ? "online" : "offline";
		if (!ok) throw new Error(`${address} didn't answer`);
	});
	return Promise.any(checks).then(() => true, () => false);
}
function reconcileComfySetup(setup, options, server, actions = {}) {
	const comfy = comfyModel(setup.model);
	if (!comfy) return;
	if (options.models.length > 0) {
		const installed = animaChoices(options.models).filter((choice) => modelFile(choice.value, options) !== void 0);
		const resolved = modelFile(setup.model, options);
		if (resolved) {
			const targetId = modelIdOfFile(resolved, options.models);
			if (targetId !== setup.model) setup.model = targetId;
		} else if (installed.length > 0) {
			const previousLabel = comfy.label;
			const fallback = installed[0];
			if (actions.setModel) actions.setModel(fallback.value);
			else setup.model = fallback.value;
			if (actions.notify) toast.warning(`Model "${previousLabel}" isn't on ${serverLabel(server)}, switched to ${fallback.label}`);
		}
	}
	if (!actions.keepLoras) {
		const kept = setup.loras.flatMap((lora) => {
			const matched = matchLora(lora.file, options.loras);
			if (matched) return [{
				...lora,
				file: matched
			}];
			if (actions.notify) toast.warning(`LoRA "${loraName(fileBaseName(lora.file))}" isn't on ${serverLabel(server)}, left it out`);
			return [];
		});
		if (kept.length !== setup.loras.length) {
			if (actions.setLoras) actions.setLoras(kept);
			else setup.loras = kept;
		} else if (kept.some((lora, index) => lora.file !== setup.loras[index].file)) setup.loras = kept;
	}
	if (options.samplers.length > 0 && !options.samplers.includes(setup.params.sampler)) {
		const previous = setup.params.sampler;
		const fallback = options.samplers.includes("euler") ? "euler" : options.samplers[0];
		setup.params.sampler = fallback;
		if (actions.notify) toast.warning(`Sampler "${previous}" isn't on ${serverLabel(server)}, switched to ${fallback}`);
	}
	if (options.schedulers.length > 0 && !options.schedulers.includes(setup.params.scheduler)) {
		const previous = setup.params.scheduler;
		const fallback = options.schedulers.includes("simple") ? "simple" : options.schedulers[0];
		setup.params.scheduler = fallback;
		if (actions.notify) toast.warning(`Scheduler "${previous}" isn't on ${serverLabel(server)}, switched to ${fallback}`);
	}
}
var refreshVersion = 0;
var activeRefresh = null;
async function fetchActiveOptions(exclude) {
	const version = ++refreshVersion;
	const tried = new Set(exclude);
	const nodes = findNodes(ANIMA_WORKFLOW);
	for (;;) {
		const server = await resolveActiveComfyServer(tried);
		if (version !== refreshVersion) return comfyOptions.server;
		if (!server) {
			Object.assign(comfyOptions, {
				server: null,
				error: ""
			});
			return null;
		}
		try {
			const options = await getComfyOptions(server, ANIMA_WORKFLOW, nodes);
			if (version !== refreshVersion) return comfyOptions.server;
			comfyServerStatus[server] = "online";
			Object.assign(comfyOptions, options, {
				server,
				error: ""
			});
			const seenAt = Date.now();
			for (const file of options.loras) loraFirstSeen[fileBaseName(file)] ??= seenAt;
			reconcileComfySetup(generationSettings, options, server, {
				setModel: switchModel,
				keepLoras: true,
				notify: true
			});
			return server;
		} catch (e) {
			if (version !== refreshVersion) return comfyOptions.server;
			if (e instanceof ComfyUnreachableError) {
				comfyServerStatus[server] = "offline";
				tried.add(server);
				continue;
			}
			comfyOptions.server = server;
			comfyOptions.error = e instanceof Error ? e.message : String(e);
			return server;
		}
	}
}
function refreshComfyOptions(exclude) {
	if (exclude?.size) return fetchActiveOptions(exclude);
	if (!activeRefresh) activeRefresh = fetchActiveOptions().finally(() => {
		activeRefresh = null;
	});
	return activeRefresh;
}
async function ensureComfyServer(exclude) {
	const addresses = comfyAddresses();
	const active = comfyOptions.server;
	if (!exclude?.size && active && addresses.includes(active) && await comfyReachable(active)) {
		comfyServerStatus[active] = "online";
		const higher = addresses.slice(0, addresses.indexOf(active));
		if (higher.length) Promise.all(higher.map(async (address) => {
			const reachable = await comfyReachable(address);
			comfyServerStatus[address] = reachable ? "online" : "offline";
			return reachable;
		})).then((reachable) => {
			if (reachable.some(Boolean)) refreshComfyOptions();
		});
		return active;
	}
	return refreshComfyOptions(exclude);
}
async function probeComfyServers() {
	const addresses = comfyAddresses();
	const activeSet = new Set(addresses);
	for (const key of Object.keys(comfyServerStatus)) if (!activeSet.has(key)) delete comfyServerStatus[key];
	for (const address of addresses) comfyServerStatus[address] = "checking";
	await Promise.all([...addresses.map(async (address) => {
		comfyServerStatus[address] = await comfyReachable(address) ? "online" : "offline";
	}), refreshComfyOptions()]);
}
function comfyChoices(list, current, guide) {
	const shown = list.filter((value) => value === current || !guide.hidden?.has(value));
	const values = shown.includes(current) ? shown : [current, ...shown];
	const group = (value) => guide.addsNoise ? guide.addsNoise.has(value) ? "Adds noise" : "Deterministic" : void 0;
	const groupOrder = (value) => guide.addsNoise?.has(value) ? 0 : 1;
	const lookOrder = (value) => {
		const label = guide.labels[value] ?? "";
		return /\bbad\b/i.test(label) ? 2 : /\bai\b/i.test(label) ? 1 : 0;
	};
	const time = (value) => guide.time?.[value] ?? 1;
	const isDefault = (value) => guide.labels[value] === "default" ? 0 : 1;
	return values.toSorted((first, second) => groupOrder(first) - groupOrder(second) || time(first) - time(second) || lookOrder(first) - lookOrder(second) || isDefault(first) - isDefault(second) || first.localeCompare(second)).map((value) => {
		const time = guide.time?.[value];
		const hints = [guide.labels[value], guide.hidden?.has(value) && "broken on Anima"];
		return {
			value,
			label: value,
			suffix: time ? `${time}× time` : void 0,
			hint: hints.filter(Boolean).join(" · ") || void 0,
			group: group(value)
		};
	});
}
var asPromptLoras = (loras) => loras.map(({ file, strength }) => ({
	name: loraName(fileBaseName(file)),
	strength
}));
var withDropdownLoras = (text, loras) => withPromptLoras(text, asPromptLoras(loras));
function withoutTurboLora(text) {
	const written = promptLoras(text);
	return written.some((lora) => isTurboLora(lora.name)) ? withPromptLoras(text, written.filter((lora) => !isTurboLora(lora.name))) : text;
}
if (comfyModel(generationSettings.model) && generationSettings.loras.length && !promptLoras(prompt.text).length) prompt.text = withDropdownLoras(prompt.text, generationSettings.loras);
// src/lib/db/tags.ts
async function ensureTags(values) {
	if (!values.length) return [];
	const params = values.map((_, i) => `$${i + 1}`).join(", ");
	await db.execute(`INSERT INTO tags (value) VALUES ${values.map((_, i) => `($${i + 1})`).join(", ")}
         ON CONFLICT(value) DO NOTHING`, values);
	const rows = await db.select(`SELECT id, value FROM tags WHERE value IN (${params})`, values);
	const ids = new Map(rows.map((r) => [r.value, r.id]));
	return values.map((v) => ids.get(v));
}
// src/lib/db/generations.ts
async function listGenerations(offset, limit) {
	return (await db.select(`SELECT COALESCE(g.group_id, g.id) AS id, MIN(g.width) AS width, MIN(g.height) AS height,
                COALESCE(MAX(CASE WHEN g.group_id IS NULL THEN g.prompt_text END), MIN(g.prompt_text)) AS prompt_text,
                json_group_array(json_object(
                    'id', i.id, 'relative_path', i.relative_path, 'seed', i.seed, 'favourite', i.favourite)) AS images
         FROM generations g
         JOIN generation_image gi ON gi.generation_id = g.id
         JOIN images i ON i.id = gi.image_id
         -- the old favourite prompts have an image row without a file, they only show in the gallery
         WHERE i.relative_path <> ''
         GROUP BY COALESCE(g.group_id, g.id)
         ORDER BY COALESCE(g.group_id, g.id) DESC
         LIMIT $1 OFFSET $2`, [limit, offset])).map((row) => ({
		...row,
		images: JSON.parse(row.images).sort((a, b) => a.id - b.id)
	}));
}
async function imagelessPromptTexts() {
	const rows = await db.select(`SELECT DISTINCT g.prompt_text
         FROM generations g
         JOIN generation_image gi ON gi.generation_id = g.id
         JOIN images i ON i.id = gi.image_id
         WHERE i.relative_path = ''`);
	return new Set(rows.map((row) => row.prompt_text));
}
async function saveGeneration(record, promptText, size, tags, images, groupId = null, seconds = null) {
	const generationId = (await db.execute("INSERT INTO generations (parameters_json, prompt_text, width, height, group_id, seconds) VALUES ($1, $2, $3, $4, $5, $6)", [
		JSON.stringify(record),
		promptText,
		size.width,
		size.height,
		groupId,
		seconds
	])).lastInsertId;
	try {
		const tagIds = await ensureTags(tags);
		if (tagIds.length) {
			const rows = tagIds.map((_, i) => `($1, $${i + 2})`).join(", ");
			await db.execute(`INSERT INTO generation_tag (generation_id, tag_id) VALUES ${rows}`, [generationId, ...tagIds]);
		}
		const imageIds = [];
		for (const image of images) {
			const row = await db.execute("INSERT INTO images (relative_path, seed) VALUES ($1, $2)", [image.path, image.seed]);
			await db.execute("INSERT INTO generation_image (generation_id, image_id) VALUES ($1, $2)", [generationId, row.lastInsertId]);
			imageIds.push(row.lastInsertId);
		}
		return {
			generationId,
			imageIds
		};
	} catch (error) {
		await db.execute("DELETE FROM generations WHERE id = $1", [generationId]).catch(() => {});
		throw error;
	}
}
var isComfyRecord = (record) => "backend" in record;
async function getGenerationDetails(id) {
	const [row] = await db.select("SELECT created_at, prompt_text, parameters_json, seconds FROM generations WHERE id = $1", [id]);
	return {
		createdAt: row.created_at,
		promptText: row.prompt_text,
		record: JSON.parse(row.parameters_json),
		seconds: row.seconds
	};
}
// src/lib/napi.ts
var BASE_URL = "https://image.novelai.net";
var CONNECT_TIMEOUT_MS = 1e4;
var ACCOUNT_TIMEOUT_MS = 15e3;
var SILENT_GENERATION_MS = 18e4;
var STREAM_STALL_MS = 3e4;
var LOST_CONNECTION = "Lost the connection to NovelAI, check your network";
function stallGuard(timeoutMs) {
	const controller = new AbortController();
	let fail = () => {};
	const stalled = new Promise((_, reject) => fail = reject);
	stalled.catch(() => {});
	let timer;
	const reset = () => {
		clearTimeout(timer);
		timer = setTimeout(() => {
			fail(/* @__PURE__ */ new Error(LOST_CONNECTION));
			controller.abort();
		}, timeoutMs);
	};
	reset();
	return {
		signal: controller.signal,
		watch: async (step) => {
			const result = await Promise.race([step, stalled]);
			reset();
			return result;
		}
	};
}
async function getAnlas(apiKey) {
	const res = await fetch(`${BASE_URL}/user/subscription`, {
		connectTimeout: CONNECT_TIMEOUT_MS,
		signal: AbortSignal.timeout(ACCOUNT_TIMEOUT_MS),
		method: "GET",
		headers: { Authorization: `Bearer ${apiKey}` }
	});
	if (res.status === 401) throw new Error("Invalid API key");
	if (!res.ok) throw new Error(`NovelAI error ${res.status}`);
	const sub = await res.json();
	return {
		account_tier: sub.tier,
		active: sub.active,
		fixed_anlas: sub.trainingStepsLeft.fixedTrainingStepsLeft,
		purchased_anlas: sub.trainingStepsLeft.purchasedTrainingSteps,
		opus_percentage: sub.usage.percent
	};
}
var SAMPLERS = [
	{
		value: "k_euler",
		label: "Euler"
	},
	{
		value: "k_euler_ancestral",
		label: "Euler Ancestral"
	},
	{
		value: "k_dpmpp_2s_ancestral",
		label: "DPM++ 2S Ancestral"
	},
	{
		value: "k_dpmpp_2m_sde",
		label: "DPM++ 2M SDE"
	},
	{
		value: "k_dpmpp_2m",
		label: "DPM++ 2M"
	},
	{
		value: "k_dpmpp_sde",
		label: "DPM++ SDE"
	}
];
var MODELS = [
	{
		id: "nai-diffusion-5-full",
		label: "V5 Full",
		mediumId: "nai-diffusion-5-full-medium"
	},
	{
		id: "nai-diffusion-5-curated",
		label: "V5 Curated"
	},
	{
		id: "nai-diffusion-4-5-full",
		label: "V4.5 Full"
	},
	{
		id: "nai-diffusion-4-5-curated",
		label: "V4.5 Curated"
	}
];
function resolveModel(id, effort) {
	const model = MODELS.find((m) => m.id === id);
	return effort === "medium" && model?.mediumId ? model.mediumId : id;
}
var MEDIUM_PARAMS = {
	steps: 14,
	sampler: "k_euler_ancestral",
	cfg_rescale: 0
};
var MODES = {
	anime: {
		label: "🌸 Anime",
		prefix: ""
	},
	furry: {
		label: "🐾 Furry",
		prefix: "fur dataset"
	}
};
function buildRequest(g) {
	const centers = [{
		x: .5,
		y: .5
	}];
	return {
		input: g.prompt,
		model: g.model,
		action: "generate",
		parameters: {
			params_version: 4,
			width: g.width,
			height: g.height,
			scale: g.scale,
			sampler: g.sampler,
			steps: g.steps,
			n_samples: g.samples,
			seed: g.seed,
			cfg_rescale: g.cfg_rescale,
			noise_schedule: "karras",
			dynamic_thresholding: false,
			controlnet_strength: 1,
			legacy: false,
			legacy_v3_extend: false,
			add_original_image: true,
			normalize_reference_strength_multiple: true,
			use_coords: false,
			legacy_uc: false,
			deliberate_euler_ancestral_bug: false,
			prefer_brownian: true,
			image_format: "webp",
			characterPrompts: g.characters.map((c) => ({
				prompt: c.prompt,
				uc: c.undesired,
				center: centers[0],
				enabled: true
			})),
			v4_prompt: {
				caption: {
					base_caption: g.prompt,
					char_captions: g.characters.map((c) => ({
						char_caption: c.prompt,
						centers
					}))
				},
				use_coords: false,
				use_order: true
			},
			v4_negative_prompt: {
				caption: {
					base_caption: g.undesired,
					char_captions: g.characters.map((c) => ({
						char_caption: c.undesired,
						centers
					}))
				},
				legacy_uc: false
			},
			negative_prompt: g.undesired
		}
	};
}
async function postGenerate(apiKey, path, accept, body, guard) {
	const res = await guard.watch(fetch(`${BASE_URL}${path}`, {
		connectTimeout: CONNECT_TIMEOUT_MS,
		signal: guard.signal,
		method: "POST",
		headers: {
			Authorization: `Bearer ${apiKey}`,
			"Content-Type": "application/json",
			Accept: accept
		},
		body: JSON.stringify(body)
	}));
	if (res.status === 401) throw new Error("Invalid API key");
	if (!res.ok) {
		const error = await guard.watch(res.json()).catch(() => null);
		throw new Error(error?.message ?? `NovelAI error ${res.status}`);
	}
	return res;
}
async function generateImages(apiKey, request, onpreview, onprogress) {
	if (!onpreview) {
		const guard = stallGuard(SILENT_GENERATION_MS);
		const res = await postGenerate(apiKey, "/ai/generate-image", "application/json", request, guard);
		return (await guard.watch(res.json())).images;
	}
	const guard = stallGuard(STREAM_STALL_MS);
	const reader = (await postGenerate(apiKey, "/ai/generate-image-stream", "text/event-stream", {
		...request,
		parameters: {
			...request.parameters,
			stream: "sse"
		}
	}, guard)).body.pipeThrough(new TextDecoderStream()).getReader();
	const images = [];
	let buffer = "";
	let scanFrom = 0;
	for (let chunk = await guard.watch(reader.read()); !chunk.done; chunk = await guard.watch(reader.read())) {
		buffer += chunk.value;
		for (;;) {
			const match = /\r?\n\r?\n/.exec(buffer.slice(scanFrom));
			if (!match) {
				scanFrom = Math.max(0, buffer.length - 3);
				break;
			}
			const end = scanFrom + match.index;
			const block = buffer.slice(0, end);
			buffer = buffer.slice(end + match[0].length);
			scanFrom = 0;
			const data = block.split(/\r?\n/).filter((line) => line.startsWith("data:")).map((line) => line.slice(5).trimStart()).join("\n");
			if (!data) continue;
			const event = JSON.parse(data);
			if (event.event_type === "error") throw new Error(event.message ?? "Generation failed");
			if (!event.image) continue;
			if (event.event_type === "intermediate") {
				onpreview(event.image, event.samp_ix);
				if (event.step_ix !== void 0) onprogress?.(event.step_ix + 1, request.parameters.steps);
			} else images.push({
				image: event.image,
				index: event.samp_ix,
				seed: event.seed ?? request.parameters.seed + event.samp_ix
			});
		}
	}
	return images;
}
function anlasCost(o) {
	const pixels = o.width * o.height;
	const isV5 = o.model.startsWith("nai-diffusion-5");
	const stepFactor = o.model === "nai-diffusion-5-full-medium" ? 1 / 1.06521739 : 1;
	let perImage = Math.ceil(2951823174884865e-21 * pixels + 5.753298233447344e-7 * pixels * o.steps * stepFactor);
	if (isV5) perImage *= 1.5;
	perImage = Math.max(Math.ceil(perImage), 2);
	if (perImage > 140) return null;
	const opusFree = pixels <= 1048576 && o.steps <= 28 && !!o.account && o.account.account_tier >= 3 && o.account.active && !(isV5 && o.account.opus_percentage <= 0);
	return perImage * (o.samples - (opusFree ? 1 : 0));
}
// src/lib/state/generationTimes.svelte.ts
var times = await persisted("generation-times.json", { recentByModel: {} });
var workOf$1 = (work) => work.steps * (work.width * work.height / 1e6) * work.samples * work.passes;
function recordTime(key, amount, seconds) {
	if (amount <= 0) return;
	const recent = times.recentByModel[key] ?? [];
	times.recentByModel[key] = [...recent, seconds / amount].slice(-2);
}
function estimateTime(key, amount) {
	const recent = times.recentByModel[key];
	if (!recent?.length) return null;
	return recent.reduce((sum, secondsPerWork) => sum + secondsPerWork, 0) / recent.length * amount;
}
var recordGenerationTime = (model, work, seconds) => recordTime(model, workOf$1(work), seconds);
var estimateGenerationSeconds = (model, work, fallbackModel) => {
	const amount = workOf$1(work);
	return estimateTime(model, amount) ?? (fallbackModel ? estimateTime(fallbackModel, amount) : null);
};
var formatSeconds = (seconds) => seconds < 60 ? `${seconds.toFixed(1)}s` : `${Math.floor(seconds / 60)}m ${(seconds % 60).toFixed(1)}s`;
var GenerationProgress = class {
	estimate;
	#stepSeconds;
	running = false;
	#startedAt = 0;
	#stage = null;
	#stepProgress = null;
	#samplingSince = 0;
	#waitingMs = 0;
	#lastTick = 0;
	constructor(estimate, steps) {
		this.estimate = estimate;
		this.#stepSeconds = estimate === null ? null : estimate / steps;
	}
	start(now) {
		this.running = true;
		this.#startedAt = this.#lastTick = now;
	}
	onstage = (stage) => {
		if (stage === "Sampling") this.#samplingSince = performance.now();
		this.#stage = stage;
	};
	onprogress = (step, steps) => {
		this.#stepProgress = {
			step,
			steps,
			stage: this.#stage
		};
	};
	#isWaiting(now) {
		const stage = this.#stage;
		return !this.running || !!stage?.startsWith("Loading") || stage === "Waiting in queue" || stage === "Sampling" && this.#stepProgress?.stage !== "Sampling" && this.#stepSeconds !== null && (now - this.#samplingSince) / 1e3 > 2 * this.#stepSeconds;
	}
	tick(now) {
		if (this.running && this.#isWaiting(now)) this.#waitingMs += now - this.#lastTick;
		this.#lastTick = now;
	}
	#elapsedSeconds(now) {
		return this.running ? (now - this.#startedAt - this.#waitingMs) / 1e3 : 0;
	}
	secondsLeft(now) {
		return this.estimate === null ? null : Math.max(this.estimate - this.#elapsedSeconds(now), 0);
	}
	fraction(now) {
		if (!this.running) return null;
		if (this.estimate !== null) return Math.min(this.#elapsedSeconds(now) / this.estimate, .95);
		return this.#stepProgress ? this.#stepProgress.step / this.#stepProgress.steps : null;
	}
	status(now) {
		if (!this.running) return `Waiting${this.estimate !== null ? ` · ~${formatSeconds(this.estimate)}` : ""}`;
		const stage = this.#stage;
		if (this.#isWaiting(now)) return stage === "Sampling" ? "Loading model" : stage;
		const steps = this.#stepProgress?.stage === stage ? `${this.#stepProgress.step}/${this.#stepProgress.steps}` : null;
		const remaining = this.secondsLeft(now);
		const countdown = remaining === null ? null : remaining > 0 ? `~${formatSeconds(remaining)} left` : "almost done";
		return [[stage, steps].filter(Boolean).join(" "), countdown].filter(Boolean).join(" · ") || null;
	}
};
// src/lib/generation.ts
var WORKFLOWS = { anima: {
	workflow: ANIMA_WORKFLOW,
	nodes: findNodes(ANIMA_WORKFLOW)
} };
var timingModel = (model, effort, server) => {
	if (!comfyModel(model)) return resolveModel(model, effort);
	return server ? `${serverLabel(server)}|${model}` : model;
};
var comfyPasses = (cfg) => cfg === 1 ? 1 : 2;
function estimateSetupSeconds(setup, size, samples, server = comfyOptions.server) {
	const comfy = !!comfyModel(setup.model);
	const medium = !comfy && resolveModel(setup.model, setup.effort) !== setup.model;
	return estimateGenerationSeconds(timingModel(setup.model, setup.effort, server), {
		steps: medium ? MEDIUM_PARAMS.steps : setup.params.steps,
		...size,
		samples,
		passes: comfy ? comfyPasses(setup.params.scale) : 1
	}, comfy ? setup.model : void 0);
}
function workOf(record) {
	if (isComfyRecord(record)) {
		const nodes = findNodes(record.workflow);
		const sampler = record.workflow[nodes.sampler].inputs;
		const latent = record.workflow[nodes.latent].inputs;
		return {
			steps: sampler.steps,
			width: latent.width,
			height: latent.height,
			samples: latent.batch_size,
			passes: comfyPasses(sampler.cfg)
		};
	}
	const { steps, width, height, n_samples } = record.parameters;
	return {
		steps,
		width,
		height,
		samples: n_samples,
		passes: 1
	};
}
function formatSettings(model, size, steps, scale, sampler, seed) {
	const samplerLabel = SAMPLERS.find((option) => option.value === sampler)?.label ?? sampler;
	return [
		model,
		`${size.width}×${size.height}`,
		`${steps} steps`,
		`CFG ${scale}`,
		samplerLabel,
		seed !== null && `seed ${seed}`
	].filter(Boolean).join(" · ");
}
var novelAiLabel = (id) => {
	const model = MODELS.find((novelai) => novelai.id === id || novelai.mediumId === id);
	return model ? `${model.label}${id === model.mediumId ? " Medium" : ""}` : id;
};
function recordSettings(record, seed) {
	if (isComfyRecord(record)) {
		const { workflow } = record;
		const nodes = findNodes(workflow);
		const sampler = workflow[nodes.sampler].inputs;
		const latent = workflow[nodes.latent].inputs;
		const id = workflowModel(workflow, comfyOptions.models);
		return formatSettings((id && comfyModel(id)?.label) ?? "ComfyUI", {
			width: latent.width,
			height: latent.height
		}, sampler.steps, sampler.cfg, sampler.sampler_name, seed);
	}
	const { parameters } = record;
	const size = {
		width: parameters.width,
		height: parameters.height
	};
	return formatSettings(novelAiLabel(record.model), size, parameters.steps, parameters.scale, parameters.sampler, seed);
}
function withSeed(record, seed) {
	const copy = JSON.parse(JSON.stringify(record));
	if (isComfyRecord(copy)) {
		const nodes = findNodes(copy.workflow);
		copy.workflow[nodes.sampler].inputs.seed = seed;
		copy.workflow[nodes.latent].inputs.batch_size = 1;
		for (const node of Object.values(copy.workflow)) if (node.class_type === "RepeatLatentBatch") node.inputs.amount = 1;
	} else {
		copy.parameters.seed = seed;
		copy.parameters.n_samples = 1;
	}
	return copy;
}
function recordModel(record) {
	return isComfyRecord(record) ? workflowModel(record.workflow, comfyOptions.models) : record.model;
}
function estimateRecordSeconds(record, server = comfyOptions.server) {
	const model = recordModel(record);
	if (model === null) return null;
	return estimateGenerationSeconds(isComfyRecord(record) && server ? `${serverLabel(server)}|${model}` : model, workOf(record), isComfyRecord(record) ? model : void 0);
}
function setupFromRecord(record, fallback) {
	const work = workOf(record);
	const size = {
		width: work.width,
		height: work.height
	};
	const { quality, ucPreset, mode } = fallback;
	if (isComfyRecord(record)) {
		const { workflow } = record;
		const sampler = workflow[findNodes(workflow).sampler].inputs;
		const easyCacheNode = Object.values(workflow).find((node) => node.class_type === "EasyCache");
		const params = {
			...fallback.params,
			steps: sampler.steps,
			scale: sampler.cfg,
			sampler: sampler.sampler_name,
			scheduler: sampler.scheduler,
			seed: null,
			easyCache: easyCacheNode ? {
				enabled: true,
				reuseThreshold: easyCacheNode.inputs.reuse_threshold,
				startPercent: easyCacheNode.inputs.start_percent,
				endPercent: easyCacheNode.inputs.end_percent
			} : {
				...fallback.params.easyCache,
				enabled: false
			}
		};
		const loras = workflowLoras(workflow);
		return {
			setup: {
				model: recordModel(record) ?? fallback.model,
				effort: "high",
				mode,
				quality,
				ucPreset,
				params,
				loras
			},
			size
		};
	}
	const model = MODELS.find((novelai) => novelai.id === record.model || novelai.mediumId === record.model);
	const { parameters } = record;
	const params = {
		...fallback.params,
		steps: parameters.steps,
		scale: parameters.scale,
		sampler: parameters.sampler,
		cfg_rescale: parameters.cfg_rescale,
		seed: null
	};
	const effort = model && record.model === model.mediumId ? "medium" : "high";
	return {
		setup: {
			model: model?.id ?? fallback.model,
			effort,
			mode,
			quality,
			ucPreset,
			params,
			loras: []
		},
		size
	};
}
function workflowLoras(workflow) {
	return Object.values(workflow).filter((node) => node.class_type === "LoraLoaderModelOnly").map((node) => ({
		file: node.inputs.lora_name,
		strength: node.inputs.strength_model ?? 1
	}));
}
var novelAiArtists = (text) => text.replace(/(^|,\s*|\n\s*)@(?=[\p{L}\p{N}])/gu, "$1artist:");
function buildGeneration({ promptText: typedText = prompt.text, size = generationSettings.size, samples = generationSettings.samples, setup = setupFor(generationSettings.model), categories, references, uploadedReferences = {} } = {}) {
	const { model: baseModel, effort, mode, params, loras } = setup;
	const promptText = expandOverlays(typedText);
	const ucPreset = findPreset(ucPresets(baseModel), setup.ucPreset);
	const quality = findPreset(qualityPresets(baseModel), setup.quality)?.tags ?? "";
	const seed = params.seed ?? Math.floor(Math.random() * 2 ** 32);
	const comfy = comfyModel(baseModel);
	if (comfy) {
		const text = (comfy.asTyped ? buildTypedPrompt : buildAnimaPrompt)(promptText, quality, ucPreset?.tags ?? "", categories);
		const { workflow: baseWorkflow, nodes } = WORKFLOWS[comfy.architecture];
		let workflow = addLoras(applySettings(baseWorkflow, nodes, {
			model: modelFile(baseModel, comfyOptions) ?? baseModel,
			seed,
			seedControl: "fixed",
			steps: params.steps,
			cfg: params.scale,
			sampler: params.sampler,
			scheduler: params.scheduler,
			denoise: 1,
			size,
			batchSize: samples
		}, text), nodes, loras);
		const { base: baseImage, character: characterImage, ipAdapter } = uploadedReferences;
		if (references?.character && characterImage && ipAdapter) workflow = withReferenceImage(workflow, nodes, {
			image: characterImage,
			ipAdapter,
			strength: references.character.strength
		});
		if (params.easyCache.enabled) workflow = addEasyCache(workflow, nodes, params.easyCache);
		if (references?.base && baseImage) workflow = withBaseImage(workflow, nodes, baseImage, references.base.strength);
		return {
			backend: "comfyui",
			prompt: text.positive,
			negative: text.negative,
			workflow
		};
	}
	const built = buildPrompt(novelAiArtists(promptText));
	const model = resolveModel(baseModel, effort);
	return buildRequest({
		...params,
		...model !== baseModel ? MEDIUM_PARAMS : {},
		model,
		prompt: joinTags(MODES[mode].prefix, built.base, quality),
		undesired: joinTags(ucPreset?.tags ?? "", built.undesired),
		characters: built.characters,
		...size,
		samples,
		seed
	});
}
var withRecordLoras = (record, text) => isComfyRecord(record) ? withDropdownLoras(text, workflowLoras(record.workflow)) : text;
function restoreGenerationSettings(record, withSeed, imageSeed) {
	if (isComfyRecord(record)) {
		const { workflow } = record;
		const nodes = findNodes(workflow);
		const workflowNodes = Object.values(workflow);
		const model = recordModel(record);
		if (!model) return;
		const easyCacheNode = workflowNodes.find((node) => node.class_type === "EasyCache");
		const sampler = workflow[nodes.sampler].inputs;
		const latent = workflow[nodes.latent].inputs;
		switchModel(model);
		switchLoras(workflowLoras(workflow));
		generationSettings.size = {
			width: latent.width,
			height: latent.height
		};
		generationSettings.samples = latent.batch_size;
		const { params } = generationSettings;
		generationSettings.params = {
			...params,
			steps: sampler.steps,
			scale: sampler.cfg,
			sampler: sampler.sampler_name,
			scheduler: sampler.scheduler,
			seed: withSeed ? imageSeed ?? sampler.seed : params.seed,
			easyCache: easyCacheNode ? {
				enabled: true,
				reuseThreshold: easyCacheNode.inputs.reuse_threshold,
				startPercent: easyCacheNode.inputs.start_percent,
				endPercent: easyCacheNode.inputs.end_percent
			} : {
				...params.easyCache,
				enabled: false
			}
		};
		return;
	}
	const model = MODELS.find((novelai) => novelai.id === record.model || novelai.mediumId === record.model);
	if (!model) return;
	const medium = record.model === model.mediumId;
	switchModel(model.id);
	generationSettings.effort = medium ? "medium" : "high";
	const { parameters } = record;
	generationSettings.size = {
		width: parameters.width,
		height: parameters.height
	};
	generationSettings.samples = parameters.n_samples;
	const { params } = generationSettings;
	generationSettings.params = {
		...params,
		scale: parameters.scale,
		...medium ? {} : {
			steps: parameters.steps,
			sampler: parameters.sampler,
			cfg_rescale: parameters.cfg_rescale
		},
		seed: withSeed ? imageSeed ?? parameters.seed : params.seed
	};
}
function imageExtension(bytes) {
	if (bytes[0] === 137 && bytes[1] === 80) return "png";
	if (bytes[0] === 255 && bytes[1] === 216) return "jpg";
	return "webp";
}
function decodeBase64(base64) {
	const binary = atob(base64);
	const bytes = new Uint8Array(binary.length);
	for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index);
	return bytes;
}
function adaptRecordForServer(record, options, server) {
	const copy = JSON.parse(JSON.stringify(record));
	const nodes = findNodes(copy.workflow);
	const loaderInputs = copy.workflow[nodes.loader].inputs;
	const named = String(loaderInputs[nodes.modelInput]);
	const file = options.models.length ? modelFile(named, options) : void 0;
	if (file) loaderInputs[nodes.modelInput] = file;
	for (const [id, node] of Object.entries(copy.workflow)) {
		if (node.class_type !== "LoraLoaderModelOnly" || typeof node.inputs.lora_name !== "string") continue;
		const matched = matchLora(node.inputs.lora_name, options.loras);
		if (matched !== void 0) {
			node.inputs.lora_name = matched;
			continue;
		}
		const missingName = loraName(fileBaseName(node.inputs.lora_name));
		for (const downstream of Object.values(copy.workflow)) {
			const ref = downstream.inputs.model;
			if (Array.isArray(ref) && ref[0] === id) downstream.inputs.model = node.inputs.model;
		}
		delete copy.workflow[id];
		toast.warning(`LoRA "${missingName}" isn't on ${serverLabel(server)}, running without it`);
	}
	const samplerInputs = copy.workflow[nodes.sampler].inputs;
	const samplerName = String(samplerInputs.sampler_name);
	if (options.samplers.length && !options.samplers.includes(samplerName)) {
		const fallback = options.samplers.includes("euler") ? "euler" : options.samplers[0];
		samplerInputs.sampler_name = fallback;
		toast.warning(`Sampler "${samplerName}" isn't on ${serverLabel(server)}, switched to ${fallback}`);
	}
	const schedulerName = String(samplerInputs.scheduler);
	if (options.schedulers.length && !options.schedulers.includes(schedulerName)) {
		const fallback = options.schedulers.includes("simple") ? "simple" : options.schedulers[0];
		samplerInputs.scheduler = fallback;
		toast.warning(`Scheduler "${schedulerName}" isn't on ${serverLabel(server)}, switched to ${fallback}`);
	}
	return copy;
}
async function readReferences(references) {
	const read = async (reference, label) => {
		if (!reference) return null;
		try {
			return {
				name: `reference-${fileBaseName(reference.path)}`,
				bytes: await readFile(reference.path, { baseDir: BaseDirectory.AppData })
			};
		} catch {
			throw new Error(`The ${label} image is gone, pick it again`);
		}
	};
	return {
		base: await read(references.base, "Image2Image"),
		character: await read(references.character, "Precise Reference")
	};
}
async function uploadReferences(server, references, ipAdapters) {
	if (!references) return {};
	const upload = (file) => file ? uploadComfyImage(server, file.name, file.bytes) : void 0;
	if (references.character && !ipAdapters.length) throw new ComfyError(`Precise Reference needs the Anima IP-Adapter nodes and weights on ${serverLabel(server)}`);
	return {
		base: await upload(references.base),
		character: await upload(references.character),
		ipAdapter: ipAdapters.find((file) => /anima/i.test(file)) ?? ipAdapters[0]
	};
}
async function runGeneration(listeners = {}, options = {}) {
	const typedText = expandOverlays(options.promptText ?? prompt.text);
	const promptText = options.shuffle && !options.record ? shuffleTags(typedText, await tagCategories(shuffleLookupTags(typedText))) : typedText;
	const setup = options.setup ?? setupFor(generationSettings.model);
	const isComfy = options.record ? isComfyRecord(options.record) : !!comfyModel(setup.model);
	const categories = !options.record && isComfy && !comfyModel(setup.model)?.asTyped ? await tagCategories(animaLookupTags(promptText)) : void 0;
	const size = { ...options.size ?? generationSettings.size };
	const startedAt = performance.now();
	let record;
	let images;
	let activeServer = null;
	let runningSince = null;
	let loadingMs = 0;
	let loadingSince = null;
	let samplingSince = 0;
	let firstStepAt = null;
	let lastStepAt = 0;
	let lastStep = 0;
	if (isComfy) {
		const tried = /* @__PURE__ */ new Set();
		const movesOn = (error) => error instanceof ComfyUnreachableError && !listeners.signal?.aborted;
		const references = !options.record && options.references ? await readReferences(options.references) : null;
		for (;;) {
			const server = await ensureComfyServer(tried);
			if (!server) throw new ComfyUnreachableError("No reachable ComfyUI server");
			const serverOptions = {
				models: [...comfyOptions.models],
				samplers: [...comfyOptions.samplers],
				schedulers: [...comfyOptions.schedulers],
				loras: [...comfyOptions.loras],
				ipAdapters: [...comfyOptions.ipAdapters]
			};
			let candidateRecord;
			if (options.record) candidateRecord = adaptRecordForServer(options.record, serverOptions, server);
			else {
				const serverSetup = JSON.parse(JSON.stringify(setup));
				reconcileComfySetup(serverSetup, serverOptions, server, { notify: true });
				let uploadedReferences;
				try {
					uploadedReferences = await uploadReferences(server, references, serverOptions.ipAdapters);
				} catch (error) {
					if (!movesOn(error)) throw error;
					comfyServerStatus[server] = "offline";
					tried.add(server);
					continue;
				}
				candidateRecord = buildGeneration({
					...options,
					promptText,
					setup: serverSetup,
					categories,
					uploadedReferences
				});
			}
			runningSince = null;
			loadingMs = 0;
			loadingSince = null;
			samplingSince = 0;
			firstStepAt = null;
			lastStepAt = 0;
			lastStep = 0;
			const seed = candidateRecord.workflow[findNodes(candidateRecord.workflow).sampler].inputs.seed;
			const onstage = (stage) => {
				const now = performance.now();
				if (stage !== "Waiting in queue") runningSince ??= now;
				if (loadingSince !== null) loadingMs += now - loadingSince;
				loadingSince = stage.startsWith("Loading") ? now : null;
				if (stage === "Sampling") samplingSince = now;
				listeners.onstage?.(stage);
			};
			const onprogress = (step, steps) => {
				firstStepAt ??= performance.now();
				lastStepAt = performance.now();
				lastStep = step;
				listeners.onprogress?.(step, steps);
			};
			try {
				images = (await generateComfyImages(server, candidateRecord.workflow, {
					...listeners,
					onstage,
					onprogress
				})).map((image) => ({
					...image,
					seed
				}));
				record = candidateRecord;
				activeServer = server;
				break;
			} catch (error) {
				if (!movesOn(error)) throw error;
				comfyServerStatus[server] = "offline";
				tried.add(server);
				continue;
			}
		}
	} else {
		if (!settings.apiKey) throw new Error("Add your API key in ⚙️ Settings");
		const novelAiRecord = options.record ?? buildGeneration({
			...options,
			promptText,
			setup
		});
		record = novelAiRecord;
		images = (await generateImages(settings.apiKey, novelAiRecord, listeners.onpreview, listeners.onprogress)).map((image) => {
			const bytes = decodeBase64(image.image);
			return {
				bytes,
				extension: imageExtension(bytes),
				seed: image.seed
			};
		});
	}
	const finishedAt = performance.now();
	if (isComfyRecord(record)) for (const lora of workflowLoras(record.workflow)) loraLastUsed[fileBaseName(lora.file)] = Date.now();
	if (!isComfyRecord(record) || firstStepAt !== null) {
		const stepMs = firstStepAt !== null && lastStep > 1 ? (lastStepAt - firstStepAt) / (lastStep - 1) : 0;
		const firstStepLoadingMs = firstStepAt !== null && stepMs > 0 ? Math.max(firstStepAt - samplingSince - 2 * stepMs, 0) : 0;
		recordGenerationTime(timingModel((isComfyRecord(record) ? recordModel(record) : null) ?? setup.model, setup.effort, activeServer), workOf(record), (performance.now() - (runningSince ?? startedAt) - loadingMs - firstStepLoadingMs) / 1e3);
	}
	const dir = `images/${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)}`;
	await mkdir(dir, {
		baseDir: BaseDirectory.AppData,
		recursive: true
	});
	const saved = [];
	for (const image of images) {
		const path = `${dir}/${crypto.randomUUID()}.${image.extension}`;
		await writeFile(path, image.bytes, { baseDir: BaseDirectory.AppData });
		saved.push({
			path,
			seed: image.seed
		});
	}
	const built = buildPrompt(promptText);
	const tags = parseTags(joinTags(built.base, ...built.characters.map((character) => character.prompt)));
	const seconds = (finishedAt - (runningSince ?? startedAt)) / 1e3;
	const { generationId, imageIds } = await saveGeneration(record, promptText, size, tags, saved, await options.groupId ?? null, seconds);
	return {
		generationId,
		images: saved.map((image, index) => ({
			...image,
			id: imageIds[index]
		}))
	};
}
// src/lib/components/ui/spinner/spinner.svelte
function Spinner($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { class: className, role = "status", name, color, stroke, className: legacyClassName, "aria-label": ariaLabel = "Loading", $$slots, $$events, ...restProps } = $$props;
		Loader_circle($$renderer, spread_props([
			{ role },
			name != null ? { name } : {},
			color != null ? { color } : {},
			stroke != null ? { stroke } : {},
			legacyClassName != null ? { className: legacyClassName } : {},
			{
				"aria-label": ariaLabel,
				class: cn$1("size-4 animate-spin", className)
			},
			restProps
		]));
	});
}
// src/lib/components/CollapseTab.svelte
function CollapseTab($$renderer, $$props) {
	let { side, class: className, children, $$slots, $$events, ...rest } = $$props;
	$$renderer.push(`<button${attributes({
		class: clsx$1([
			"absolute z-20 border border-border bg-card text-xs leading-none hover:bg-muted",
			{
				right: "top-2 left-full rounded-r-box border-l-0 px-1 py-2",
				left: "top-2 right-full rounded-l-box border-r-0 px-1 py-2",
				top: "bottom-full left-1/2 -translate-x-1/2 rounded-t-box border-b-0 px-4 py-3"
			}[side],
			className
		]),
		...rest
	})}>`);
	children?.($$renderer);
	$$renderer.push(`<!----></button>`);
}
// src/lib/state/keyboard.svelte.ts
var keyboard = {
	screenHeight: 0,
	height: 0,
	inset: 0
};
var screenWidth = 0;
var androidKeyboardHeight = 0;
function measureKeyboard() {
	const viewport = window.visualViewport;
	const layoutHeight = document.documentElement.clientHeight;
	if (window.innerWidth !== screenWidth) keyboard.screenHeight = layoutHeight;
	keyboard.screenHeight = Math.max(keyboard.screenHeight, layoutHeight);
	screenWidth = window.innerWidth;
	const visibleBottom = !viewport || viewport.scale > 1.01 ? layoutHeight : viewport.height + viewport.offsetTop;
	keyboard.height = Math.max(androidKeyboardHeight, Math.round(keyboard.screenHeight - visibleBottom));
	keyboard.inset = Math.max(androidKeyboardHeight, Math.round(layoutHeight - visibleBottom));
	document.documentElement.style.setProperty("--keyboard-inset", `${keyboard.inset}px`);
}
measureKeyboard();
window.addEventListener("resize", measureKeyboard);
window.visualViewport?.addEventListener("resize", measureKeyboard);
window.visualViewport?.addEventListener("scroll", measureKeyboard);
window.addEventListener("keyboardinset", (event) => {
	androidKeyboardHeight = Math.round(event.detail);
	measureKeyboard();
});
// src/lib/components/BaseSidebar.svelte
function BaseSidebar($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { open = false, icon, title, children, footer } = $$props;
		const isDesktop = new MediaQuery("min-width: 768px");
		let dragHeight = null;
		let drag = null;
		const openHeight = derived(() => Math.max(keyboard.screenHeight * .7 - keyboard.height, 0));
		const height = derived(() => dragHeight ?? (open ? openHeight() : 0));
		const heightStyle = derived(() => dragHeight !== null || !open ? `${height()}px` : `max(calc(100dvh - ${keyboard.screenHeight * .3}px - var(--keyboard-inset, 0px)), 0px)`);
		function startDrag(e) {
			drag = {
				y: e.clientY,
				height: height(),
				moved: false
			};
			e.currentTarget.setPointerCapture(e.pointerId);
		}
		function moveDrag(e) {
			if (!drag) return;
			const delta = drag.y - e.clientY;
			if (Math.abs(delta) > 4) drag.moved = true;
			dragHeight = Math.min(Math.max(drag.height + delta, 0), openHeight());
		}
		let animateHeight = false;
		let animationTimer;
		function animateNextHeight() {
			animateHeight = true;
			clearTimeout(animationTimer);
			animationTimer = setTimeout(() => animateHeight = false, 250);
		}
		function endDrag() {
			if (!drag) return;
			animateNextHeight();
			open = drag.moved ? (dragHeight ?? 0) > openHeight() / 2 : !open;
			drag = null;
			dragHeight = null;
		}
		if (open && !isDesktop.current) $$renderer.push(`<!--[0--><button class="fixed inset-0 z-40 bg-black/30"${attr("aria-label", `Hide ${stringify(title)}`)}></button>`);
		else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--> `);
		if (!settings.sidebarCollapsed || !isDesktop.current) {
			$$renderer.push(`<!--[0--><aside${attr_class(clsx$1([
				"flex shrink-0 flex-col gap-3 bg-card p-2 md:h-full md:w-(--w)",
				"max-md:fixed max-md:inset-x-0 max-md:bottom-(--keyboard-inset,0px) max-md:z-40 max-md:gap-0 max-md:rounded-t-box",
				"max-md:border-t max-md:border-border max-md:pb-[calc(0.5rem+env(safe-area-inset-bottom))]"
			]))}${attr_style("", { "--w": `${stringify(settings.sidebarWidth)}px` })}>`);
			CollapseTab($$renderer, {
				side: "top",
				class: "touch-none text-base md:hidden",
				title: open ? `Hide ${title}` : `Show ${title}`,
				onpointerdown: startDrag,
				onpointermove: moveDrag,
				onpointerup: endDrag,
				onpointercancel: endDrag,
				children: ($$renderer) => {
					$$renderer.push(`<!---->${escape_html(icon)}`);
				},
				$$slots: { default: true }
			});
			$$renderer.push(`<!----> <div${attr_class(clsx$1([
				"flex min-h-0 flex-col gap-3 md:flex-1",
				"max-md:overflow-hidden",
				dragHeight === null && animateHeight && "max-md:transition-[height] max-md:duration-200 max-md:ease-out"
			]))}${attr_style("", { height: isDesktop.current ? void 0 : heightStyle() })}><div class="flex min-h-0 flex-1 flex-col gap-3 overflow-x-hidden overflow-y-auto [scrollbar-width:none] max-md:pb-3">`);
			children($$renderer);
			$$renderer.push(`<!----></div></div> `);
			footer?.($$renderer);
			$$renderer.push(`<!----></aside>`);
		} else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--> <div class="relative z-20 hidden shrink-0 md:block"><div${attr_class(clsx$1(["h-full w-1 bg-muted", !settings.sidebarCollapsed && "cursor-col-resize hover:bg-primary"]))} role="separator" aria-orientation="vertical"></div> `);
		CollapseTab($$renderer, {
			side: "right",
			title: settings.sidebarCollapsed ? "Show sidebar" : "Hide sidebar",
			onclick: () => settings.sidebarCollapsed = !settings.sidebarCollapsed,
			children: ($$renderer) => {
				$$renderer.push(`<!---->${escape_html(settings.sidebarCollapsed ? "▶" : "◀")}`);
			},
			$$slots: { default: true }
		});
		$$renderer.push(`<!----></div>`);
		bind_props($$props, { open });
	});
}
// node_modules/.pnpm/@lucide+svelte@1.84.0_svelte@5.57.3/node_modules/@lucide/svelte/dist/icons/check.svelte
var __iconData = {
	"name": "check",
	"size": 24,
	"node": [["path", { "d": "M20 6 9 17l-5-5" }]]
};
__iconData.node;
function Check($$renderer, $$props) {
	let { $$slots, $$events, ...props } = $$props;
	Icon($$renderer, spread_props([props, { icon: __iconData }]));
}
export { fromStored as $, isIOS as $n, bareTag as $t, imagelessPromptTexts as A, Focus_scope as An, onDestroyEffect as Ar, TIPO_FILES as At, probeComfyServers as B, getEventTargetClosest as Bn, BoxSymbol as Br, fileBaseName as Bt, MODELS as C, forward as Cn, getDataTransitionAttrs as Cr, withLoraList as Ct, getAnlas as D, prev as Dn, getWindow$1 as Dr, qualityPresets as Dt, anlasCost as E, next as En, getDocument as Er, maxSamples as Et, comfyChoices as F, Escape_layer as Fn, MediaQuery as Fr, ANIMA_SAMPLERS as Ft, TAG_COLOURS as G, createId as Gn, isWritableBox as Gr, buildPrompt as Gt, withDropdownLoras as H, Portal as Hn, boxFrom as Hr, normalizeServerAddress as Ht, comfyOptions as I, Dismissible_layer as In, SvelteMap as Ir, ANIMA_SCHEDULERS as It, typeCategory as J, AnimationsComplete as Jn, toReadonlyBox as Jr, highlightLines as Jt, suggestRelatedTags as K, noop as Kn, isWritableSymbol as Kr, characterTags as Kt, comfyServerStatus as L, CONTEXT_MENU_TRIGGER_ATTR as Ln, SvelteSet as Lr, animaChoices as Lt, listGenerations as M, isFocusable as Mn, IsMounted as Mr, isBlacklisted as Mt, saveGeneration as N, isTabbable as Nn, watch as Nr, settings as Nt, resolveModel as O, Scroll_lock as On, afterTick as Or, ucPresets as Ot, anyComfyServerReachable as P, tabbable as Pn, Context as Pr, persisted as Pt, characterCount as Q, isHTMLElement$1 as Qn, tagGroup as Qt, comfyUnavailable as R, debounce as Rn, mergeProps as Rr, animaModel as Rt, MEDIUM_PARAMS as S, backward as Sn, getDataOpenClosed as Sr, withDefaultParams as St, SAMPLERS as T, isValidIndex as Tn, DOMContext as Tr, findPreset as Tt, withoutTurboLora as U, resolveDirProp as Un, boxWith as Ur, fromOldSyntax as Ut, refreshComfyOptions as V, isEventTargetWithin as Vn, boxFlatten as Vr, loraName as Vt, RELATED_TAG_TYPES as W, getBitsConfig as Wn, isBox as Wr, blockEnds as Wt, addChunkOverlays as X, isElement$1 as Xn, orderByGroup as Xt, db as Y, isDisabledElement as Yn, isGenderWord as Yt, changedOverlays as Z, isElementOrSVGElement as Zn, parsePrompt as Zt, GenerationProgress as _, Popper_layer as _n, boolToStrTrueOrUndef as _r, loraStrengths as _t, buildGeneration as a, parseTags as an, ARROW_UP as ar, removeOverlay as at, formatSeconds as b, Floating_layer as bn, getAriaChecked as br, setupFor as bt, estimateSetupSeconds as c, SonnerState as cn, ENTER as cr, takeOverlayVersion as ct, runGeneration as d, cn as dn, META as dr, withSavedCharacterTags as dt, renameSpans as en, isSelectableInput as er, importOverlays as et, setupFromRecord as f, Icon as fn, PAGE_DOWN as fr, generationSettings as ft, workOf as g, Popper_layer_force_mount as gn, boolToStr as gr, loraLastUsed as gt, withSeed as h, cn$1 as hn, boolToEmptyStrOrUndef as hr, loraFirstSeen as ht, Spinner as i, joinTags as in, ARROW_RIGHT as ir, prepareOverlayItems as it, isComfyRecord as j, focusable as jn, Previous as jr, comfyAddresses as jt, getGenerationDetails as k, Text_selection_layer as kn, onMountEffect as kr, RELATED_TAG_SORTS as kt, recordSettings as l, toast as ln, ESCAPE as lr, toStored as lt, withRecordLoras as m, buttonVariants as mn, SHIFT as mr, loraAliases as mt, BaseSidebar as n, formatTags as nn, ARROW_DOWN as nr, overlayStore as nt, comfyPasses as o, tagKey as on, CAPS_LOCK as or, saveSuggestion as ot, timingModel as p, Button as pn, PAGE_UP as pr, isTurboModel as pt, tagCategories as q, PresenceManager as qn, simpleBox as qr, genderOf as qt, CollapseTab as r, groupSameTags as rn, ARROW_LEFT as rr, overlaySuggestions as rt, estimateRecordSeconds as s, Loader_circle as sn, CONTROL as sr, setOverlayText as st, Check as t, tagKeys as tn, isTouch as tr, overlayAdditions as tt, restoreGenerationSettings as u, toastState as un, HOME as ur, withNewSyntax as ut, estimateGenerationSeconds as v, Floating_layer_anchor as vn, boolToTrueOrUndef as vr, prompt as vt, MODES as w, getNextMatch as wn, attachRef as wr, RESOLUTIONS as wt, recordTime as x, Hidden_input as xn, getDataChecked as xr, switchModel as xt, estimateTime as y, getFloatingContentCSSVars as yn, createBitsAttrs as yr, resetModelSettings as yt, handleUnreachable as z, CustomEventDispatcher as zn, executeCallbacks as zr, comfyModel as zt };
