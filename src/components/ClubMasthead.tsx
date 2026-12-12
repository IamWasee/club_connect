"use client";

import { ClockIcon, MedalIcon, UserCircleDashedIcon } from "@phosphor-icons/react";

import { Avatar } from "@/components/Avatar";
import { Badge } from "@/components/ui";
import { accentFor } from "@/demo/initial";
import type { Club, User } from "@/demo/types";

/**
 * A club's header.
 *
 * Replaces the banner image that made every club look the same. Type-led: a
 * monogram tile, the name in Archivo at d2, one line of description, then a
 * stats strip on a hairline rule. A club's identity comes from the full-page
 * scene behind the page and from the accent used here — never from a
 * photograph across the top.
 */
export function ClubMasthead({
  club,
  people,
  roster,
  memberCount,
  postCount,
  meetingNote,
  action,
}: {
  club: Club;
  people: { president: User | null; vp: User | null };
  roster: User[];
  memberCount: number;
  postCount: number;
  meetingNote?: string;
  action?: React.ReactNode;
}) {
  const accent = accentFor(club);
  const officerNames = [
    people.president ? `${people.president.displayName} · President` : null,
    people.vp ? `${people.vp.displayName} · VP` : null,
  ].filter((entry): entry is string => entry !== null);

  return (
    <header className="grid gap-4">
      <div className="flex flex-wrap items-start gap-4">
        <span
          aria-hidden="true"
          className="grid h-[46px] w-[46px] flex-none place-items-center rounded-sm font-display text-[1.35rem] tracking-[-0.045em] text-surface"
          style={{ background: accent }}
        >
          {club.name.slice(0, 2).toUpperCase()}
        </span>

        <div className="grid min-w-[16ch] flex-1 gap-2">
          <span className="text-label uppercase text-subtle">Club</span>
          {/* Not animated, for the same reason the other page headings are
              not: an entrance that stalls leaves the page's own name
              unreadable. */}
          <h1 className="text-balance text-d3 sm:text-d2">{club.name}</h1>
          {club.description ? (
            <p className="max-w-[var(--measure-prose)] text-pretty text-lg leading-[var(--leading-normal)] text-subtle">
              {club.description}
            </p>
          ) : null}
        </div>

        {action ? <div className="flex flex-none gap-2.5 pt-2.5">{action}</div> : null}
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5 border-t border-line-strong pt-3 text-sm text-subtle">
        <span className="inline-flex items-center gap-2">
          {roster.length > 0 ? (
            <span className="inline-flex items-center">
              {roster.slice(0, 5).map((person, index) => (
                <span key={person.id} className={index ? "-ml-1.5" : ""}>
                  <Avatar identity={person} size="xs" />
                </span>
              ))}
            </span>
          ) : null}
          {/* An avatar stack alone is decoration; the written total is the
              part that carries the information. */}
          {memberCount} {memberCount === 1 ? "member" : "members"}
        </span>

        {officerNames.length > 0 ? (
          <span className="inline-flex items-center gap-1.5">
            <MedalIcon size={13} weight="fill" aria-hidden="true" className="text-brand" />
            {officerNames.join(" · ")}
          </span>
        ) : (
          <Badge tone="outline">
            <UserCircleDashedIcon size={12} weight="bold" aria-hidden="true" />
            Officer seats open
          </Badge>
        )}

        {meetingNote ? (
          <span className="inline-flex items-center gap-1.5">
            <ClockIcon size={13} aria-hidden="true" />
            {meetingNote}
          </span>
        ) : null}

        <span className="ml-auto font-mono text-xs">
          {postCount} {postCount === 1 ? "post" : "posts"}
        </span>
      </div>
    </header>
  );
}

/**
 * Segmented control.
 *
 * Seven tabs on a club page, so it scrolls horizontally on phones. The active
 * tab is a filled pill, not an underline — an underline at 13px is not enough
 * signal at phone width, and the underlined tab strip is the school-portal
 * tell this redesign exists to remove. Counts ride inside the tab, because the
 * number is usually the reason to go there.
 */
export function ClubTabs<T extends string>({
  tabs,
  active,
  accent,
  onSelect,
}: {
  tabs: ReadonlyArray<{ id: T; label: string; count?: number }>;
  active: T;
  accent: string;
  onSelect: (id: T) => void;
}) {
  return (
    <div
      role="tablist"
      aria-label="Sections"
      className="mt-6 flex max-w-full gap-1 overflow-x-auto rounded-full border border-line bg-paper p-1 [scrollbar-width:none]"
    >
      {tabs.map(({ id, label, count }) => {
        const selected = id === active;
        return (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onSelect(id)}
            className={`inline-flex min-h-[2.375rem] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-sm transition-colors duration-[var(--dur-2)] ease-[var(--ease-standard)] ${
              selected
                ? "bg-surface font-semibold text-ink shadow-e1"
                : "font-medium text-subtle hover:text-ink"
            }`}
            style={selected ? { color: accent } : undefined}
          >
            {label}
            {count !== undefined ? (
              <span
                className={`rounded-xs px-1.5 font-mono text-xs ${
                  selected ? "bg-brand-soft text-brand" : "bg-surface-hi text-subtle"
                }`}
              >
                {count}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
