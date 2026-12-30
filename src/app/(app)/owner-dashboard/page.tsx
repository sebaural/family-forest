import { format } from "date-fns";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { mutedText } from "@/components/ui/styles";
import { UserAvatar } from "@/components/user/UserAvatar";
import { auth } from "@/lib/auth";
import { sessionExpiredPath, sessionIsActive } from "@/server/session";
import { getSiteOverview, isSiteOwner, type SiteUser } from "@/server/site-owner";

export const metadata: Metadata = {
  title: "Owner dashboard · FamilyForest",
  robots: { index: false, follow: false },
};

// Always rendered for the current request: never cached or prerendered.
export const dynamic = "force-dynamic";

const day = (date: Date) => format(date, "MMM d, yyyy");
const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function access(entry: { role: "EDITOR" | "VIEWER"; approvedAt: Date | null }): string {
  const role = entry.role === "EDITOR" ? "Editor" : "Viewer";
  return entry.approvedAt ? role : `${role}, awaiting approval`;
}

function UserCard({ user }: { user: SiteUser }) {
  return (
    <li className="space-y-4 rounded-lg border border-gray-200 p-4 dark:border-gray-800">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
        <div className="flex min-w-0 items-center gap-3">
          <UserAvatar name={user.name} email={user.email} src={user.image} />
          <div className="min-w-0">
            <h2 className="break-words font-semibold">{user.name ?? "No name"}</h2>
            <p className={`${mutedText} break-all`}>{user.email}</p>
          </div>
        </div>
        <div className={`${mutedText} sm:text-right`}>
          <p>Joined {day(user.joinedAt)}</p>
          <p>Last active: {user.lastActiveAt ? day(user.lastActiveAt) : "Never"}</p>
        </div>
      </div>

      {user.trees.length === 0 && user.sharedWithThem.length === 0 && <p className={mutedText}>No trees</p>}

      {user.trees.length > 0 && (
        <section>
          <h3 className="text-sm font-medium">Their trees</h3>
          <ul className="mt-2 space-y-3">
            {user.trees.map((tree) => (
              <li key={tree.id} className="border-l-2 border-emerald-600 pl-3">
                <p className="break-words font-medium">{tree.name}</p>
                <p className={mutedText}>
                  {count(tree._count.members, "person", "people")} · Created {day(tree.createdAt)}
                </p>
                <p className={`${mutedText} break-words`}>
                  {tree.collaborators.length === 0
                    ? "Not shared"
                    : `Shared with ${tree.collaborators
                        .map((entry) => `${entry.user.name ?? entry.user.email} (${access(entry)})`)
                        .join(", ")}`}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {user.sharedWithThem.length > 0 && (
        <section>
          <h3 className="text-sm font-medium">Shared with them</h3>
          <ul className="mt-2 space-y-3">
            {user.sharedWithThem.map((entry) => (
              <li key={entry.tree.id} className="border-l-2 border-gray-300 pl-3 dark:border-gray-700">
                <p className="break-words font-medium">{entry.tree.name}</p>
                <p className={`${mutedText} break-words`}>
                  Owner: {entry.tree.owner.name ?? entry.tree.owner.email} · {access(entry)}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </li>
  );
}

/** Private to the website owner. Everyone else gets the ordinary "Page not found". */
export default async function OwnerDashboardPage() {
  const session = await auth();
  if (!session?.user) redirect("/auth/sign-in?callbackUrl=%2Fowner-dashboard");
  // Before the session check, so other accounts can't tell this page exists.
  if (!isSiteOwner(session.user.id)) notFound();
  if (!(await sessionIsActive(session.user.id, session.user.sid))) {
    redirect(sessionExpiredPath("/owner-dashboard"));
  }

  const { totals, users } = await getSiteOverview();
  const stats = [
    { label: "Users", value: totals.users },
    { label: "Trees", value: totals.trees },
    { label: "People in trees", value: totals.people },
  ];

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 space-y-6 px-4 py-8">
      <div>
        <h1 className="text-2xl font-semibold">Owner dashboard</h1>
        <p className={mutedText}>Everyone with an account and their trees. Only you can see this page.</p>
      </div>
      <dl className="grid grid-cols-3 gap-3">
        {stats.map(({ label, value }) => (
          <div key={label} className="flex flex-col-reverse justify-end rounded-lg border border-gray-200 p-4 dark:border-gray-800">
            <dt className={mutedText}>{label}</dt>
            <dd className="text-2xl font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
      <ul className="space-y-4">
        {users.map((user) => (
          <UserCard key={user.id} user={user} />
        ))}
      </ul>
    </main>
  );
}
