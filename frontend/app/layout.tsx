import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import { NavLinks } from "@/components/NavLinks";

export const metadata: Metadata = {
  title: "Content Research Hub",
  description: "Turn video URLs into searchable, exportable research.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <div className="min-h-screen">
          <header className="border-b border-edge bg-panel">
            <div className="mx-auto flex max-w-6xl items-center justify-between gap-6 px-6 py-4">
              <Link href="/" className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand text-sm font-bold text-white">
                  R
                </span>
                <span className="text-base font-semibold">Content Research Hub</span>
              </Link>
              <NavLinks />
            </div>
          </header>

          <main className="mx-auto max-w-6xl px-6 py-8">{children}</main>

          <footer className="mx-auto max-w-6xl px-6 pb-10 text-xs text-muted">
            Internal research tool · YouTube and Instagram Reels
          </footer>
        </div>
      </body>
    </html>
  );
}
