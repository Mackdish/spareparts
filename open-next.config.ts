import { defineCloudflareConfig } from "@opennextjs/cloudflare";

// All storefront pages are rendered per request (they read the My Garage cookie),
// so no incremental (ISR) cache bucket is needed.
const config = defineCloudflareConfig({});

// `npm run build` runs the OpenNext build (so Cloudflare's default
// "npm run build" + "npx wrangler deploy" settings work). OpenNext in turn
// needs the plain Next.js build, which is `npm run build:next`.
config.buildCommand = "npm run build:next";

export default config;
