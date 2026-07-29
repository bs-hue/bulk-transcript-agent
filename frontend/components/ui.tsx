"use client";

import Link from "next/link";
import { formatDuration } from "@/lib/format";

export function PlatformBadge({ platform }: { platform: string | null }) {
  if (!platform) return null;
  const styles: Record<string, string> = {
    youtube: "bg-red-500/10 text-red-600 dark:text-red-400",
    instagram: "bg-fuchsia-500/10 text-fuchsia-600 dark:text-fuchsia-400",
  };
  const labels: Record<string, string> = { youtube: "YouTube", instagram: "Instagram" };
  return (
    <span
      className={`rounded-full px-2 py-0.5 text-xs font-medium ${
        styles[platform] ?? "bg-edge text-muted"
      }`}
    >
      {labels[platform] ?? platform}
    </span>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    queued: "bg-edge text-muted",
    running: "bg-blue-500/10 text-blue-600 dark:text-blue-400",
    completed: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
    failed: "bg-red-500/10 text-red-600 dark:text-red-400",
    cancelled: "bg-edge text-muted",
  };
  return (
    <span
      className={`rounded-full px-2 py-0.5 text-xs font-medium capitalize ${
        styles[status] ?? "bg-edge text-muted"
      }`}
    >
      {status}
    </span>
  );
}

export function ProgressBar({ value }: { value: number }) {
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-edge">
      <div
        className="h-full rounded-full bg-brand transition-all duration-500"
        style={{ width: `${Math.round(Math.min(1, Math.max(0, value)) * 100)}%` }}
      />
    </div>
  );
}

export function Thumbnail({
  src,
  alt,
  className = "h-16 w-28",
}: {
  src: string | null;
  alt: string;
  className?: string;
}) {
  if (!src) {
    return (
      <div
        className={`${className} flex shrink-0 items-center justify-center rounded-lg bg-edge text-xs text-muted`}
      >
        No image
      </div>
    );
  }
  // Platform CDN hostnames are not known ahead of time, so next/image is not
  // usable here without disabling the very optimisation it exists for.
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={alt} className={`${className} shrink-0 rounded-lg object-cover`} />;
}

export function ErrorNotice({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div className="rounded-lg border border-red-500/30 bg-red-500/5 px-4 py-3 text-sm text-red-600 dark:text-red-400">
      {message}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: { href: string; label: string };
}) {
  return (
    <div className="card flex flex-col items-center gap-2 px-6 py-14 text-center">
      <p className="text-sm font-medium">{title}</p>
      <p className="max-w-md text-sm text-muted">{description}</p>
      {action ? (
        <Link href={action.href} className="btn-primary mt-3">
          {action.label}
        </Link>
      ) : null}
    </div>
  );
}

export function Spinner({ label }: { label?: string }) {
  return (
    <div className="flex items-center gap-2 text-sm text-muted">
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-edge border-t-brand" />
      {label ? <span>{label}</span> : null}
    </div>
  );
}

export function MetaRow({
  duration,
  author,
  extra,
}: {
  duration?: number | null;
  author?: string | null;
  extra?: string | null;
}) {
  const parts = [author, duration != null ? formatDuration(duration) : null, extra].filter(
    Boolean,
  );
  if (parts.length === 0) return null;
  return <p className="text-xs text-muted">{parts.join(" · ")}</p>;
}
