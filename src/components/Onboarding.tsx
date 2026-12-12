"use client";

import { useState } from "react";

import { Button, Card } from "@/components/ui";
import { getSupabase } from "@/lib/supabase";

export function Onboarding({
  mode = "backend",
  error,
}: {
  update?: unknown;
  mode?: "backend" | "local";
  error?: string | null;
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [firstTime, setFirstTime] = useState(false);

  /**
   * First sign-in: the person sets their own password.
   *
   * An administrator puts the name and school address on the approved list;
   * nobody else ever chooses or knows the password. A BEFORE INSERT trigger on
   * `auth.users` (migration 0018) refuses an address that is not on that list,
   * so this is safe to leave open — there is no way to turn it into a probe of
   * who attends the school beyond one rate-limited attempt at a time.
   */
  async function register() {
    const supabase = getSupabase();
    const address = email.trim();
    if (!supabase || !address || !password) return;

    if (password.length < 8) {
      setMessage("Choose a password of at least 8 characters.");
      return;
    }
    const signupCode = code.replace(/\s+/g, "").toUpperCase();
    if (signupCode.length !== 8) {
      setMessage("Enter the 8-character sign-up code the school gave you.");
      return;
    }

    setBusy(true);
    setMessage(null);
    setNotice(null);
    // The code rides along as sign-up metadata; the auth.users trigger (0026)
    // refuses the account unless it matches this address's one-time code.
    const result = await supabase.auth.signUp({
      email: address,
      password,
      options: { data: { signup_code: signupCode } },
    });
    setBusy(false);

    if (result.error) {
      const normalized = result.error.message.toLowerCase();
      // A trigger that raises surfaces through GoTrue as a generic database
      // error, so the friendly wording has to be reconstructed here.
      setMessage(
        normalized.includes("approved account list") || normalized.includes("database error")
          ? "That email and code don't match the school's list. Check both, or ask an admin for a new code."
          : normalized.includes("already registered")
            ? "You already have a password. Sign in instead, or use the reset link below."
            : result.error.message,
      );
      return;
    }

    // With email confirmation on, there is no session until they click the
    // link. With it off, they are already signed in and the app moves on.
    if (result.data.session) return;
    setFirstTime(false);
    setNotice("Password saved. We've emailed you a confirmation link. Open it, then sign in. Not there? Check your spam or junk folder.");
  }

  /**
   * Accounts are created by an administrator and there is no self-signup, so a
   * forgotten password used to be a dead end that only a database owner could
   * open. Supabase mails the link; the reply is deliberately the same whether
   * or not the address exists, so this cannot be used to test who is on the
   * school roll.
   */
  async function sendReset() {
    const supabase = getSupabase();
    const address = email.trim();
    if (!supabase || !address) {
      setMessage("Enter your school email address first, then choose this again.");
      return;
    }

    setBusy(true);
    setMessage(null);
    await supabase.auth.resetPasswordForEmail(address, {
      redirectTo:
        typeof window === "undefined" ? undefined : `${window.location.origin}/reset-password`,
    });
    setBusy(false);
    setNotice(
      "If that address has an account, a reset link is on its way. Check your inbox, and your spam or junk folder too.",
    );
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (firstTime) {
      await register();
      return;
    }

    const supabase = getSupabase();
    if (!supabase || !email.trim() || !password) return;

    setBusy(true);
    setMessage(null);
    setNotice(null);
    const result = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    setBusy(false);

    if (result.error) {
      const normalized = result.error.message.toLowerCase();
      setMessage(
        normalized.includes("email not confirmed")
          ? "Confirm your email first: open the link we sent you (check spam or junk too), then sign in."
          : normalized.includes("invalid login credentials")
            ? "Wrong email or password. First time here? Use your sign-up code below."
            : result.error.message,
      );
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center px-4 py-12">
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight">ClubConnect</h1>
        <p className="mt-2 text-sm leading-relaxed text-subtle">
          {firstTime
            ? "Choose the password you will use from now on."
            : "Sign in to ClubConnect."}
        </p>
      </div>

      {error ? (
        <p role="alert" className="mb-4 rounded-[10px] border border-down/40 bg-down-soft px-4 py-3 text-sm text-ink">
          {error}
        </p>
      ) : null}

      <p className="mb-4 rounded-[10px] border border-line bg-surface/60 px-4 py-3 text-xs text-subtle">
        {mode !== "backend"
          ? "Supabase is not configured."
          : firstTime
            ? "Use the email and 8-character code the school gave you. Nobody else sees the password you choose."
            : "Sign in with your school email address."}
      </p>

      <Card>
        <form onSubmit={submit} autoComplete="off" className="space-y-4">
          <label className="grid gap-1 text-sm">
            Email
            <input
              name="email"
              type="email"
              autoComplete="off"
              placeholder="you@gmail.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
              className="w-full rounded border border-line bg-canvas px-3 py-2"
            />
          </label>
          {firstTime ? (
            <label className="grid gap-1 text-sm">
              Sign-up code
              <input
                name="signup-code"
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                placeholder="8 letters and numbers"
                maxLength={12}
                value={code}
                onChange={(event) => setCode(event.target.value.toUpperCase())}
                required
                className="w-full rounded border border-line bg-canvas px-3 py-2 font-mono tracking-[0.2em]"
              />
            </label>
          ) : null}
          <label className="grid gap-1 text-sm">
            Password
            <input
              name="password"
              type={visible ? "text" : "password"}
              autoComplete={firstTime ? "new-password" : "current-password"}
              placeholder={firstTime ? "New password, 8 characters or more" : "Password"}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
              className="w-full rounded border border-line bg-canvas px-3 py-2"
            />
          </label>

          <label className="flex items-center gap-2 text-sm text-subtle">
            <input
              type="checkbox"
              checked={visible}
              onChange={(event) => setVisible(event.target.checked)}
              className="h-4 w-4 accent-[var(--brand)]"
            />
            Show password
          </label>
          {message ? <p role="alert" className="text-sm text-down">{message}</p> : null}
          {notice ? <p role="status" className="text-sm text-subtle">{notice}</p> : null}
          <Button type="submit" disabled={busy || !email.trim() || !password} className="w-full">
            {busy ? (firstTime ? "Saving..." : "Signing in...") : firstTime ? "Save password" : "Sign in"}
          </Button>
          <div className="grid gap-1.5">
            <button
              type="button"
              onClick={() => {
                setFirstTime((value) => !value);
                setMessage(null);
                setNotice(null);
                setPassword("");
              }}
              disabled={busy}
              className="w-full text-center text-sm text-subtle underline underline-offset-2 hover:text-ink disabled:opacity-50"
            >
              {firstTime ? "I already have a password" : "First time here? Set your password"}
            </button>
            {firstTime ? null : (
              <button
                type="button"
                onClick={() => void sendReset()}
                disabled={busy}
                className="w-full text-center text-sm text-subtle underline underline-offset-2 hover:text-ink disabled:opacity-50"
              >
                Forgotten your password?
              </button>
            )}
          </div>
        </form>
      </Card>

      {/* The terms and privacy policy are not published yet, so this does not
          claim you agreed to them. Put the links back when those routes do. */}
      <p className="mt-8 text-center text-xs text-subtle">
        Accounts are created by the school.
      </p>
    </main>
  );
}
