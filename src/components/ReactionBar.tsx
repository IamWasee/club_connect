"use client";

import { ArrowFatDownIcon, ArrowFatUpIcon } from "@phosphor-icons/react";

import { useActions } from "@/demo/store";
import type { ReactionType } from "@/demo/types";

/**
 * THE primary interaction in the whole product. Two states, no emoji palette.
 *
 * Three things make it feel like enough:
 *   1. a segmented pill — one target each, 44px tall, hairline divider;
 *   2. a count that ROLLS when it changes, so the tap has weight;
 *   3. a balance rule beneath it, split in proportion to the two counts, so a
 *      post's reception is legible at a glance without a vanity number.
 *
 * The bloom on activation is decorative; the fill and the count are painted
 * immediately, so nothing here depends on motion.
 */
const SIDES = {
  positive: {
    Icon: ArrowFatUpIcon,
    word: "agree",
    roll: "cc-roll-up",
    fill: "bg-up-soft text-up",
  },
  negative: {
    Icon: ArrowFatDownIcon,
    word: "disagree",
    roll: "cc-roll-down",
    fill: "bg-down-soft text-down",
  },
} as const;

export function ReactionBar({
  postId,
  positive,
  negative,
  myReaction,
  balance = true,
}: {
  postId: string;
  positive: number;
  negative: number;
  myReaction: ReactionType | null;
  balance?: boolean;
}) {
  const { react } = useActions();
  const counts = { positive, negative };
  const total = positive + negative;
  const pct = total ? Math.round((positive / total) * 100) : 50;

  return (
    <div className="grid justify-items-start gap-2">
      <div
        className="inline-flex items-center overflow-hidden rounded-full border bg-surface"
        style={{ borderColor: myReaction ? "var(--line-strong)" : "var(--line)" }}
      >
        {(["positive", "negative"] as const).map((type, index) => {
          const { Icon, word, roll, fill } = SIDES[type];
          const active = myReaction === type;
          const count = counts[type];

          return (
            <div key={type} className="flex items-stretch">
              {index === 1 ? (
                <span aria-hidden="true" className="w-px self-stretch bg-line" />
              ) : null}
              <button
                type="button"
                onClick={() => react(postId, type)}
                aria-pressed={active}
                aria-label={`${active ? "Remove your " : ""}${word}, ${count} so far`}
                className={`relative inline-flex h-10 items-center gap-1.5 overflow-hidden px-3 transition-colors duration-[var(--dur-2)] ease-[var(--ease-standard)] ${
                  active ? `${fill} font-semibold` : "font-medium text-subtle hover:text-ink"
                }`}
              >
                {active ? (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute left-3 top-1/2 -ml-3 -mt-5 h-10 w-10 rounded-full bg-current"
                    style={{
                      animation: "cc-bloom var(--dur-3) var(--ease-standard) both",
                    }}
                  />
                ) : null}
                <Icon size={17} weight={active ? "fill" : "regular"} aria-hidden="true" />
                {/* Keyed on the value so the roll replays whenever it changes. */}
                <span
                  key={count}
                  className="relative inline-block font-mono text-sm tabular-nums"
                  style={{ animation: `${roll} var(--dur-2) var(--ease-standard) both` }}
                >
                  {count}
                </span>
              </button>
            </div>
          );
        })}
      </div>

      {balance && total > 0 ? (
        <div
          className="flex items-center gap-2"
          title={`${positive} agree · ${negative} disagree`}
        >
          <span
            aria-hidden="true"
            className="flex h-[3px] w-28 overflow-hidden rounded-full bg-down-soft"
          >
            <span
              className="bg-up transition-[width] duration-[var(--dur-3)] ease-[var(--ease-standard)]"
              style={{ width: `${pct}%` }}
            />
          </span>
          <span className="text-xs text-subtle">
            {pct}% agree · {total} {total === 1 ? "response" : "responses"}
          </span>
        </div>
      ) : null}
    </div>
  );
}
