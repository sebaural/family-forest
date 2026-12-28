import { TRPCClientError, type TRPCLink } from "@trpc/client";
import { observable } from "@trpc/server/observable";
import { DemoError, type DemoStore } from "@/lib/demo/demo-store";
import type { AppRouter } from "@/server/routers/_app";

/** Answers every tRPC call from the demo's store. It never makes a request. */
export function demoLink(store: DemoStore): TRPCLink<AppRouter> {
  const procedures = new Map<string, (input: never) => unknown>(
    Object.entries(store).flatMap(([router, handlers]) =>
      Object.entries(handlers).map(([name, handler]) => [`${router}.${name}`, handler] as const),
    ),
  );

  return () =>
    ({ op }) =>
      observable((observer) => {
        try {
          const handler = procedures.get(op.path);
          if (!handler) throw new DemoError("PRECONDITION_FAILED", "This isn't available in the demo.");
          observer.next({ result: { type: "data", data: handler(op.input as never) } });
          observer.complete();
        } catch (cause) {
          const code = cause instanceof DemoError ? cause.code : "INTERNAL_SERVER_ERROR";
          const message = cause instanceof Error ? cause.message : "Something went wrong";
          // The shape of a server error, so getErrorMessage shows its text.
          const error = { message, code: -32600, data: { code, httpStatus: 400, path: op.path } };
          observer.error(new TRPCClientError(message, { result: { error } as never }));
        }
      });
}
