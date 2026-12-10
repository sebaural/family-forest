import { NextResponse, type NextRequest } from "next/server";
import { rejectCronRequest } from "@/server/cron-auth";
import { runAccountExpiry } from "@/server/account-expiry";

export const dynamic = "force-dynamic";

/**
 * Daily Vercel Cron, 03:00 UTC (vercel.json): free-year reminders, the
 * read-only notice, and deletion of accounts 30 days after their free year.
 * `?dryRun=1` lists what would happen, without sending or deleting;
 * `&now=<ISO date>` (dry runs only) previews another day.
 */
export async function GET(request: NextRequest) {
  const rejected = rejectCronRequest(request);
  if (rejected) return rejected;

  const params = request.nextUrl.searchParams;
  const dryRun = params.get("dryRun") === "1";
  const nowParam = dryRun ? params.get("now") : null;
  const now = nowParam ? new Date(nowParam) : new Date();
  if (Number.isNaN(now.getTime())) return NextResponse.json({ error: "Invalid now" }, { status: 400 });

  const result = await runAccountExpiry({ dryRun, now });
  if (!dryRun) {
    console.info("Account expiry run", {
      reminded: result.reminded,
      locked: result.locked,
      deleted: result.deleted,
      failed: result.failed,
    });
  }
  return NextResponse.json(result);
}
