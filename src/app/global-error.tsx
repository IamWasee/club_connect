"use client";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body>
        <main style={{ fontFamily: "sans-serif", margin: "20vh auto", maxWidth: 480, padding: 24, textAlign: "center" }}>
          <h1>ClubConnect could not start.</h1>
          <p>Reload the application to try again.</p>
          <button type="button" onClick={reset}>Reload</button>
        </main>
      </body>
    </html>
  );
}
