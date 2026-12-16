
import root from '../root.js';
import { set_building, set_prerendering } from '$app/env/internal';
import { set_assets } from '$app/paths/internal/server';
import { set_manifest, set_read_implementation } from '__sveltekit/server';
import { set_private_env, set_public_env } from '../../../node_modules/.pnpm/@sveltejs+kit@2.70.3_@svelt_2d590294eeb4bd07e1fdf38d1f65ba21/node_modules/@sveltejs/kit/src/runtime/shared-server.js';
import error from '../shared/error-template.js';

export const options = {
	app_template_contains_nonce: false,
	async: false,
	csp: {"mode":"auto","directives":{"upgrade-insecure-requests":false,"block-all-mixed-content":false},"reportOnly":{"upgrade-insecure-requests":false,"block-all-mixed-content":false}},
	csrf_check_origin: true,
	csrf_trusted_origins: [],
	embedded: false,
	env_public_prefix: 'PUBLIC_',
	env_private_prefix: '',
	hash_routing: false,
	hooks: null, // added lazily, via `get_hooks`
	preload_strategy: "modulepreload",
	root,
	service_worker: false,
	service_worker_options: undefined,
	server_error_boundaries: false,
	templates: {
		app: ({ head, body, assets, nonce, env }) => "<!doctype html>\r\n<html lang=\"en\">\r\n  <head>\r\n    <meta charset=\"utf-8\" />\r\n    <link rel=\"icon\" href=\"" + assets + "/favicon.png\" />\r\n    <meta name=\"viewport\" content=\"width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover, interactive-widget=resizes-content\" />\r\n    <title>Bocchi Tagger</title>\r\n    <!-- the loading screen is plain HTML so it shows before any JavaScript, +layout.svelte fades it out -->\r\n    <style>\r\n      #splash {\r\n        position: fixed;\r\n        inset: 0;\r\n        z-index: 100;\r\n        display: flex;\r\n        flex-direction: column;\r\n        align-items: center;\r\n        justify-content: center;\r\n        gap: 1rem;\r\n        background: #13152c;\r\n        color: #f2f2f7;\r\n        font: 600 1.1rem system-ui, sans-serif;\r\n        transition: opacity 250ms ease-out;\r\n      }\r\n      #splash.leaving {\r\n        opacity: 0;\r\n        pointer-events: none;\r\n      }\r\n      #splash .icon {\r\n        width: 6rem;\r\n        height: 6rem;\r\n        border-radius: 50%;\r\n        animation: splash-pulse 900ms ease-in-out infinite alternate;\r\n      }\r\n      @keyframes splash-pulse {\r\n        from { transform: scale(0.94); opacity: 0.75; }\r\n        to { transform: scale(1); opacity: 1; }\r\n      }\r\n\r\n      #splash-error {\r\n        max-width: 90%;\r\n        max-height: 40%;\r\n        overflow: auto;\r\n        font: 400 0.75rem monospace;\r\n        white-space: pre-wrap;\r\n        word-break: break-word;\r\n      }\r\n\r\n      @media (prefers-reduced-motion: reduce) {\r\n        #splash * { animation: none !important; }\r\n      }\r\n    </style>\r\n    " + head + "\r\n  </head>\r\n  <body data-sveltekit-preload-data=\"hover\">\r\n    <div id=\"splash\">\r\n      <img class=\"icon\" src=\"" + assets + "/icon-192.png\" alt=\"\" />\r\n      <span>Bocchi Tagger</span>\r\n      <pre id=\"splash-error\"></pre>\r\n    </div>\r\n    <!-- a startup that fails or stalls says why on the loading screen, a phone or tablet has no console to look in -->\r\n    <script>\r\n      (() => {\r\n        let lastError = '';\r\n        const show = (error) => {\r\n          lastError = error && error.stack ? `${error}\\n\\n${error.stack}` : String((error && error.message) || error);\r\n          const output = document.getElementById('splash-error');\r\n          if (output) output.textContent = lastError;\r\n        };\r\n        addEventListener('error', (event) => show(event.error || event.message || `Couldn't load ${event.target.src || event.target.href}`), true);\r\n        addEventListener('unhandledrejection', (event) => show(event.reason));\r\n        // SvelteKit catches a page that fails to load and only logs it\r\n        const log = console.error;\r\n        console.error = (...values) => {\r\n          show(values[0]);\r\n          log(...values);\r\n        };\r\n        setTimeout(() => {\r\n          const output = document.getElementById('splash-error');\r\n          if (output && !lastError) output.textContent = `Still loading after 20 seconds\\n${navigator.userAgent}`;\r\n        }, 20000);\r\n      })();\r\n    </script>\r\n    <div style=\"display: contents\">" + body + "</div>\r\n  </body>\r\n</html>\r\n",
		error
	},
	version_hash: "1ylhaz9"
};

export async function get_hooks() {
	let handle;
	let handleFetch;
	let handleError;
	let handleValidationError;
	let init;
	

	let reroute;
	let transport;
	

	return {
		handle,
		handleFetch,
		handleError,
		handleValidationError,
		init,
		reroute,
		transport
	};
}

export { set_assets, set_building, set_manifest, set_prerendering, set_private_env, set_public_env, set_read_implementation };
