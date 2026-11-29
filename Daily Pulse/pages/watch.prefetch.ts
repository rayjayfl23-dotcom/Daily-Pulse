import type { PagePrefetchFn } from "@floot/prefetch";

/** App screen: no server render (crawlers get the app-wide preview); the browser renders it as before. */
export const prefetch: PagePrefetchFn = async () => ({ render: false });