"use client";

import { useState } from "react";
import { PlanLimitBanner } from "@/components/PlanLimitBanner";
import { Dialog } from "@/components/ui/Dialog";
import { Spinner } from "@/components/ui/Spinner";
import {
  errorText,
  inputClass,
  mutedText,
  primaryButton,
  secondaryButton,
} from "@/components/ui/styles";
import { getErrorMessage } from "@/lib/trpc-error";
import { trpc } from "@/trpc/client";
import type { TreeDetails } from "@/trpc/types";

type Role = "EDITOR" | "VIEWER";

const roleLabel = { OWNER: "Owner", EDITOR: "Editor", VIEWER: "Viewer" } as const;

function Avatar({ name, email, image }: { name: string | null; email: string; image: string | null }) {
  if (image) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- OAuth avatar hosts vary
      <img src={image} alt="" referrerPolicy="no-referrer" className="h-8 w-8 shrink-0 rounded-full object-cover" />
    );
  }
  return (
    <span
      aria-hidden
      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gray-200 text-xs font-semibold uppercase dark:bg-gray-800"
    >
      {(name ?? email).charAt(0)}
    </span>
  );
}

function PersonRow({
  name,
  email,
  image,
  role,
  status,
  action,
  roleControl,
}: {
  name: string | null;
  email: string;
  image: string | null;
  role: keyof typeof roleLabel;
  status?: "pending" | "accepted" | "awaiting_approval";
  action?: React.ReactNode;
  /** Replaces the role badge, e.g. the owner's role picker. */
  roleControl?: React.ReactNode;
}) {
  return (
    <li className="flex items-center gap-3 py-2">
      <Avatar name={name} email={email} image={image} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{name ?? email}</p>
        {name && <p className={`truncate text-xs ${mutedText}`}>{email}</p>}
      </div>
      {roleControl ?? (
        <span className="rounded bg-gray-100 px-2 py-0.5 text-xs dark:bg-gray-800">{roleLabel[role]}</span>
      )}
      {status && (
        <span
          className={
            status !== "accepted"
              ? "rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-900 dark:bg-amber-950 dark:text-amber-200"
              : "rounded-full bg-emerald-100 px-2 py-0.5 text-xs text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200"
          }
        >
          {status === "pending" ? "Pending" : status === "accepted" ? "Accepted" : "Awaiting approval"}
        </span>
      )}
      {action}
    </li>
  );
}

function CopyLink({ url, label = "Copy invite link" }: { url: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex gap-2">
      <input readOnly value={url} aria-label="Share link" className={`${inputClass} text-xs`} onFocus={(e) => e.target.select()} />
      <button
        type="button"
        className={secondaryButton}
        onClick={() => {
          void navigator.clipboard.writeText(url).then(() => setCopied(true));
        }}
      >
        {copied ? "Copied" : label}
      </button>
    </div>
  );
}

/** Owner only: the tree's reusable share link, with reset and turn-off. */
function JoinLinkSection({ treeId }: { treeId: string }) {
  const utils = trpc.useUtils();
  const link = trpc.joinLink.get.useQuery({ treeId });
  const update = {
    onSuccess: ({ url }: { url: string | null }) =>
      utils.joinLink.get.setData({ treeId }, (old) => old && { ...old, url }),
  };
  const enable = trpc.joinLink.enable.useMutation(update);
  const reset = trpc.joinLink.reset.useMutation(update);
  const disable = trpc.joinLink.disable.useMutation(update);
  const busy = enable.isPending || reset.isPending || disable.isPending;
  const error = link.error ?? enable.error ?? reset.error ?? disable.error;
  const url = link.data?.url;

  return (
    <section className="space-y-2">
      <h3 className="text-sm font-semibold">Share link</h3>
      <p className={`text-xs ${mutedText}`}>
        Anyone with this link can ask to join as a viewer. You approve each request.
      </p>
      {url ? (
        <>
          <CopyLink url={url} label="Copy link" />
          <div className="flex gap-3 text-sm">
            <button
              type="button"
              disabled={busy}
              onClick={() => reset.mutate({ treeId })}
              className="text-emerald-700 hover:underline disabled:opacity-50 dark:text-emerald-400"
            >
              Reset link
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => disable.mutate({ treeId })}
              className="text-red-600 hover:underline disabled:opacity-50 dark:text-red-400"
            >
              Turn off
            </button>
            {busy && <Spinner />}
          </div>
          <p className={`text-xs ${mutedText}`}>Resetting or turning off stops the old link from working.</p>
        </>
      ) : (
        link.data && (
          <button
            type="button"
            disabled={busy}
            onClick={() => enable.mutate({ treeId })}
            className={secondaryButton}
          >
            {busy && <Spinner />}
            Turn on share link
          </button>
        )
      )}
      {error && (
        <p role="alert" className={errorText}>
          {getErrorMessage(error)}
        </p>
      )}
    </section>
  );
}

