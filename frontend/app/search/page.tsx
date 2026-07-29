"use client";

import Link from "next/link";
import { useState } from "react";
import { ExportMenu } from "@/components/ExportMenu";
import { ErrorNotice, MetaRow, PlatformBadge, Spinner, Thumbnail } from "@/components/ui";
import { ApiError, api } from "@/lib/api";
import { formatDate } from "@/lib/format";
import type { SearchResponse } from "@/lib/types";

const PAGE_SIZE = 20;

export default function SearchPage() {
  const [query, setQuery] = useState("");
  const [platform, setPlatform] = useState("");
  const [results, setResults] = useState<SearchResponse | null>(null);
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(nextOffset = 0) {
    const trimmed = query.trim();
    if (!trimmed) return;

    setLoading(true);
    setError(null);
    try {
      setResults(
        await api.search({
          q: trimmed,
          platform: platform || undefined,
          limit: PAGE_SIZE,
          offset: nextOffset,
        }),
      );
      setOffset(nextOffset);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Search failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">Search research</h1>
        <p className="mt-1 text-sm text-muted">
          Find any phrase across every transcript you have collected.
        </p>
      </header>

      <form
        onSubmit={(event) => {
          event.preventDefault();
          run(0);
        }}
        className="flex flex-wrap gap-3"
      >
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="e.g. hook, offer, discount code"
          className="input flex-1 min-w-[16rem]"
          autoFocus
        />
        <select
          value={platform}
          onChange={(event) => setPlatform(event.target.value)}
          className="input max-w-[11rem]"
        >
          <option value="">All platforms</option>
          <option value="youtube">YouTube</option>
          <option value="instagram">Instagram</option>
        </select>
        <button type="submit" disabled={loading || !query.trim()} className="btn-primary">
          {loading ? "Searching…" : "Search"}
        </button>
      </form>

      <ErrorNotice message={error} />

      {loading && !results ? <Spinner label="Searching…" /> : null}

      {results ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted">
              {results.total} result{results.total === 1 ? "" : "s"} for “{results.query}”
            </p>
            {results.total > 0 ? (
              <ExportMenu query={results.query} label="Export all results" />
            ) : null}
          </div>

          {results.items.length === 0 ? (
            <div className="card px-6 py-12 text-center text-sm text-muted">
              Nothing matched. Try a different phrase.
            </div>
          ) : (
            <div className="card divide-y divide-edge">
              {results.items.map((hit) => (
                <div key={hit.transcript_id} className="flex items-start gap-4 px-6 py-4">
                  <Thumbnail src={hit.thumbnail_url} alt={hit.title ?? "Video"} />
                  <div className="min-w-0 flex-1 space-y-1">
                    <PlatformBadge platform={hit.platform} />
                    <Link
                      href={`/library/${hit.video_id}`}
                      className="block truncate text-sm font-medium hover:text-brand"
                    >
                      {hit.title ?? "Untitled"}
                    </Link>
                    <p className="text-sm leading-6 text-muted">{hit.snippet}</p>
                    <MetaRow
                      author={hit.author}
                      duration={hit.duration_seconds}
                      extra={hit.created_at ? `Added ${formatDate(hit.created_at)}` : null}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}

          {results.total > PAGE_SIZE ? (
            <div className="flex items-center justify-between gap-4 text-sm">
              <button
                onClick={() => run(Math.max(0, offset - PAGE_SIZE))}
                disabled={offset === 0 || loading}
                className="btn-secondary"
              >
                Previous
              </button>
              <span className="text-muted">
                {offset + 1}–{Math.min(offset + PAGE_SIZE, results.total)} of {results.total}
              </span>
              <button
                onClick={() => run(offset + PAGE_SIZE)}
                disabled={offset + PAGE_SIZE >= results.total || loading}
                className="btn-secondary"
              >
                Next
              </button>
            </div>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
