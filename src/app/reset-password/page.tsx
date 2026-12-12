"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { Button, Card } from "@/components/ui";
import { getSupabase } from "@/lib/supabase";

/**
 * Where a reset link lands.
 *
 * Supabase's recovery link carries a token that the client exchanges for a
 * short-lived session. Without a page like this the link "worked" but did
 * nothing visible: the token was spent signing the person into the app, and
 * they were never asked for a new password — which is exactly what it looked
 * like when it was reported broken.
 *
 * The session from a recovery link is real, so this page is reachable while
 * signed in; that is intended, since it doubles as "change my password".
 */
const MIN_LENGTH = 8;

export default function ResetPasswordPage() {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState<boolean | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) {
      setReady(false);
      return;
    }

    // `detectSessionInUrl` consumes the token from the URL on load, so the
    // session may land a tick after mount. Listen as well as look.
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) setReady(true);
    });

    void supabase.auth.getSession().then(({ data }) => {
      setReady((current) => current ?? data.session !== null);
    });

    return () => listener.subscription?.unsubscribe();
  }, []);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const supabase = getSupabase();
    if (!supabase) return;

    if (password.length < MIN_LENGTH) {
      setMessage(`Choose a password of at least ${MIN_LENGTH} characters.`);
      return;
    }
    if (password !== confirm) {
      setMessage("The two passwords do not match.");
      return;
    }

    setBusy(true);
    setMessage(null);
    const result = await supabase.auth.updateUser({ password });
    setBusy(false);

    if (result.error) {
      setMessage(result.error.message);
      return;
    }
    setDone(true);
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center px-4 py-12">
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight">ClubConnect</h1>
        <p className="mt-2 text-sm leading-relaxed text-subtle">
          {done ? "Your password is changed." : "Choose a new password."}
        </p>
      </div>

      {done ? (
        <Card className="space-y-4">
          <p className="text-sm text-subtle">
            You can sign in with it from now on. Nobody else knows it.
          </p>
          <Button onClick={() => window.location.assign("/")} full>
            Go to ClubConnect
          </Button>
        </Card>
      ) : ready === false ? (
        <Card className="space-y-4">
          <p className="text-sm text-subtle">
            This link has expired or has already been used. Reset links are single use and
            do not last long.
          </p>
          <p className="text-sm">
            <Link href="/">Go back and choose &ldquo;Forgotten your password?&rdquo; again.</Link>
          </p>
        </Card>
      ) : ready === null ? (
        <Card>
          <p className="text-sm text-subtle">Checking your link…</p>
        </Card>
      ) : (
        <Card>
          <form onSubmit={submit} className="space-y-4">
            <label className="grid gap-1 text-sm">
              New password
              <input
                type={visible ? "text" : "password"}
                autoComplete="new-password"
                placeholder={`At least ${MIN_LENGTH} characters`}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
                className="w-full rounded border border-line bg-canvas px-3 py-2"
              />
            </label>

            <label className="grid gap-1 text-sm">
              Repeat it
              <input
                type={visible ? "text" : "password"}
                autoComplete="new-password"
                placeholder="The same password again"
                value={confirm}
                onChange={(event) => setConfirm(event.target.value)}
                required
                className="w-full rounded border border-line bg-canvas px-3 py-2"
              />
            </label>

            {/* One box for both fields — checking it to compare them is the
                whole reason you would reveal a password here. */}
            <label className="flex items-center gap-2 text-sm text-subtle">
              <input
                type="checkbox"
                checked={visible}
                onChange={(event) => setVisible(event.target.checked)}
                className="h-4 w-4 accent-[var(--brand)]"
              />
              Show password
            </label>

            {message ? (
              <p role="alert" className="text-sm text-down">
                {message}
              </p>
            ) : null}

            <Button type="submit" disabled={busy || !password || !confirm} full>
              {busy ? "Saving…" : "Save new password"}
            </Button>
          </form>
        </Card>
      )}
    </main>
  );
}
