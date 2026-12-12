"use client";

import { CheckCircleIcon } from "@phosphor-icons/react";

import { useActions } from "@/demo/store";
import type { FeedPost } from "@/demo/selectors";

/**
 * The second and last way to respond.
 *
 * There are no comments, replies or shares anywhere in ClubConnect and there
 * are not going to be: a school board where anyone can reply to anyone under
 * their own name is a place to argue, and moderating it would fall on
 * students. A reaction says how you feel about a post; a poll lets the post
 * ask a question and get an answer that can be counted.
 *
 * 2–6 options, one vote each, results hidden until you vote, voting your own
 * option again takes it back. Before voting each option is a 44px button;
 * after voting each becomes a bar whose fill width animates while the
 * percentage is painted immediately — so the result is readable even if the
 * transition never runs.
 */
export function Poll({ post }: { post: FeedPost }) {
  const { votePoll } = useActions();
  if (!post.poll) return null;

  const { pollTotal: total, myVote } = post;
  const voted = myVote !== null;

  return (
    <div className="grid gap-2.5 rounded-sm border border-line bg-paper p-3">
      <div className="flex items-baseline justify-between gap-2.5">
        <strong className="text-base font-semibold">Pick one</strong>
        <span className="shrink-0 font-mono text-xs text-subtle">
          {voted ? `${total} ${total === 1 ? "vote" : "votes"}` : "results hidden"}
        </span>
      </div>

      <div role="group" aria-label="Poll options" className="grid gap-2">
        {post.poll.options.map((option, index) => {
          const count = post.pollCounts[option.id] ?? 0;
          const pct = voted && total ? Math.round((count / total) * 100) : 0;
          const mine = myVote === option.id;

          return (
            <button
              key={option.id}
              type="button"
              onClick={() => votePoll(post.id, option.id)}
              aria-pressed={mine}
              aria-label={`${option.label}${
                voted ? `, ${pct} percent, ${count} votes` : ""
              }${mine ? ", your vote" : ""}`}
              className="relative flex min-h-11 items-center gap-2.5 overflow-hidden rounded-sm border bg-surface px-3 py-2 text-left transition-colors duration-[var(--dur-2)] ease-[var(--ease-standard)]"
              style={{ borderColor: mine ? "var(--brand)" : "var(--line-strong)" }}
            >
              {voted ? (
                <span
                  aria-hidden="true"
                  className="absolute inset-y-0 left-0 transition-[width] duration-[var(--dur-3)] ease-[var(--ease-standard)]"
                  style={{
                    width: `${pct}%`,
                    background: mine ? "var(--brand-soft)" : "var(--surface-hi)",
                    transitionDelay: `calc(${index} * var(--stagger))`,
                  }}
                />
              ) : null}

              <span
                className={`relative min-w-0 flex-1 text-base text-ink ${
                  mine ? "font-semibold" : "font-normal"
                }`}
              >
                {option.label}
              </span>

              {mine ? (
                <CheckCircleIcon
                  size={16}
                  weight="fill"
                  aria-hidden="true"
                  className="relative shrink-0 text-brand"
                />
              ) : null}

              {voted ? (
                <span className="relative min-w-10 shrink-0 text-right font-mono text-sm tabular-nums text-subtle">
                  {pct}%
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      <p className="text-xs text-subtle">
        {voted
          ? "Tap your option again to take your vote back."
          : "One vote each. Results appear once you vote."}
      </p>
    </div>
  );
}