/**
 * Everyone can invite. The owner and editors pick the role; viewers invite viewers
 * only. Invites from anyone but the owner wait for the owner's approval. The owner
 * manages everyone; others can withdraw their own invites.
 */
function ShareView({ tree }: { tree: TreeDetails }) {
  const isOwner = tree.role === "OWNER";
  const canInviteEditors = tree.role !== "VIEWER";
  // Only editors count toward the plan's collaborator cap; viewers are unlimited.
  const editorCount = tree.collaborators.filter((c) => c.role === "EDITOR").length;
  const atCap = editorCount >= tree.collaboratorLimit;
  const utils = trpc.useUtils();
  // Only the owner and editors see who has access (the server enforces it too).
  const canSeeAccess = tree.role !== "VIEWER";
  const access = trpc.invitations.list.useQuery({ treeId: tree.id }, { enabled: canSeeAccess });
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>(atCap ? "VIEWER" : "EDITOR");
  const [sent, setSent] = useState<{ email: string; url: string; emailSent: boolean } | null>(null);

  const refresh = () => {
    void utils.invitations.list.invalidate({ treeId: tree.id });
    void utils.trees.get.invalidate({ treeId: tree.id });
  };
  const send = trpc.invitations.send.useMutation({
    onSuccess: (result, variables) => {
      setSent({ email: variables.email, url: result.inviteUrl, emailSent: result.emailSent });
      setEmail("");
      refresh();
    },
  });
  const revoke = trpc.invitations.revoke.useMutation({ onSuccess: refresh });
  const decide = trpc.approvals.decide.useMutation({
    onSuccess: () => {
      refresh();
      void utils.approvals.list.invalidate();
      void utils.approvals.count.invalidate();
    },
  });
  const changeRole = trpc.invitations.setRole.useMutation({ onSuccess: refresh });
  const limitMessage = (error: { message: string } | null) =>
    error?.message === "COLLABORATOR_LIMIT"
      ? "This tree has reached its editor limit."
      : error && getErrorMessage(error);
  const actionError = limitMessage(revoke.error ?? decide.error ?? changeRole.error);

  const sendError = limitMessage(send.error);

  return (
    <div className="space-y-6">
      {isOwner && <JoinLinkSection treeId={tree.id} />}
      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          setSent(null);
          send.mutate({ treeId: tree.id, email, role: canInviteEditors ? role : "VIEWER" });
        }}
      >
        <label className="block space-y-1">
          <span className="text-sm font-medium">Invite by email</span>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@example.com"
            className={inputClass}
          />
        </label>
        {!isOwner && (
          <p className={`text-xs ${mutedText}`}>
            {canInviteEditors
              ? "People you invite join once the owner approves."
              : "People you invite join as viewers once the owner approves."}
          </p>
        )}
        <div className="flex gap-2">
          {canInviteEditors && (
            <select
              aria-label="Role"
              value={role}
              onChange={(e) => setRole(e.target.value as Role)}
              className={`${inputClass} w-auto`}
            >
              <option value="EDITOR" disabled={atCap}>
                Editor
              </option>
              <option value="VIEWER">Viewer</option>
            </select>
          )}
          <button
            type="submit"
            disabled={(canInviteEditors && role === "EDITOR" && atCap) || send.isPending}
            className={primaryButton}
          >
            {send.isPending && <Spinner />}
            Send invite
          </button>
        </div>
        {isOwner && (
          <PlanLimitBanner current={editorCount} limit={tree.collaboratorLimit} resource="collaborators" />
        )}
        {!isOwner && canInviteEditors && atCap && (
          <p className={`text-xs ${mutedText}`}>All editor seats are taken; you can still invite viewers.</p>
        )}
        {sendError && (
          <p role="alert" className={errorText}>
            {sendError}
          </p>
        )}
        {sent && (
          <div role="status" className="space-y-2">
            <p className={mutedText}>
              {sent.emailSent
                ? `Invite emailed to ${sent.email}. You can also share the link:`
                : `Invite created for ${sent.email}. Send them this link:`}
            </p>
            <CopyLink url={sent.url} />
            <p className={`text-xs ${mutedText}`}>
              The link expires in 7 days and only works for {sent.email}.
            </p>
          </div>
        )}
      </form>

      {canSeeAccess && (
        <section className="space-y-1">
          <h3 className="text-sm font-semibold">People with access</h3>
          <ul className="divide-y divide-gray-200 dark:divide-gray-800">
            <PersonRow name={tree.owner.name} email={tree.owner.email} image={tree.owner.image} role="OWNER" />
            {access.data?.entries.map((entry) => (
              <PersonRow
                key={entry.key}
                name={entry.name}
                email={entry.email}
                image={entry.image}
                role={entry.role}
                status={entry.status}
                roleControl={
                  // Only the owner changes roles, and only of people who have joined.
                  isOwner && entry.kind === "collaborator" && entry.status === "accepted" ? (
                    <select
                      aria-label={`Role of ${entry.name ?? entry.email}`}
                      value={entry.role}
                      disabled={changeRole.isPending}
                      onChange={(event) =>
                        changeRole.mutate({
                          treeId: tree.id,
                          userId: entry.userId,
                          role: event.target.value as Role,
                        })
                      }
                      className="rounded border border-gray-300 bg-transparent px-1 py-0.5 text-xs dark:border-gray-700"
                    >
                      <option value="EDITOR" disabled={atCap && entry.role !== "EDITOR"}>
                        Editor
                      </option>
                      <option value="VIEWER">Viewer</option>
                    </select>
                  ) : undefined
                }
                action={
                  entry.status === "awaiting_approval" && entry.kind === "collaborator" ? (
                    <span className="flex gap-2">
                      <button
                        type="button"
                        disabled={decide.isPending}
                        onClick={() => decide.mutate({ treeId: tree.id, userId: entry.userId, approve: true })}
                        className="text-sm text-emerald-700 hover:underline dark:text-emerald-400"
                      >
                        Agree
                      </button>
                      <button
                        type="button"
                        disabled={decide.isPending}
                        onClick={() => decide.mutate({ treeId: tree.id, userId: entry.userId, approve: false })}
                        className="text-sm text-red-600 hover:underline dark:text-red-400"
                      >
                        Decline
                      </button>
                    </span>
                  ) : entry.canRevoke ? (
                    <button
                      type="button"
                      disabled={revoke.isPending}
                      aria-label={`Remove ${entry.name ?? entry.email}`}
                      onClick={() =>
                        revoke.mutate(
                          entry.kind === "invitation"
                            ? { kind: "invitation", invitationId: entry.invitationId }
                            : { kind: "collaborator", treeId: tree.id, userId: entry.userId },
                        )
                      }
                      className="text-sm text-red-600 hover:underline dark:text-red-400"
                    >
                      Remove
                    </button>
                  ) : null
                }
              />
            ))}
          </ul>
          {access.isPending && <p className={mutedText}>Loading…</p>}
          {access.error && (
            <p role="alert" className={errorText}>
              {getErrorMessage(access.error)}
            </p>
          )}
          {actionError && (
            <p role="alert" className={errorText}>
              {actionError}
            </p>
          )}
        </section>
      )}
    </div>
  );
}

export function ShareDialog({
  tree,
  open,
  onClose,
}: {
  tree: TreeDetails;
  open: boolean;
  onClose: () => void;
}) {
  return (
    <Dialog open={open} onClose={onClose} title={`Share “${tree.name}”`}>
      <ShareView tree={tree} />
      <div className="mt-6 flex justify-end">
        <button type="button" onClick={onClose} className={secondaryButton}>
          Done
        </button>
      </div>
    </Dialog>
  );
}
