"use client";

import Link from "next/link";

import { ClubMark } from "@/components/ClubArt";
import { useDemo } from "@/demo/store";
import { activeClubs, trending, upcoming } from "@/demo/board";
import { relativeDay } from "@/components/ui";

/**
 * The column beside the feed.
 *
 * Everything on it is derived from what is already in the app — the most
 * reacted-to posts of the last week, the clubs with the most members, the next
 * events on the calendar. Nothing here is decorative: the point is to fill the
 * space with things worth clicking rather than with a bigger heading.
 *
 * Each panel renders nothing at all when it has nothing to say, so a brand-new
 * school does not get three empty boxes.
 */
export function DiscoverRail() {
  const { state } = useDemo();
  const hot = trending(state, 3);
  const clubs = activeClubs(state, 5).filter((entry) => entry.size > 0);
  const events = upcoming(state, 3);

  if (hot.length === 0 && clubs.length === 0 && events.length === 0) return null;

  return (
    <aside className="space-y-6" aria-label="Discover">
      {hot.length > 0 ? (
        <Panel title="Most discussed">
          <ol className="space-y-3">
            {hot.map((post, index) => (
              <li key={post.id} className="flex gap-3">
                <span className="pt-0.5 text-[11px] font-medium tabular-nums text-subtle/70">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <span className="min-w-0">
                  <span className="block text-[13px] font-medium leading-snug">
                    {post.title}
                  </span>
                  <span className="mt-0.5 block text-[11px] text-subtle">
                    {post.positive + post.negative} reactions
                    {post.pollTotal > 0 ? ` · ${post.pollTotal} votes` : ""}
                  </span>
                </span>
              </li>
            ))}
          </ol>
        </Panel>
      ) : null}

      {events.length > 0 ? (
        <Panel title="Up next" href="/events" hrefLabel="Calendar">
          <ul className="space-y-3">
            {events.map((event) => (
              <li key={event.id} className="flex gap-3">
                <span
                  aria-hidden="true"
                  className="mt-1 h-8 w-1 shrink-0 rounded-full"
                  style={{ background: event.color }}
                />
                <span className="min-w-0">
                  <span className="block truncate text-[13px] font-medium">{event.title}</span>
                  <span className="mt-0.5 block text-[11px] text-subtle">
                    {relativeDay(event.date)}
                    {event.allDay
                      ? ""
                      : ` · ${new Date(event.date).toLocaleTimeString(undefined, {
                          hour: "numeric",
                          minute: "2-digit",
                        })}`}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </Panel>
      ) : null}

      {clubs.length > 0 ? (
        <Panel title="Active clubs" href="/clubs" hrefLabel="All">
          <ul className="space-y-2.5">
            {clubs.map(({ club, size }) => (
              <li key={club.id}>
                <Link
                  href={`/clubs/${club.slug}`}
                  className="flex items-center gap-2.5 text-subtle transition-colors hover:text-ink"
                >
                  <ClubMark club={club} size="sm" />
                  <span className="min-w-0 flex-1 truncate text-[13px]">{club.name}</span>
                  <span className="shrink-0 text-[11px] tabular-nums">{size}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
      ) : null}
    </aside>
  );
}

function Panel({
  title,
  href,
  hrefLabel,
  children,
}: {
  title: string;
  href?: string;
  hrefLabel?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-line bg-surface/70 p-4 backdrop-blur-[2px]">
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <h2 className="text-[10px] font-medium uppercase tracking-[0.18em] text-subtle">
          {title}
        </h2>
        {href ? (
          <Link href={href} className="text-[11px] text-subtle underline-offset-2 hover:underline">
            {hrefLabel}
          </Link>
        ) : null}
      </div>
      {children}
    </section>
  );
}
