/** Typed API client.
 *
 *  One place that knows the base URL, the auth header, and how the backend
 *  reports errors — so every component can just `await api.something()` and
 *  catch a single error type.
 */

import type {
  BatchStatus,
  Job,
  Meta,
  Paged,
  Preview,
  SearchResponse,
  Submission,
  TranscriptDetail,
  VideoDetail,
  VideoSummary,
} from "./types";

const BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000"
).replace(/\/$/, "");

const API_KEY = process.env.NEXT_PUBLIC_API_KEY ?? "";

export class ApiError extends Error {
  constructor(
    message: string,
    readonly code: string = "error",
    readonly status: number = 0,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

function headers(json = true): HeadersInit {
  const result: Record<string, string> = {};
  if (json) result["Content-Type"] = "application/json";
  if (API_KEY) result["X-API-Key"] = API_KEY;
  return result;
}

async function toError(response: Response): Promise<ApiError> {
  try {
    const body = await response.json();
    // Domain errors use {code, message}; FastAPI validation uses {detail}.
    if (typeof body?.message === "string") {
      return new ApiError(body.message, body.code ?? "error", response.status);
    }
    if (body?.detail) {
      const detail = Array.isArray(body.detail)
        ? body.detail.map((d: { msg?: string }) => d.msg ?? "Invalid input").join("; ")
        : String(body.detail);
      return new ApiError(detail, "validation_error", response.status);
    }
  } catch {
    /* fall through to the generic message */
  }
  return new ApiError(
    `Request failed with status ${response.status}.`,
    "error",
    response.status,
  );
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      ...init,
      headers: { ...headers(init?.body !== undefined), ...(init?.headers ?? {}) },
      cache: "no-store",
    });
  } catch {
    throw new ApiError(
      "Cannot reach the server. Check that the backend is running.",
      "network_error",
    );
  }
  if (!response.ok) throw await toError(response);
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

function query(params: Record<string, string | number | boolean | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") search.set(key, String(value));
  }
  const encoded = search.toString();
  return encoded ? `?${encoded}` : "";
}

export const api = {
  meta: () => request<Meta>("/api/meta"),

  preview: (urls: string[]) =>
    request<{ results: Preview[] }>("/api/videos/preview", {
      method: "POST",
      body: JSON.stringify({ urls }),
    }),

  submit: (urls: string[], language?: string) =>
    request<Submission>("/api/videos", {
      method: "POST",
      body: JSON.stringify({ urls, language: language || null }),
    }),

  batchStatus: (batchId: string) => request<BatchStatus>(`/api/jobs/batch/${batchId}`),

  retryJob: (jobId: string) => request<Job>(`/api/jobs/${jobId}/retry`, { method: "POST" }),

  cancelJob: (jobId: string) => request<Job>(`/api/jobs/${jobId}/cancel`, { method: "POST" }),

  videos: (params: {
    platform?: string;
    author?: string;
    has_transcript?: boolean;
    limit?: number;
    offset?: number;
  }) => request<Paged<VideoSummary>>(`/api/videos${query(params)}`),

  video: (videoId: string) => request<VideoDetail>(`/api/videos/${videoId}`),

  deleteVideo: (videoId: string) =>
    request<void>(`/api/videos/${videoId}`, { method: "DELETE" }),

  transcript: (transcriptId: string) =>
    request<TranscriptDetail>(`/api/transcripts/${transcriptId}`),

  search: (params: {
    q: string;
    platform?: string;
    author?: string;
    limit?: number;
    offset?: number;
  }) => request<SearchResponse>(`/api/search${query(params)}`),

  /** Single-transcript download. Streams straight to the browser. */
  exportUrl: (transcriptId: string, format: string) =>
    `${BASE_URL}/api/transcripts/${transcriptId}/export?format=${encodeURIComponent(format)}`,

  /** Bulk download. POST means we cannot use a plain link, so fetch the blob
   *  and hand it to the browser with the server-supplied filename. */
  async bulkExport(body: {
    format: string;
    transcript_ids?: string[];
    video_ids?: string[];
    query?: string;
  }): Promise<{ blob: Blob; filename: string }> {
    const response = await fetch(`${BASE_URL}/api/exports`, {
      method: "POST",
      headers: headers(),
      body: JSON.stringify(body),
    });
    if (!response.ok) throw await toError(response);

    const disposition = response.headers.get("content-disposition") ?? "";
    const match = /filename="([^"]+)"/.exec(disposition);
    return {
      blob: await response.blob(),
      filename: match?.[1] ?? `transcripts.${body.format}`,
    };
  },
};

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
