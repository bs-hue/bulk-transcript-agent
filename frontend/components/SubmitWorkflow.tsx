"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, api } from "@/lib/api";
import { formatBytes, formatDuration, splitUrls, stageLabel } from "@/lib/format";
import type { BatchStatus, Meta, Preview } from "@/lib/types";
import {
  ErrorNotice,
  PlatformBadge,
  ProgressBar,
  Spinner,
  StatusBadge,
  Thumbnail,
} from "@/components/ui";

type Step = "input" | "review" | "processing";

const POLL_INTERVAL_MS = 2000;

export function SubmitWorkflow({ meta }: { meta: Meta | null }) {
  const [step, setStep] = useState<Step>("input");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [previews, setPreviews] = useState<Preview[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [batch, setBatch] = useState<BatchStatus | null>(null);

  const urls = splitUrls(text);
  const maxUrls = meta?.limits.max_urls_per_request ?? 50;

  // --- step 1 → 2: validate and probe metadata, no download ---
  const check = useCallback(async () => {
    setError(null);
    if (urls.length === 0) {
      setError("Paste at least one YouTube or Instagram URL.");
      return;
    }
    if (urls.length > maxUrls) {
      setError(`You pasted ${urls.length} URLs. The limit is ${maxUrls} per batch.`);
      return;
    }

    setBusy(true);
    try {
      const { results } = await api.preview(urls);
      setPreviews(results);
      setSelected(
        new Set(results.filter((p) => p.valid && p.within_limits).map((p) => p.url)),
      );
      setStep("review");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }, [urls, maxUrls]);

  // --- step 2 → 3: queue the selected videos ---
  const start = useCallback(async () => {
    setError(null);
    const chosen = previews.filter((p) => selected.has(p.url)).map((p) => p.url);
    if (chosen.length === 0) {
      setError("Select at least one video to transcribe.");
      return;
    }

    setBusy(true);
    try {
      const submission = await api.submit(chosen);
      const status = await api.batchStatus(submission.batch_id);
      setBatch(status);
      setStep("processing");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }, [previews, selected]);

  // --- step 3: poll until every job reaches a terminal state ---
  const batchId = batch?.batch_id ?? null;
  const finished = batch ? batch.queued === 0 && batch.running === 0 : false;
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (!batchId || finished) return;
    timer.current = setInterval(async () => {
      try {
        setBatch(await api.batchStatus(batchId));
      } catch {
        // A transient failure should not tear down the view; the next tick retries.
      }
    }, POLL_INTERVAL_MS);
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, [batchId, finished]);

  const reset = () => {
    setStep("input");
    setText("");
    setPreviews([]);
    setSelected(new Set());
    setBatch(null);
    setError(null);
  };

  const toggle = (url: string) => {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(url)) next.delete(url);
      else next.add(url);
      return next;
    });
  };

  return (
    <div className="space-y-6">
      <Steps current={step} />
      <ErrorNotice message={error} />

      {step === "input" ? (
        <section className="card space-y-4 p-6">
          <div>
            <h2 className="text-sm font-semibold">Paste video URLs</h2>
            <p className="mt-1 text-sm text-muted">
              One per line. YouTube videos and Instagram Reels, up to {maxUrls} at a time.
            </p>
          </div>

          <textarea
            value={text}
            onChange={(event) => setText(event.target.value)}
            rows={9}
            spellCheck={false}
            placeholder={
              "https://www.youtube.com/watch?v=...\nhttps://www.instagram.com/reel/..."
            }
            className="input resize-y font-mono text-xs leading-relaxed"
          />

          <div className="flex items-center justify-between gap-4">
            <span className="text-xs text-muted">
              {urls.length} URL{urls.length === 1 ? "" : "s"} detected
            </span>
            <button onClick={check} disabled={busy} className="btn-primary">
              {busy ? "Checking…" : "Check videos"}
            </button>
          </div>

          {meta && !meta.transcription_ready ? (
            <p className="rounded-lg border border-amber-500/30 bg-amber-500/5 px-4 py-3 text-xs text-amber-700 dark:text-amber-400">
              Transcription is not configured: {meta.transcription_error}
            </p>
          ) : null}
        </section>
      ) : null}

      {step === "review" ? (
        <ReviewStep
          previews={previews}
          selected={selected}
          onToggle={toggle}
          onBack={() => setStep("input")}
          onStart={start}
          busy={busy}
        />
      ) : null}

      {step === "processing" && batch ? (
        <ProcessingStep batch={batch} finished={finished} onReset={reset} />
      ) : null}
    </div>
  );
}

