"use client";

import { useState } from "react";

import { EventDialog } from "@/components/calendar/EventDialog";
import { EventForm } from "@/components/calendar/EventForm";
import { Button, EmptyState } from "@/components/ui";
import { useActions, useDemo } from "@/demo/store";
import { pastEvents, upcoming } from "@/demo/board";
import { isSignedUp } from "@/demo/selectors";
import type { Club, Event } from "@/demo/types";

/**
 * A club's own calendar.
 *
 * A club is not only a feed — most of them exist because they meet. Events
 * created here carry the club's id, so they show on the school calendar and on
 * this page, rather than being a second, separate calendar to keep in sync.
 */
export function ClubEvents({ club, canManage }: { club: Club; canManage: boolean }) {
  const { state } = useDemo();
  const [creating, setCreating] = useState(false);

  const next = upcoming(state, 8, club.id);
  const past = pastEvents(state, club.id, 6);

  return (
    <div className="space-y-8">
      {canManage && next.length > 0 ? (
        <div className="flex justify-end">
          <Button onClick={() => setCreating(true)}>Schedule something</Button>
        </div>
      ) : null}

      <section>
        <h3 className="mb-3 text-[11px] font-medium uppercase tracking-[0.18em] text-subtle">
          Upcoming ({next.length})
        </h3>
        {next.length === 0 ? (
          <EmptyState
            title="Nothing on the calendar."
            action={
              canManage ? (
                <Button onClick={() => setCreating(true)}>Schedule something</Button>
              ) : null
            }
          >
            {canManage
              ? "Put the next practice, meeting or trip on here and it lands on the school calendar too."
              : "When the club schedules a meeting it will show up here and on the school calendar."}
          </EmptyState>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {next.map((event) => (
              <li key={event.id}>
                <EventCard event={event} />
              </li>
            ))}
          </ul>
        )}
      </section>

      {past.length > 0 ? (
        <section>
          <h3 className="mb-3 text-[11px] font-medium uppercase tracking-[0.18em] text-subtle">
            Already happened
          </h3>
          <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface/70">
            {past.map((event) => (
              <li
                key={event.id}
                className="flex items-baseline justify-between gap-3 px-4 py-2.5 text-sm"
              >
                <span className="min-w-0 truncate">{event.title}</span>
                <span className="shrink-0 text-xs text-subtle">
                  {new Date(event.date).toLocaleDateString(undefined, {
                    month: "short",
                    day: "numeric",
                  })}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {creating ? (
        <EventForm startAt={new Date()} clubId={club.id} onDone={() => setCreating(false)} />
      ) : null}
    </div>
  );
}

/** One upcoming event: the date block, the details, and the RSVP. */
export function EventCard({ event }: { event: Event }) {
  const { state, me } = useDemo();
  const { toggleSignup } = useActions();
  const [open, setOpen] = useState(false);

  const start = new Date(event.date);
  const going = state.eventSignups.filter((s) => s.eventId === event.id).length;
  const mine = isSignedUp(state, event.id, me.id);

  return (
    <>
      <div className="flex h-full gap-4 rounded-2xl border border-line bg-surface/80 p-4 backdrop-blur-[2px]">
        <div
          className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-xl text-center"
          style={{ background: `${event.color}22`, color: event.color }}
        >
          <span className="text-[10px] font-medium uppercase tracking-[0.1em]">
            {start.toLocaleDateString(undefined, { weekday: "short" })}
          </span>
          <span className="font-display text-xl leading-none">{start.getDate()}</span>
        </div>

        <div className="flex min-w-0 flex-1 flex-col">
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="text-left text-sm font-semibold leading-snug hover:underline"
          >
            {event.title}
          </button>
          <p className="mt-1 truncate text-xs text-subtle">
            {event.allDay
              ? "All day"
              : start.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}
            {event.location ? ` · ${event.location}` : ""}
          </p>
          <p className="mt-1 text-xs text-subtle">
            {going} {going === 1 ? "person" : "people"} going
          </p>

          <button
            type="button"
            onClick={() => toggleSignup(event.id)}
            className={`mt-3 self-start rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
              mine ? "border-ink bg-ink text-paper" : "border-line text-subtle hover:border-ink"
            }`}
          >
            {mine ? "You're going" : "I'm going"}
          </button>
        </div>
      </div>

      {open ? <EventDialog event={event} onClose={() => setOpen(false)} /> : null}
    </>
  );
}
