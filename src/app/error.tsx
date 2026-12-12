"use client";

import { useEffect } from "react";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("ClubConnect render error", error);
  }, [error]);

  return (
    <main className="mx-auto flex min-h-dvh max-w-lg flex-col items-center justify-center px-6 text-center">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-subtle">Something went wrong</p>
      <h1 className="mt-3 font-display text-3xl">The page could not load.</h1>
      <p className="mt-3 text-sm text-subtle">Your data is safe. Try rendering this page again.</p>
      <button
        type="button"
        onClick={reset}
        className="mt-6 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-on-brand"
      >
        Try again
      </button>
    </main>
  );
}