function Steps({ current }: { current: Step }) {
  const steps: { key: Step; label: string }[] = [
    { key: "input", label: "Paste URLs" },
    { key: "review", label: "Review" },
    { key: "processing", label: "Transcribe" },
  ];
  const index = steps.findIndex((step) => step.key === current);

  return (
    <ol className="flex items-center gap-2 text-sm">
      {steps.map((step, position) => (
        <li key={step.key} className="flex items-center gap-2">
          <span
            className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${
              position <= index ? "bg-brand text-white" : "bg-edge text-muted"
            }`}
          >
            {position + 1}
          </span>
          <span className={position <= index ? "font-medium" : "text-muted"}>
            {step.label}
          </span>
          {position < steps.length - 1 ? <span className="text-muted">→</span> : null}
        </li>
      ))}
    </ol>
  );
}

function ReviewStep({
  previews,
  selected,
  onToggle,
  onBack,
  onStart,
  busy,
}: {
  previews: Preview[];
  selected: Set<string>;
  onToggle: (url: string) => void;
  onBack: () => void;
  onStart: () => void;
  busy: boolean;
}) {
  const usable = previews.filter((p) => p.valid && p.within_limits);
  const problems = previews.filter((p) => !p.valid || !p.within_limits);

  return (
    <section className="space-y-4">
      <div className="card divide-y divide-edge">
        <header className="flex items-center justify-between gap-4 px-6 py-4">
          <div>
            <h2 className="text-sm font-semibold">Review before transcribing</h2>
            <p className="mt-0.5 text-xs text-muted">
              {usable.length} ready · {problems.length} cannot be processed · nothing has
              been downloaded yet
            </p>
          </div>
          <span className="chip">{selected.size} selected</span>
        </header>

        {previews.map((preview) => (
          <PreviewRow
            key={preview.url}
            preview={preview}
            checked={selected.has(preview.url)}
            onToggle={() => onToggle(preview.url)}
          />
        ))}
      </div>

      <div className="flex items-center justify-between gap-4">
        <button onClick={onBack} className="btn-secondary">
          Back
        </button>
        <button onClick={onStart} disabled={busy || selected.size === 0} className="btn-primary">
          {busy ? "Starting…" : `Transcribe ${selected.size} video${selected.size === 1 ? "" : "s"}`}
        </button>
      </div>
    </section>
  );
}

function PreviewRow({
  preview,
  checked,
  onToggle,
}: {
  preview: Preview;
  checked: boolean;
  onToggle: () => void;
}) {
  const selectable = preview.valid && preview.within_limits;

  return (
    <div className="flex items-start gap-4 px-6 py-4">
      <input
        type="checkbox"
        checked={checked}
        onChange={onToggle}
        disabled={!selectable}
        className="mt-1 h-4 w-4 accent-[rgb(var(--brand))]"
        aria-label={`Select ${preview.title ?? preview.url}`}
      />
      <Thumbnail src={preview.thumbnail_url} alt={preview.title ?? "Video thumbnail"} />

      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <PlatformBadge platform={preview.platform} />
          {preview.already_transcribed ? (
            <span className="chip">Already in library</span>
          ) : null}
        </div>

        <p className="truncate text-sm font-medium">
          {preview.title ?? preview.url}
        </p>

        {preview.valid ? (
          <p className="text-xs text-muted">
            {[
              preview.author,
              preview.duration_seconds != null
                ? formatDuration(preview.duration_seconds)
                : null,
              preview.estimated_size_bytes != null
                ? `~${formatBytes(preview.estimated_size_bytes)}`
                : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        ) : (
          <p className="text-xs text-red-600 dark:text-red-400">{preview.error_message}</p>
        )}

        {preview.limit_reasons.map((reason) => (
          <p key={reason} className="text-xs text-red-600 dark:text-red-400">
            {reason}
          </p>
        ))}
        {preview.warnings.map((warning) => (
          <p key={warning} className="text-xs text-amber-600 dark:text-amber-400">
            {warning}
          </p>
        ))}
      </div>
    </div>
  );
}

function ProcessingStep({
  batch,
  finished,
  onReset,
}: {
  batch: BatchStatus;
  finished: boolean;
  onReset: () => void;
}) {
  const done = batch.completed + batch.failed + batch.cancelled;

  return (
    <section className="space-y-4">
      <div className="card divide-y divide-edge">
        <header className="space-y-3 px-6 py-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-sm font-semibold">
                {finished ? "Batch complete" : "Transcribing…"}
              </h2>
              <p className="mt-0.5 text-xs text-muted">
                {done} of {batch.total} finished · {batch.completed} succeeded ·{" "}
                {batch.failed} failed
              </p>
            </div>
            {finished ? null : <Spinner />}
          </div>
          <ProgressBar value={batch.total ? done / batch.total : 0} />
        </header>

        {batch.jobs.map((job) => (
          <div key={job.id} className="flex items-start gap-4 px-6 py-4">
            <Thumbnail
              src={job.video?.thumbnail_url ?? null}
              alt={job.video?.title ?? "Video"}
              className="h-14 w-24"
            />
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={job.status} />
                <PlatformBadge platform={job.video?.platform ?? null} />
              </div>
              <p className="truncate text-sm font-medium">
                {job.video?.title ?? job.video?.canonical_url ?? "Loading details…"}
              </p>

              {job.status === "running" ? (
                <>
                  <ProgressBar value={job.progress} />
                  <p className="text-xs text-muted">{stageLabel(job.stage)}</p>
                </>
              ) : null}

              {job.error_message ? (
                <p className="text-xs text-red-600 dark:text-red-400">{job.error_message}</p>
              ) : null}
            </div>

            {job.status === "completed" && job.video_id ? (
              <Link href={`/library/${job.video_id}`} className="btn-secondary shrink-0">
                Open
              </Link>
            ) : null}
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between gap-4">
        <button onClick={onReset} className="btn-secondary">
          Add more videos
        </button>
        {batch.completed > 0 ? (
          <Link href="/library" className="btn-primary">
            Go to library
          </Link>
        ) : null}
      </div>
    </section>
  );
}
