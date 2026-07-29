"use client";

import { useEffect, useState } from "react";
import { SubmitWorkflow } from "@/components/SubmitWorkflow";
import type { Meta } from "@/lib/types";
import { api } from "@/lib/api";

export default function HomePage() {
  const [meta, setMeta] = useState<Meta | null>(null);

  useEffect(() => {
    // Capabilities come from the server so the UI never hardcodes limits or
    // platform names. A failure here is non-fatal: the form still works.
    api.meta().then(setMeta).catch(() => setMeta(null));
  }, []);

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-2xl font-semibold">Add videos to research</h1>
        <p className="mt-1 text-sm text-muted">
          Paste the links. The system reads each video&apos;s details, downloads it,
          transcribes it, and files it in the library — searchable and exportable.
        </p>
      </header>

      <SubmitWorkflow meta={meta} />
    </div>
  );
}
