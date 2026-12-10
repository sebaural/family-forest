import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";

/**
 * Per-request facts the tRPC middleware knows and deeper helpers need without
 * threading them through every call: whether this request changes data, so
 * assertTreeAccess can refuse writes to a locked tree.
 */
const store = new AsyncLocalStorage<{ writing: boolean }>();

export const runWriting = <T>(fn: () => T): T => store.run({ writing: true }, fn);

export const isWriting = (): boolean => store.getStore()?.writing ?? false;
