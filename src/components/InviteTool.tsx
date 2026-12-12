"use client";

import { useState } from "react";

import { Avatar } from "@/components/Avatar";
import { Button, Card, TextInput } from "@/components/ui";
import { useActions, useDemo } from "@/demo/store";
import { membership } from "@/demo/selectors";
import { db } from "@/lib/db";
import type { Club, ClubMemberStatus } from "@/demo/types";
import { ClassTag } from "@/components/ClassTag";

type Result =
  | { kind: "idle" }
  | { kind: "none" }
  | { kind: "found"; userId: string }
  | { kind: "already"; userId: string; status: ClubMemberStatus };

/**
 * The only place a real email is ever used. Search is exact-match and returns
 * display identity only — no partial matching, no list, no echoing the email
 * back. That is what stops it becoming a browsable student directory.
 */
export function InviteTool({ club }: { club: Club }) {
  const { state } = useDemo();
  const { inviteToClub } = useActions();

  const [email, setEmail] = useState("");
  const [result, setResult] = useState<Result>({ kind: "idle" });

  const [searching, setSearching] = useState(false);

  async function search(e: React.FormEvent) {
    e.preventDefault();
    if (searching) return;
    // Emails are not in the browser (0026), so the lookup happens server-side
    // and answers with an id only.
    setSearching(true);
    let foundId: string | null = null;
    try {
      foundId = await db.findPersonByEmail(email.trim());
    } catch {
      foundId = null;
    }
    setSearching(false);
    if (!foundId || !state.users.some((u) => u.id === foundId)) {
      return setResult({ kind: "none" });
    }

    const existing = membership(state, club.id, foundId);
    setResult(
      existing
        ? { kind: "already", userId: foundId, status: existing.status }
        : { kind: "found", userId: foundId },
    );
  }

  const person =
    result.kind === "found" || result.kind === "already"
      ? state.users.find((u) => u.id === result.userId)
      : null;

  return (
    <Card>
      <p className="text-sm font-semibold">Invite a member</p>
      <p className="mt-1 text-xs leading-relaxed text-subtle">
        Type a student&apos;s full school email. You&apos;ll only ever see their
        display name and picture back - never their real name, and there is no
        list to browse.
      </p>

      <form onSubmit={search} className="mt-4 flex gap-2">
        <TextInput
          type="email"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            setResult({ kind: "idle" });
          }}
          placeholder="their school email"
        />
        <Button type="submit" disabled={!email.trim() || searching}>
          {searching ? "Searching…" : "Search"}
        </Button>
      </form>

      {result.kind === "none" ? (
        <p className="mt-3 text-sm text-subtle">
          No account with that exact email. Check the spelling - partial matches
          don&apos;t work on purpose.
        </p>
      ) : null}

      {person ? (
        <div className="mt-4 flex items-center gap-3 rounded-xl border border-line bg-canvas p-3">
          <Avatar identity={person} size="sm" />
          <span className="flex min-w-0 flex-1 items-baseline text-sm font-medium">
            <span className="truncate">{person.displayName}</span>
            <ClassTag user={person} />
          </span>

          {result.kind === "already" ? (
            <span className="text-xs text-subtle">
              {result.status === "accepted"
                ? "Already a member"
                : result.status === "requested"
                  ? "Asked to join — answer it under Members"
                  : "Invite pending"}
            </span>
          ) : (
            <Button
              onClick={() => {
                inviteToClub(club.id, person.id);
                setResult({ kind: "already", userId: person.id, status: "invited" });
                setEmail("");
              }}
            >
              Send invite
            </Button>
          )}
        </div>
      ) : null}

    </Card>
  );
}
