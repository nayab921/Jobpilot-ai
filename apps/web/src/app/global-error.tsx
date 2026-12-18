"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";

import "./globals.css";

// Last-resort screen when the root layout itself fails. Reports the error, then offers a retry.
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <html lang="en">
      <body className="flex min-h-screen items-center justify-center bg-paper p-6 text-ink">
        <main className="max-w-md text-center" role="alert">
          <h1 className="font-display text-2xl font-semibold">Something went wrong</h1>
          <p className="mt-2 text-muted">The error was reported. Please try again.</p>
          <button
            type="button"
            onClick={reset}
            className="mt-5 rounded-lg bg-ink px-4 py-2 text-paper focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
