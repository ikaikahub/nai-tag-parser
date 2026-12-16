import { E as escape_html } from "../../chunks/internal.js";
import { t as page } from "../../chunks/state.js";
// node_modules/.pnpm/@sveltejs+kit@2.70.3_@svelt_2d590294eeb4bd07e1fdf38d1f65ba21/node_modules/@sveltejs/kit/src/runtime/components/svelte-5/error.svelte
function Error($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		$$renderer.push(`<h1>${escape_html(page.status)}</h1> <p>${escape_html(page.error?.message)}</p>`);
	});
}
export { Error as default };
