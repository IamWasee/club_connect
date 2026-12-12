"use client";

import { useRef, useState } from "react";

import { DotsThreeOutlineIcon, PushPinIcon } from "@phosphor-icons/react";

import { Avatar } from "@/components/Avatar";
import { Badge } from "@/components/ui";
import { ConfirmDialog } from "@/components/Dialogs";
import { Linkify } from "@/components/Linkify";
import { Poll } from "@/components/Poll";
import { ReactionBar } from "@/components/ReactionBar";
import { useActions, useDemo } from "@/demo/store";
import { ROLE_LABELS, councilSeat } from "@/demo/selectors";
import { useClickOutside } from "@/hooks/use-click-outside";
import type { FeedPost } from "@/demo/selectors";
import { ClassTag } from "@/components/ClassTag";

/**
 * One post on a board.
 *
 * Byline row, title in Archivo, body clamped to four lines with an inline
 * "Read all", then tags, then the poll, then the reaction bar. Nothing else:
 * there is no comment count, no reply, no share and no view count, because
 * none of those exist here — a poll is how a post asks something back.
 *
 * Clamping matters more than it looks. A feed of full essays is what made the
 * Board feel empty of *items* even when it had posts in it.
 */
export function PostCard({
  post,
  canDelete,
  canPin = false,
}: {
  post: FeedPost;
  canDelete: boolean;
  canPin?: boolean;
}) {
  const { state } = useDemo();
  const { deletePost, togglePin } = useActions();
  const [confirming, setConfirming] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [full, setFull] = useState(false);
  const menu = useRef<HTMLDivElement>(null);

  useClickOutside(menu, () => setMenuOpen(false));

  const author = post.author ?? { displayName: "Former student", pfpUrl: null };
  const standing = post.author ? standingFor(state, post.author.id) : null;

  return (
    <article
      className={`relative grid gap-3 rounded-md border p-4 shadow-e1 backdrop-blur-card ${
        post.pinned ? "border-transparent bg-brand-soft" : "border-line bg-surface/[0.88]"
      }`}
    >
      <header className="flex items-start gap-2.5">
        <Avatar identity={author} />
        <div className="grid min-w-0 flex-1 gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <strong className="flex min-w-0 items-baseline text-base font-semibold">
              <span className="truncate">{author.displayName}</span>
              <ClassTag user={author} />
            </strong>
            {standing ? (
              <span className="truncate rounded-xs border border-line-strong px-2 py-px text-xs text-subtle">
                {standing}
              </span>
            ) : null}
          </div>
          <PostedAt iso={post.createdAt} />
        </div>

        <div className="flex flex-none items-center gap-2">
          {post.pinned ? (
            <Badge tone="brand" uppercase>
              <PushPinIcon size={12} weight="bold" aria-hidden="true" />
              Pinned
            </Badge>
          ) : null}

          {canDelete || canPin ? (
          <div ref={menu} className="relative shrink-0">
            <button
              type="button"
              aria-label="Post actions"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((v) => !v)}
              className="-mr-2 -mt-2 grid h-11 w-11 place-items-center text-subtle transition-colors duration-[var(--dur-1)] hover:text-ink"
            >
              <DotsThreeOutlineIcon size={17} aria-hidden="true" />
            </button>

            {menuOpen ? (
              <div className="absolute right-0 top-full z-20 mt-1 w-44 overflow-hidden rounded-sm border border-line bg-surface py-1 shadow-e2">
                {canPin ? (
                  <button
                    type="button"
                    onClick={() => {
                      togglePin(post.id);
                      setMenuOpen(false);
                    }}
                    className="block w-full px-3 py-2 text-left text-xs transition-colors hover:bg-brand-soft"
                  >
                    {post.pinned ? "Unpin from the top" : "Pin to the top"}
                  </button>
                ) : null}
                {canDelete ? (
                  <button
                    type="button"
                    onClick={() => {
                      setConfirming(true);
                      setMenuOpen(false);
                    }}
                    className="block w-full px-3 py-2 text-left text-xs text-down transition-colors hover:bg-down-soft"
                  >
                    Delete post
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>
          ) : null}
        </div>
      </header>

      <div className="grid max-w-[var(--measure-feed)] gap-2">
        <h3 className="text-balance text-d4">{post.title}</h3>

        {/* Still plain text: Linkify only wraps matched URLs in <a> elements
            and inserts everything else as React text nodes, so a post cannot
            inject markup into anyone else's page. */}
        <p
          className="whitespace-pre-wrap break-words text-pretty text-lg leading-[var(--leading-body)] text-ink"
          style={
            full
              ? undefined
              : {
                  display: "-webkit-box",
                  WebkitLineClamp: 4,
                  WebkitBoxOrient: "vertical",
                  overflow: "hidden",
                }
          }
        >
          <Linkify text={post.content} />
        </p>

        {post.content.length > 260 ? (
          <button
            type="button"
            onClick={() => setFull((v) => !v)}
            className="justify-self-start text-sm font-semibold text-brand"
          >
            {full ? "Show less" : "Read all"}
          </button>
        ) : null}
      </div>

      {post.imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={post.imageUrl}
          alt=""
          loading="lazy"
          className="block max-h-80 w-full rounded-sm border border-line object-cover"
        />
      ) : null}

      {post.tags.length > 0 ? (
        <ul className="flex flex-wrap gap-1.5">
          {post.tags.map((tag) => (
            <li key={tag}>
              <Badge tone="outline">#{tag}</Badge>
            </li>
          ))}
        </ul>
      ) : null}

      {post.poll ? <Poll post={post} /> : null}

      <ReactionBar
        postId={post.id}
        positive={post.positive}
        negative={post.negative}
        myReaction={post.myReaction}
      />

      <ConfirmDialog
        open={confirming}
        title="Delete this post?"
        body={`“${post.title}” and every reaction on it will be removed.`}
        confirmLabel="Delete post"
        onConfirm={() => deletePost(post.id)}
        onClose={() => setConfirming(false)}
      />
    </article>
  );
}

/**
 * The line under a name. The council seat is more specific than the account
 * role, so it wins where someone holds both.
 */
function standingFor(state: ReturnType<typeof useDemo>["state"], userId: string): string | null {
  const seat = councilSeat(state, userId);
  if (seat === "president") return "Council President";
  if (seat === "vice-president") return "Council Vice President";
  if (seat === "member") return "Student Council";
  const customRole = state.councilRoles.find((role) => role.id === seat);
  if (customRole) return customRole.label;

  const club = state.clubs.find((c) => c.presidentId === userId || c.vpId === userId);
  if (club) return `${club.presidentId === userId ? "President" : "VP"}, ${club.name}`;

  const user = state.users.find((u) => u.id === userId);
  return user && user.role !== "student" ? ROLE_LABELS[user.role] : null;
}

function PostedAt({ iso }: { iso: string }) {
  const date = new Date(iso);
  const mins = Math.round((Date.now() - date.getTime()) / 60_000);

  // Short and relative for the first day, then the date. 24-hour, no "ago":
  // a board that says "3 days ago" for everything stops telling you anything.
  const label =
    mins < 1
      ? "now"
      : mins < 60
        ? `${mins}m`
        : mins < 1440
          ? `${Math.round(mins / 60)}h`
          : mins < 10_080
            ? date.toLocaleDateString(undefined, { weekday: "short" })
            : date.toLocaleDateString(undefined, { day: "numeric", month: "short" });

  return (
    <time
      dateTime={iso}
      title={date.toLocaleString(undefined, { hour12: false })}
      className="font-mono text-xs text-subtle"
    >
      {label}
    </time>
  );
}
