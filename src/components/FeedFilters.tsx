"use client";

import { FEED_FILTERS, FILTER_LABELS } from "@/demo/board";
import type { FeedFilter } from "@/demo/board";

/**
 * The slices of a feed, under the composer.
 *
 * Same mechanic as the club tabs, lighter weight: no container, chips sit
 * directly on the wash, and the count of what is showing is stated at the end
 * so the filter is never ambiguous. A filter that would show nothing is dimmed
 * rather than hidden — a row that appears and disappears as people post is
 * harder to read than one that stays put.
 */
export function FeedFilters({
  active,
  counts,
  onSelect,
}: {
  active: FeedFilter;
  counts: Record<FeedFilter, number>;
  onSelect: (filter: FeedFilter) => void;
}) {
  const showing = counts[active];

  return (
    <nav
      aria-label="Filter the feed"
      className="-mx-1 mb-6 flex flex-wrap items-center gap-2 px-1"
    >
      {FEED_FILTERS.map((filter) => {
        const selected = filter === active;
        const empty = counts[filter] === 0;

        return (
          <button
            key={filter}
            type="button"
            aria-pressed={selected}
            onClick={() => onSelect(filter)}
            className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-sm transition-colors duration-[var(--dur-2)] ease-[var(--ease-standard)] ${
              selected
                ? "border-transparent bg-ink font-semibold text-canvas"
                : empty
                  ? "border-line font-medium text-subtle/50 hover:text-subtle"
                  : "border-line font-medium text-subtle hover:text-ink"
            }`}
          >
            {FILTER_LABELS[filter]}
          </button>
        );
      })}

      {/* State the count. A filter row that does not say what it is showing
          leaves you guessing whether it worked. */}
      <span className="ml-auto font-mono text-xs text-subtle">
        {showing} {showing === 1 ? "post" : "posts"}
      </span>
    </nav>
  );
}
