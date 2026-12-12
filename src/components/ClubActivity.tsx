"use client";

import { Avatar } from "@/components/Avatar";
import { useDemo } from "@/demo/store";
import { clubActivity } from "@/demo/board";
import type { Club } from "@/demo/types";

/**
 * A club's own history.
 *
 * Nothing writes an activity row: every line is read back off something that
 * already had to be stored — when someone joined, when a post landed, when an
 * event was created. That is deliberate. A club that nobody has posted in
 * still has a history, so its page has something to show on day one instead of
 * an empty feed.
 */
export function ClubActivity({ club, limit = 6 }: { club: Club; limit?: number }) {
  const { state } = useDemo();
  const entries = clubActivity(state, club, limit);

  if (entries.length === 0) return null;

  return (
    <ol className="space-y-3.5">
      {entries.map((entry) => (
        <li key={entry.id} className="flex items-start gap-3">
          {entry.who ? (
            <Avatar identity={entry.who} size="xs" />
          ) : (
            <span
              aria-hidden="true"
              className="mt-1 h-2 w-2 shrink-0 rounded-full"
              style={{ background: club.themeColor }}
            />
          )}
          <p className="min-w-0 text-[13px] leading-snug text-subtle">
            <span className="font-medium text-ink">{entry.who?.displayName ?? "Someone"}</span>{" "}
            {entry.what}
            <span className="mt-0.5 block text-[11px] text-subtle/80">{ago(entry.at)}</span>
          </p>
        </li>
      ))}
    </ol>
  );
}

function ago(iso: string): string {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  if (mins < 1440) return `${Math.round(mins / 60)}h ago`;
  const days = Math.round(mins / 1440);
  if (days < 30) return `${days}d ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}
