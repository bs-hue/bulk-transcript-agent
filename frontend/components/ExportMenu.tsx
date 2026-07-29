"use client";

import { useEffect, useState } from "react";
import { ApiError, api, downloadBlob } from "@/lib/api";
import type { ExportFormat } from "@/lib/types";

/** Download control for one transcript or a selection of them.
 *
 *  The format list comes from `/api/meta`, so adding an exporter on the server
 *  adds an option here with no frontend change. */
export function ExportMenu({
  transcriptId,
  transcriptIds,
  videoIds,
  query,
  label = "Export",
  hasSegments = true,
}: {
  /** Single transcript — downloads via a direct link. */
  transcriptId?: string;
  /** Bulk selection, by transcript, by video, or by search query. */
  transcriptIds?: string[];
  videoIds?: string[];
  query?: string;
  label?: string;
  hasSegments?: boolean;
}) {
  const [formats, setFormats] = useState<ExportFormat[]>([]);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .meta()
      .then((meta) => setFormats(meta.export_formats))
      .catch(() => setFormats([]));
  }, []);

  const isBulk = !transcriptId;
  const count = (transcriptIds?.length ?? 0) + (videoIds?.length ?? 0);
  const disabled = isBulk && !query && count === 0;

  async function run(format: ExportFormat) {
    setError(null);

    // Single transcript: a plain link lets the browser stream the download.
    if (transcriptId) {
      window.location.href = api.exportUrl(transcriptId, format.format);
      setOpen(false);
      return;
    }

    setBusy(format.format);
    try {
      const { blob, filename } = await api.bulkExport({
        format: format.format,
        transcript_ids: transcriptIds,
        video_ids: videoIds,
        query,
      });
      downloadBlob(blob, filename);
      setOpen(false);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Export failed.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((value) => !value)}
        disabled={disabled}
        className="btn-secondary"
      >
        {label}
        {isBulk && count > 0 ? ` (${count})` : ""}
        <span className="text-xs">▾</span>
      </button>

      {open ? (
        <>
          {/* Click-away layer: simpler and more reliable than a document listener. */}
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="card absolute right-0 z-20 mt-2 w-56 overflow-hidden p-1 shadow-lg">
            {formats.map((format) => {
              const unavailable = format.requires_segments && !hasSegments;
              return (
                <button
                  key={format.format}
                  onClick={() => run(format)}
                  disabled={unavailable || busy !== null}
                  className="flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-sm hover:bg-surface disabled:opacity-40"
                  title={unavailable ? "This transcript has no timed segments." : undefined}
                >
                  <span>{format.display_name}</span>
                  <span className="text-xs uppercase text-muted">
                    {busy === format.format ? "…" : format.extension}
                  </span>
                </button>
              );
            })}
            {formats.length === 0 ? (
              <p className="px-3 py-2 text-sm text-muted">No formats available.</p>
            ) : null}
          </div>
        </>
      ) : null}

      {error ? (
        <p className="absolute right-0 mt-1 text-xs text-red-600 dark:text-red-400">{error}</p>
      ) : null}
    </div>
  );
}
