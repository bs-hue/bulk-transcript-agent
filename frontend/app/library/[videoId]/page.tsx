"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ExportMenu } from "@/components/ExportMenu";
import { ErrorNotice, PlatformBadge, Spinner, StatusBadge } from "@/components/ui";
import { ApiError, api } from "@/lib/api";
import { formatDate, formatDuration, formatTimecode, stageLabel } from "@/lib/format";
import type { VideoDetail } from "@/lib/types";

type View = "full" | "timed";

export default function VideoPage() {
  const params = useParams<{ videoId: string }>();
  const router = useRouter();
  const videoId = params.videoId;

  const [video, setVideo] = useState<VideoDetail | null>(null);
  const [view, setView] = useState<View>("full");
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      setVideo(await api.video(videoId));
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load this video.");
    } finally {
      setLoading(false);
    }
  }, [videoId]);

  useEffect(() => {
    load();
  }, [load]);

  // A job still in flight means the transcript is on its way; keep refreshing.
  const pending =
    video?.latest_job?.status === "queued" || video?.latest_job?.status === "running";

  useEffect(() => {
    if (!pending) return;
    const handle = setInterval(load, 2500);
    return () => clearInterval(handle);
  }, [pending, load]);

  async function copy() {
    if (!video?.transcript) return;
    await navigator.clipboard.writeText(video.transcript.text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  async function remove() {
    if (!confirm("Delete this video and its transcript? This cannot be undone.")) return;
    try {
      await api.deleteVideo(videoId);
      router.push("/library");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not delete this video.");
    }
  }

  if (loading) return <Spinner label="Loading…" />;
  if (error && !video) return <ErrorNotice message={error} />;
  if (!video) return null;

  const transcript = video.transcript;

  return (
    <div className="space-y-6">
      <Link href="/library" className="text-sm text-muted hover:text-ink">
        ← Back to library
      </Link>

      <ErrorNotice message={error} />

      <header className="card space-y-4 p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 space-y-2">
            <PlatformBadge platform={video.platform} />
            <h1 className="text-xl font-semibold">{video.title ?? "Untitled"}</h1>
            <p className="text-sm text-muted">
              {[
                video.author,
                formatDuration(video.duration_seconds),
                video.published_at ? `Published ${formatDate(video.published_at)}` : null,
                transcript ? `${transcript.word_count} words` : null,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
            <a
              href={video.canonical_url}
              target="_blank"
              rel="noreferrer"
              className="inline-block break-all text-xs text-brand hover:underline"
            >
              {video.canonical_url}
            </a>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {transcript ? (
              <>
                <button onClick={copy} className="btn-secondary">
                  {copied ? "Copied" : "Copy text"}
                </button>
                <ExportMenu
                  transcriptId={transcript.id}
                  hasSegments={transcript.segments.length > 0}
                />
              </>
            ) : null}
            <button onClick={remove} className="btn-secondary">
              Delete
            </button>
          </div>
        </div>
      </header>

      {!transcript ? (
        <JobStatusPanel job={video.latest_job} />
      ) : (
        <section className="card">
          <div className="flex items-center justify-between gap-4 border-b border-edge px-6 py-3">
            <div className="flex gap-1">
              {(["full", "timed"] as View[]).map((option) => (
                <button
                  key={option}
                  onClick={() => setView(option)}
                  disabled={option === "timed" && transcript.segments.length === 0}
                  className={`rounded-lg px-3 py-1.5 text-sm font-medium transition disabled:opacity-40 ${
                    view === option ? "bg-brand text-white" : "text-muted hover:bg-surface"
                  }`}
                >
                  {option === "full" ? "Full text" : "Timed segments"}
                </button>
              ))}
            </div>
            <span className="text-xs text-muted">
              {transcript.provider}
              {transcript.language ? ` · ${transcript.language}` : ""}
            </span>
          </div>

          {view === "full" ? (
            <p className="whitespace-pre-wrap px-6 py-5 text-sm leading-7">
              {transcript.text}
            </p>
          ) : (
            <ol className="divide-y divide-edge">
              {transcript.segments.map((segment) => (
                <li key={segment.index} className="flex gap-4 px-6 py-3">
                  <span className="w-14 shrink-0 pt-0.5 font-mono text-xs text-muted">
                    {formatTimecode(segment.start)}
                  </span>
                  <span className="text-sm leading-6">{segment.text}</span>
                </li>
              ))}
            </ol>
          )}
        </section>
      )}
    </div>
  );
}

function JobStatusPanel({ job }: { job: VideoDetail["latest_job"] }) {
  if (!job) {
    return (
      <div className="card px-6 py-10 text-center text-sm text-muted">
        No transcript yet for this video.
      </div>
    );
  }

  return (
    <div className="card space-y-3 px-6 py-8 text-center">
      <div className="flex justify-center">
        <StatusBadge status={job.status} />
      </div>
      <p className="text-sm">
        {job.status === "failed"
          ? "This video could not be transcribed."
          : `${stageLabel(job.stage)}…`}
      </p>
      {job.error_message ? (
        <p className="text-sm text-red-600 dark:text-red-400">{job.error_message}</p>
      ) : null}
      {job.status === "failed" ? (
        <button
          onClick={() => api.retryJob(job.id).then(() => window.location.reload())}
          className="btn-secondary"
        >
          Try again
        </button>
      ) : null}
    </div>
  );
}
