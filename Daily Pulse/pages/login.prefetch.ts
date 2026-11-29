import type { PagePrefetchFn } from "@floot/prefetch";

/** Sign-in form: no server render. */
export const prefetch: PagePrefetchFn = async () => ({ render: false });