"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import type { Club } from "@/demo/types";
import { accentFor } from "@/demo/initial";

export type CalendarScope = "all" | "clubs";

/**
 * State kept in localStorage, so "My clubs" and the clubs you hid are still
 * how you left them next time. Read after mount: the server render has no
 * localStorage, and reading it during render would mismatch hydration.
 */
export function usePersisted<T>(key: string, initial: T): [T, (value: T) => void] {
  const [value, setValue] = useState<T>(initial);
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(key);
      if (raw !== null) setValue(JSON.parse(raw) as T);
    } catch {
      /* private mode or bad JSON: keep the default */
    }
  }, [key]);
  const set = (next: T) => {
    setValue(next);
    try {
      window.localStorage.setItem(key, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  };
  return [value, set];
}

/** All events, or only the clubs you belong to. */
export function ScopeSwitch({
  scope,
  onScope,
}: {
  scope: CalendarScope;
  onScope: (scope: CalendarScope) => void;
}) {
  const options: Array<{ id: CalendarScope; label: string }> = [
    { id: "clubs", label: "My clubs" },
    { id: "all", label: "Everything" },
  ];
  return (
    <div
      role="radiogroup"
      aria-label="Which events to show"
      className="inline-flex gap-1 self-start rounded-full border border-line bg-paper p-1"
    >
      {options.map(({ id, label }) => {
        const selected = id === scope;
        return (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onScope(id)}
            className={`min-h-[2.125rem] rounded-full px-3.5 text-sm transition-colors duration-[var(--dur-2)] ${
              selected ? "bg-surface font-semibold text-ink shadow-e1" : "font-medium text-subtle hover:text-ink"
            }`}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}

/** One chip per club you're in. Tap to hide or show that club's events. */
export function ClubChips({
  clubs,
  hidden,
  onToggle,
  layout = "column",
}: {
  clubs: Club[];
  hidden: string[];
  onToggle: (clubId: string) => void;
  layout?: "column" | "row";
}) {
  if (clubs.length === 0) {
    return (
      <p className="text-xs leading-relaxed text-subtle">
        You&apos;re not in any clubs yet.{" "}
        <Link href="/clubs" className="text-brand underline underline-offset-4">
          Find one
        </Link>{" "}
        and its events show up here.
      </p>
    );
  }

  return (
    <ul
      aria-label="Your clubs"
      className={
        layout === "row"
          ? "flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]"
          : "flex flex-col gap-1"
      }
    >
      {clubs.map((club) => {
        const on = !hidden.includes(club.id);
        const color = accentFor(club);
        return (
          <li key={club.id} className="shrink-0">
            <button
              type="button"
              aria-pressed={on}
              onClick={() => onToggle(club.id)}
              className={`flex w-full items-center gap-2 rounded-full border px-3 py-1.5 text-left text-xs transition-colors duration-[var(--dur-1)] ${
                on ? "border-line bg-surface text-ink" : "border-dashed border-line text-subtle"
              }`}
            >
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 shrink-0 rounded-full border"
                style={{
                  background: on ? color : "transparent",
                  borderColor: color,
                }}
              />
              <span className="truncate">{club.name}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
