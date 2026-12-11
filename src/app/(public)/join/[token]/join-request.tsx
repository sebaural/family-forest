"use client";

import type { Route } from "next";
import { useRouter } from "next/navigation";
import { Spinner } from "@/components/ui/Spinner";
import { errorText, primaryButton } from "@/components/ui/styles";
import { getErrorMessage } from "@/lib/trpc-error";
import { trpc } from "@/trpc/client";

export function JoinRequest({
  token,
  ownerName,
  alreadyPending,
}: {
  token: string;
  ownerName: string;
  alreadyPending: boolean;
}) {
  const router = useRouter();
  const utils = trpc.useUtils();
  const request = trpc.joinLink.request.useMutation({
    onSuccess: ({ status, treeId }) => {
      void utils.trees.list.invalidate();
      if (status === "member") router.push(`/tree/${treeId}` as Route);
    },
  });
  const pending = alreadyPending || request.data?.status === "pending";

  if (pending) {
    return (
      <p role="status" className="text-sm">
        Thanks! {ownerName} has been asked to approve you. We&apos;ll email you when you have access.
      </p>
    );
  }
  return (
    <div className="space-y-3">
      <button
        type="button"
        disabled={request.isPending || request.isSuccess}
        onClick={() => request.mutate({ token })}
        className={`${primaryButton} self-start`}
      >
        {(request.isPending || request.isSuccess) && <Spinner />}
        Ask to join
      </button>
      {request.error && (
        <p role="alert" className={errorText}>
          {getErrorMessage(request.error)}
        </p>
      )}
    </div>
  );
}
