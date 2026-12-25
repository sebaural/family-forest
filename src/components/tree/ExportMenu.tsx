"use client";

import { useState } from "react";
import type { ExportFormat } from "@/components/tree-canvas/tree-export";
import { KebabMenu } from "@/components/ui/KebabMenu";

/**
 * Hook for any Export control: runs an export with a busy flag and an
 * error message.
 */
export function useExportActions(exportTree: (format: ExportFormat) => Promise<void>) {
  const [busy, setBusy] = useState<ExportFormat | null>(null);
  const [error, setError] = useState<string | null>(null);

  const run = async (format: ExportFormat) => {
    setBusy(format);
    setError(null);
    try {
      await exportTree(format);
    } catch (cause) {
      console.error("Tree export failed", cause);
      setError("Export failed. Please try again.");
    } finally {
      setBusy(null);
    }
  };

  return { busy, error, run };
}

/** Header "Export ▾" menu: SVG, JPEG, and PDF for Owners and Editors. */
export function ExportMenu({
  exportTree,
  showPdf,
  buttonClassName,
}: {
  exportTree: (format: ExportFormat) => Promise<void>;
  showPdf: boolean;
  buttonClassName: string;
}) {
  const actions = useExportActions(exportTree);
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
          ...(showPdf ? [{ label: "PDF", onSelect: () => void actions.run("pdf"), disabled: actions.busy !== null }] : []),
        ]}
      />
      {actions.error && (
        <span role="alert" className="ml-2 text-xs text-red-600 dark:text-red-400">
          {actions.error}
        </span>
      )}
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
