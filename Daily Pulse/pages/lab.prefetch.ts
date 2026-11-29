import type { PagePrefetchFn } from "@floot/prefetch";

/** Preview-only tool: no server render. */
export const prefetch: PagePrefetchFn = async () => ({ render: false });