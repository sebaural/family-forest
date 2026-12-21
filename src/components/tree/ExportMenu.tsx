"use client";

import Link from "next/link";
import { useState } from "react";
import type { ImageFormat } from "@/components/tree-canvas/tree-export";
import { Dialog } from "@/components/ui/Dialog";
import { KebabMenu } from "@/components/ui/KebabMenu";
import { primaryButton, secondaryButton } from "@/components/ui/styles";
import { trpc } from "@/trpc/client";

/** Opens the PDF upsell (Free) or "coming soon" (paid) dialog. */
export function PdfExportDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const plan = trpc.users.plan.useQuery(undefined, { enabled: open });
  const isFree = (plan.data?.plan ?? "FREE") === "FREE";
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={isFree ? "PDF export is a Pro feature" : "PDF export is coming soon"}
    >
      <div className="space-y-4">
        <p className="text-sm">
          {isFree
            ? "Upgrade to Pro to download your family tree as a print-ready PDF. SVG and JPEG export stay free."
            : "PDF export arrives with the next release. Use SVG or JPEG export for now."}
        </p>
        <div className="flex flex-wrap gap-2">
          {isFree && (
            <Link href="/pricing" className={primaryButton}>
              See plans
            </Link>
          )}
          <button type="button" onClick={onClose} className={secondaryButton}>
            Close
          </button>
        </div>
      </div>
    </Dialog>
  );
}

/**
 * Hook for any Export control: runs an image export with a busy flag and an
 * error message, and owns the PDF dialog.
 */
export function useExportActions(exportImage: (format: ImageFormat) => Promise<void>) {
  const [busy, setBusy] = useState<ImageFormat | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pdfOpen, setPdfOpen] = useState(false);

  const run = async (format: ImageFormat) => {
    setBusy(format);
    setError(null);
    try {
      await exportImage(format);
    } catch (cause) {
      console.error("Tree export failed", cause);
      setError("Export failed. Please try again.");
    } finally {
      setBusy(null);
    }
  };

  return { busy, error, run, pdfOpen, openPdf: () => setPdfOpen(true), closePdf: () => setPdfOpen(false) };
}

/** Header "Export ▾" menu: SVG, JPEG, and PDF (Pro) for Owners and Editors. */
export function ExportMenu({
  exportImage,
  showPdf,
  buttonClassName,
}: {
  exportImage: (format: ImageFormat) => Promise<void>;
  showPdf: boolean;
  buttonClassName: string;
}) {
  const actions = useExportActions(exportImage);
  return (
    <div className="flex items-center">
      <KebabMenu
        label="Export tree"
        buttonClassName={buttonClassName}
        icon={
          <>
            <DownloadIcon />
            <span className="max-lg:sr-only">
              {actions.busy ? (
                "Exporting…"
              ) : (
                <>
                  Export
                  <span className="hidden xl:inline">{showPdf ? " (PDF, SVG, JPEG)" : " (SVG, JPEG)"}</span>
                </>
              )}
            </span>
            <span aria-hidden className="text-xs opacity-70">
              ▾
            </span>
          </>
        }
        items={[
          { label: "SVG image", onSelect: () => void actions.run("svg"), disabled: actions.busy !== null },
          { label: "JPEG image", onSelect: () => void actions.run("jpeg"), disabled: actions.busy !== null },
          ...(showPdf ? [{ label: "PDF ⚡ Pro", onSelect: actions.openPdf }] : []),
        ]}
      />
      {actions.error && (
        <span role="alert" className="ml-2 text-xs text-red-600 dark:text-red-400">
          {actions.error}
        </span>
      )}
      <PdfExportDialog open={actions.pdfOpen} onClose={actions.closePdf} />
    </div>
  );
}

export function DownloadIcon() {
  return (
    <svg
      viewBox="0 0 20 20"
      width="15"
      height="15"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M10 3v10M5.5 8.5 10 13l4.5-4.5M4 16.5h12" />
    </svg>
  );
}
