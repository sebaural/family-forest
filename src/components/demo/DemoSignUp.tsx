"use client";

import Link from "next/link";
import { useDemo } from "@/components/demo/demo-context";
import { Dialog } from "@/components/ui/Dialog";
import { mutedText, primaryButton, secondaryButton } from "@/components/ui/styles";

function DemoCta({ className = "" }: { className?: string }) {
  const signedIn = useDemo()?.signedIn;
  return (
    <Link
      href={signedIn ? "/tree" : "/auth/sign-up"}
      prefetch={signedIn ? false : undefined}
      className={`${primaryButton} whitespace-nowrap ${className}`}
    >
      {signedIn ? "Go to your trees" : "Build your free tree"}
    </Link>
  );
}

/** Slim bar under the demo's toolbar. */
export function DemoNotice() {
  return (
    <div
      role="note"
      className="flex shrink-0 items-center justify-between gap-3 border-b border-emerald-200 bg-emerald-50 px-4 py-1.5 text-sm text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-100"
    >
      <p>
        <strong className="font-semibold">Live demo.</strong> Try anything
        <span className="max-sm:hidden">: add, edit or remove people</span>. Changes disappear when you leave.
      </p>
      <DemoCta className="!px-3 !py-1.5 max-sm:text-xs" />
    </div>
  );
}

/** Takes the place of the share menu and dialog: a demo tree can't be shared. */
export function DemoShareDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const signedIn = useDemo()?.signedIn;
  return (
    <Dialog open={open} onClose={onClose} title="Share your own tree">
      <p className={mutedText}>
        This sample tree lives only on this page, so it can&apos;t be shared. In your own tree you can invite
        relatives by email or with a join link, and choose who can edit and who can only view.
      </p>
      {!signedIn && <p className={`mt-2 ${mutedText}`}>Your first year is free.</p>}
      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <button type="button" onClick={onClose} className={secondaryButton}>
          Keep exploring
        </button>
        <DemoCta />
      </div>
    </Dialog>
  );
}
