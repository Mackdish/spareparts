import { defineCloudflareConfig } from "@opennextjs/cloudflare";

// All storefront pages are rendered per request (they read the My Garage cookie),
// so no incremental (ISR) cache bucket is needed.
export default defineCloudflareConfig({});
