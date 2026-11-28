import "server-only";
import type { DigestTree } from "@/emails/DigestEmail";
import { db } from "@/lib/db";
import { appUrl, sendDigestEmail } from "@/lib/email";

const DIGEST_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;
const ENTRIES_PER_TREE = 20;

export interface DigestPlanEntry {
  userId: string;
  email: string;
  trees: { treeId: string; entries: number }[];
}

export interface DigestResult {
  since: string;
  treesWithActivity: number;
  recipients: DigestPlanEntry[];
  sent: number;
  failed: number;
  dryRun: boolean;
}

/** e.g. "Nov 27, 17:03 UTC": entries span a week, so the date matters. */
function whenUtc(date: Date): string {
  const formatted = date.toLocaleString("en-US", {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  return `${formatted} UTC`;
}

/**
 * Weekly digest: for each tree with activity in the last 7 days, emails its
 * owner if they have the digest on. Only owners get it, because the activity
 * log is owner-only in the app; collaborators (Editors, Viewers) never do.
 * It lists every change in the tree, the owner's own included; trees with no
 * activity in the window are skipped, so owners with nothing to report aren't
 * emailed.
 */
export async function runDigest(options: { dryRun?: boolean; now?: Date } = {}): Promise<DigestResult> {
  const now = options.now ?? new Date();
  const since = new Date(now.getTime() - DIGEST_WINDOW_MS);

  const trees = await db.familyTree.findMany({
    where: {
      owner: { digestEnabled: true },
      activity: { some: { createdAt: { gte: since, lt: now } } },
    },
    select: {
      id: true,
      name: true,
      owner: { select: { id: true, email: true, name: true, digestEnabled: true } },
      activity: {
        where: { createdAt: { gte: since, lt: now } },
        orderBy: { createdAt: "asc" },
        select: { description: true, createdAt: true },
      },
    },
  });

  type Person = { id: string; email: string; name: string | null };
  const byRecipient = new Map<string, { person: Person; trees: (DigestTree & { treeId: string })[] }>();

  for (const tree of trees) {
    const person = tree.owner;
    const entries = tree.activity;
    if (entries.length === 0) continue;

    const shown = entries.slice(-ENTRIES_PER_TREE);
    const recipient = byRecipient.get(person.id) ?? { person, trees: [] };
    recipient.trees.push({
      treeId: tree.id,
      treeName: tree.name,
      treeUrl: appUrl(`/tree/${tree.id}`),
      entries: shown.map((entry) => ({ description: entry.description, at: whenUtc(entry.createdAt) })),
      more: entries.length - shown.length,
    });
    byRecipient.set(person.id, recipient);
  }

  const recipients = Array.from(byRecipient.values());
  let sent = 0;
  let failed = 0;
  if (!options.dryRun) {
    for (const { person, trees: digestTrees } of recipients) {
      const ok = await sendDigestEmail({
        to: person.email,
        name: person.name,
        trees: digestTrees,
      });
      if (ok) sent++;
      else failed++;
    }
  }

  return {
    since: since.toISOString(),
    treesWithActivity: trees.length,
    recipients: recipients.map(({ person, trees: digestTrees }) => ({
      userId: person.id,
      email: person.email,
      trees: digestTrees.map((tree) => ({ treeId: tree.treeId, entries: tree.entries.length + tree.more })),
    })),
    sent,
    failed,
    dryRun: options.dryRun ?? false,
  };
}
