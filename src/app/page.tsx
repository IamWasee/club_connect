"use client";

import { useMemo, useState } from "react";

import { DiscoverRail } from "@/components/DiscoverRail";
import { FeedFilters } from "@/components/FeedFilters";
import { PostCard } from "@/components/PostCard";
import { PostComposer } from "@/components/PostComposer";
import { EmptyState, PageHead } from "@/components/ui";
import { Reveal } from "@/components/Motion";
import { useDemo } from "@/demo/store";
import { canDelete, canPostToMainForum, feed } from "@/demo/selectors";
import { filterCounts, filterFeed } from "@/demo/board";
import type { FeedFilter } from "@/demo/board";

export default function MainForumPage() {
  const { state, me, loadMorePosts } = useDemo();
  const [filter, setFilter] = useState<FeedFilter>("all");

  const posts = feed(state, null);
  const mayPost = canPostToMainForum(state, me);

  const counts = useMemo(() => filterCounts(posts), [posts]);
  const shown = useMemo(() => filterFeed(posts, filter), [posts, filter]);

  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_16rem] lg:items-start lg:gap-8">
      <div className="min-w-0">
        <PageHead
          label="The board"
          title="Announcements"
          lede="School-wide updates from the student council and admin. Say what you think with a reaction, or answer a poll."
        />

        {mayPost ? (
          <PostComposer clubId={null} placeholder="Post an announcement…" />
        ) : (
          <p className="mb-6 rounded-[10px] border border-line bg-surface/60 px-4 py-3 text-sm text-subtle">
            Student Council members and admins post here. You can react to anything on
            the feed and vote in any poll.
          </p>
        )}

        {posts.length > 0 ? (
          <FeedFilters active={filter} counts={counts} onSelect={setFilter} />
        ) : null}

        <div className="space-y-4">
          {posts.length === 0 ? (
            <EmptyState title="The board is quiet.">
              {mayPost
                ? "Nothing has been announced yet. Post the first one — a notice, a question, or a poll asking what everyone thinks."
                : "Nothing has been announced yet. When the council posts, it shows up here."}
            </EmptyState>
          ) : shown.length === 0 ? (
            <EmptyState title="Nothing under this filter.">
              {filter === "polls"
                ? "No one has asked a poll yet. Polls are how a post gets an answer back."
                : "Nothing is pinned right now. Pinning holds an important notice at the top of the board."}
            </EmptyState>
          ) : (
            shown.map((post, index) => (
              <Reveal key={post.id} index={index}>
                <PostCard
                  post={post}
                  canDelete={canDelete(me)}
                  canPin={mayPost}
                />
              </Reveal>
            ))
          )}
        </div>
        {state.hasMorePosts ? (
          <button
            type="button"
            onClick={() => void loadMorePosts()}
            className="mt-6 w-full rounded-lg border border-line px-4 py-3 text-sm font-semibold text-brand hover:bg-surface-hi"
          >
            Load more posts
          </button>
        ) : null}
      </div>

      {/* Beside the feed, not beside the nav: the rail on the far right is
          chrome, and a second one there would leave the page reading as two
          margins with a strip of content between them. */}
      <div className="mt-10 lg:sticky lg:top-8 lg:mt-0">
        <DiscoverRail />
      </div>
    </div>
  );
}
