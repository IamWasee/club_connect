"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { BugIcon } from "@phosphor-icons/react";

import { Overlay } from "@/components/Motion";
import { Button, Card, TextArea } from "@/components/ui";
import { useDemo } from "@/demo/store";
import { db } from "@/lib/db";

type Phase = "writing" | "sending" | "sent" | "failed";

/**
 * "Report a bug". The page and browser go along automatically, so the person
 * only has to say what went wrong. Reports land in `bug_reports` (0025), which
 * only admins can read.
 *
 * `variant="rail"` is the icon in the desktop rail; `"row"` is a full-width
 * row for the profile page, which is where it lives on phones.
 */
export function BugReport({ variant }: { variant: "rail" | "row" }) {
  const { me } = useDemo();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [phase, setPhase] = useState<Phase>("writing");

  const text = message.trim();
  const tooShort = text.length < 5;

  function close() {
    setOpen(false);
    // Keep a half-written report if they close by accident; clear a sent one.
    if (phase === "sent") {
      setMessage("");
      setPhase("writing");
    }
    if (phase === "failed") setPhase("writing");
  }

  async function send(event: React.FormEvent) {
    event.preventDefault();
    if (tooShort || phase === "sending") return;
    setPhase("sending");
    try {
      await db.insertBugReport({
        reporter_id: me.id,
        page: pathname.slice(0, 200),
        message: text.slice(0, 2000),
        user_agent: navigator.userAgent.slice(0, 400),
      });
      setPhase("sent");
    } catch {
      setPhase("failed");
    }
  }

  return (
    <>
      {variant === "rail" ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Report a bug"
          className="grid h-11 w-11 place-items-center rounded-sm text-subtle transition-colors duration-[var(--dur-1)] hover:bg-surface-hi hover:text-ink"
        >
          <BugIcon size={19} aria-hidden="true" />
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex w-full items-center gap-3 rounded-xl border border-line bg-surface px-4 py-3 text-left text-sm transition-colors duration-[var(--dur-1)] hover:bg-surface-hi"
        >
          <BugIcon size={18} className="text-subtle" aria-hidden="true" />
          <span className="flex-1 font-medium">Report a bug</span>
          <span className="text-xs text-subtle">Something broken? Tell us.</span>
        </button>
      )}

      <Overlay open={open} onClose={close} labelledBy="bug-report-heading">
        <Card className="w-full">
          {phase === "sent" ? (
            <div className="space-y-4">
              <h2 id="bug-report-heading" className="text-d4">
                Thanks — it&apos;s with the team.
              </h2>
              <p className="text-sm text-subtle">
                We saw which page you were on, so there&apos;s nothing else you need to add.
              </p>
              <div className="flex justify-end">
                <Button onClick={close}>Done</Button>
              </div>
            </div>
          ) : (
            <form onSubmit={send} className="space-y-4">
              <div>
                <h2 id="bug-report-heading" className="text-d4">
                  Report a bug
                </h2>
                <p className="mt-1.5 text-sm text-subtle">
                  What did you do, and what happened instead? The page you&apos;re on is
                  sent along automatically.
                </p>
              </div>

              <TextArea
                autoFocus
                rows={5}
                maxLength={2000}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="I tapped Ask to join and nothing happened…"
                aria-label="What went wrong"
              />

              {phase === "failed" ? (
                <p className="text-sm text-down" role="alert">
                  That didn&apos;t send. Check your connection and try again.
                </p>
              ) : null}

              <div className="flex justify-end gap-2">
                <Button type="button" variant="ghost" onClick={close}>
                  Cancel
                </Button>
                <Button type="submit" disabled={tooShort || phase === "sending"}>
                  {phase === "sending" ? "Sending…" : "Send report"}
                </Button>
              </div>
            </form>
          )}
        </Card>
      </Overlay>
    </>
  );
}
