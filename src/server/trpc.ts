import { initTRPC, TRPCError } from "@trpc/server";
import type { Session } from "next-auth";
import superjson from "superjson";
import { ACCOUNT_READ_ONLY } from "@/lib/account-lifecycle";
import { isReadOnly } from "@/server/account-status";
import { runWriting } from "@/server/request-context";
import { sessionIsActive } from "@/server/session";

/**
 * Still allowed while read-only: account settings (profile, password,
 * notifications, deleting the account) and deleting your own tree.
 */
const READ_ONLY_ALLOWED = (path: string) => path.startsWith("users.") || path === "trees.delete";

export interface TRPCContext {
  session: Session | null;
}

const t = initTRPC.context<TRPCContext>().create({ transformer: superjson });

export const router = t.router;
export const createCallerFactory = t.createCallerFactory;
export const publicProcedure = t.procedure;
export const protectedProcedure = t.procedure.use(async ({ ctx, next, type, path }) => {
  if (!ctx.session?.user?.id) throw new TRPCError({ code: "UNAUTHORIZED" });
  // A JWT can outlive its user or be signed out elsewhere; the client sends these to /api/session-expired.
  if (!(await sessionIsActive(ctx.session.user.id, ctx.session.user.sid))) {
    throw new TRPCError({ code: "UNAUTHORIZED", message: "Session expired" });
  }
  // Narrow the session so procedures can use ctx.session.user.id directly.
  const narrowed = { ...ctx, session: ctx.session };
  if (type !== "mutation") return next({ ctx: narrowed });

  // After the free year an unpaid account can read but not change anything.
  if (!READ_ONLY_ALLOWED(path) && (await isReadOnly(ctx.session.user.id))) {
    throw new TRPCError({ code: "FORBIDDEN", message: ACCOUNT_READ_ONLY });
  }
  // Marks the request as a write, so assertTreeAccess refuses locked trees.
  return runWriting(() => next({ ctx: narrowed }));
});
