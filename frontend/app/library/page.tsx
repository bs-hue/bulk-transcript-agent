"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ExportMenu } from "@/components/ExportMenu";
import {
  EmptyState,
  ErrorNotice,
  MetaRow,
  PlatformBadge,
  Spinner,
  Thumbnail,
} from "@/components/ui";
import { ApiError, api } from "@/lib/api";
import { formatDate } from "@/lib/format";
import type { Paged, VideoSummary } from "@/lib/types";

const PAGE_SIZE = 20;

export default function LibraryPage() {
  const [page, setPage] = useState<Paged<VideoSummary> | null>(null);
  const [platform, setPlatform] = useState("");
  const [author, setAuthor] = useState("");
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setPage(
        await api.videos({
          platform: platform || undefined,
          author: author || undefined,
          has_transcript: true,
          limit: PAGE_SIZE,
          offset,
        }),
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load the library.");
    } finally {
      setLoading(false);
    }
  }, [platform, author, offset]);

  useEffect(() => {
    // Debounce so typing in the author box does not fire a request per keystroke.
    const handle = setTimeout(load, 250);
    return () => clearTimeout(handle);
  }, [load]);

  const toggle = (videoId: string) =>
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(videoId)) next.delete(videoId);
      else next.add(videoId);
      return next;
    });

  const items = page?.items ?? [];
  const total = page?.total ?? 0;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Library</h1>
          <p className="mt-1 text-sm text-muted">
            {total} transcribed video{total === 1 ? "" : "s"}
          </p>
        </div>
        <ExportMenu videoIds={[...selected]} label="Export selected" />
      </header>

      <div className="flex flex-wrap gap-3">
        <select
          value={platform}
          onChange={(event) => {
            setPlatform(event.target.value);
            setOffset(0);
          }}
          className="input max-w-[12rem]"
        >
          <option value="">All platforms</option>
          <option value="youtube">YouTube</option>
          <option value="instagram">Instagram</option>
        </select>
        <input
          value={author}
          onChange={(event) => {
            setAuthor(event.target.value);
            setOffset(0);
          }}
          placeholder="Filter by creator"
          className="input max-w-xs"
        />
      </div>

      <ErrorNotice message={error} />

      {loading && !page ? (
        <Spinner label="Loading…" />
      ) : items.length === 0 ? (
        <EmptyState
          title="Nothing here yet"
          description="Transcribed videos will appear here, ready to read, search and export."
          action={{ href: "/", label: "Add videos" }}
        />
      ) : (
        <div className="card divide-y divide-edge">
          {items.map((video) => (
            <div key={video.id} className="flex items-start gap-4 px-6 py-4">
              <input
                type="checkbox"
                checked={selected.has(video.id)}
                onChange={() => toggle(video.id)}
                className="mt-1 h-4 w-4 accent-[rgb(var(--brand))]"
                aria-label={`Select ${video.title ?? "video"}`}
              />
              <Thumbnail src={video.thumbnail_url} alt={video.title ?? "Video"} />
              <div className="min-w-0 flex-1 space-y-1">
                <PlatformBadge platform={video.platform} />
                <Link
                  href={`/library/${video.id}`}
                  className="block truncate text-sm font-medium hover:text-brand"
                >
                  {video.title ?? video.canonical_url}
                </Link>
                <MetaRow
                  author={video.author}
                  duration={video.duration_seconds}
                  extra={`Added ${formatDate(video.created_at)}`}
                />
              </div>
              <Link href={`/library/${video.id}`} className="btn-secondary shrink-0">
                Open
              </Link>
            </div>
          ))}
        </div>
      )}

      {total > PAGE_SIZE ? (
        <div className="flex items-center justify-between gap-4 text-sm">
          <button
            onClick={() => setOffset((value) => Math.max(0, value - PAGE_SIZE))}
            disabled={offset === 0}
            className="btn-secondary"
          >
            Previous
          </button>
          <span className="text-muted">
            {offset + 1}–{Math.min(offset + PAGE_SIZE, total)} of {total}
          </span>
          <button
            onClick={() => setOffset((value) => value + PAGE_SIZE)}
            disabled={offset + PAGE_SIZE >= total}
            className="btn-secondary"
          >
            Next
          </button>
        </div>
      ) : null}
    </div>
  );
}
