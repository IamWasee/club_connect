"use client";

import Link from "next/link";

import { Avatar } from "@/components/Avatar";
import { ClassTag } from "@/components/ClassTag";
import { Button, EmptyState, relativeDay } from "@/components/ui";
import { useActions, useDemo } from "@/demo/store";

/**
 * Everything waiting on a yes or no, across every club, in one place: members'
 * posts in review and students asking to join. Club officers still answer these
 * on their own club page; this is the admin's overview, so nothing sits
 * unanswered because a club's president went quiet.
 */
export function AdminApprovals() {
  const { state } = useDemo();
  const { reviewPost, answerJoinRequest } = useActions();

  const userById = new Map(state.users.map((u) => [u.id, u]));
  const clubById = new Map(state.clubs.map((c) => [c.id, c]));

  const posts = state.posts
    .filter((p) => p.status === "pending")
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const requests = state.clubMembers
    .filter((m) => m.status === "requested")
    .sort((a, b) => a.joinedAt.localeCompare(b.joinedAt));

  return (
    <div className="space-y-10">
      <section>
        <h2 className="mb-3 text-[11px] font-medium uppercase tracking-[0.18em] text-subtle">
          Posts in review ({posts.length})
        </h2>
        {posts.length === 0 ? (
          <EmptyState title="Nothing waiting.">Members&apos; club posts land here until someone approves them.</EmptyState>
        ) : (
          <ul className="space-y-3">
            {posts.map((post) => {
              const author = userById.get(post.authorId);
              const club = post.clubId ? clubById.get(post.clubId) : null;
              return (
                <li key={post.id} className="rounded-lg border border-line bg-surface p-4">
                  <div className="flex items-center gap-3">
                    {author ? <Avatar identity={author} size="sm" /> : null}
                    <div className="min-w-0 flex-1 text-sm">
                      <span className="font-medium">{author?.displayName ?? "Someone"}</span>
                      {author ? <ClassTag user={author} /> : null}
                      <span className="text-subtle">
                        {" "}
                        in{" "}
                        {club ? (
                          <Link href={`/clubs/${club.slug}`} className="underline-offset-2 hover:underline">
                            {club.name}
                          </Link>
                        ) : (
                          "the Board"
                        )}{" "}
                        · {relativeDay(post.createdAt)}
                      </span>
                    </div>
                  </div>
                  <h3 className="mt-3 font-semibold">{post.title}</h3>
                  <p className="mt-1 line-clamp-4 whitespace-pre-wrap text-sm text-ink/85">{post.content}</p>
                  <div className="mt-4 flex justify-end gap-2">
                    <Button size="sm" variant="danger" onClick={() => reviewPost(post.id, false)}>
                      Deny
                    </Button>
                    <Button size="sm" onClick={() => reviewPost(post.id, true)}>
                      Approve &amp; publish
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section>
        <h2 className="mb-3 text-[11px] font-medium uppercase tracking-[0.18em] text-subtle">
          Asking to join ({requests.length})
        </h2>
        {requests.length === 0 ? (
          <EmptyState title="No requests.">When a student asks to join a club it shows up here too.</EmptyState>
        ) : (
          <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">
            {requests.map((request) => {
              const person = userById.get(request.userId);
              const club = clubById.get(request.clubId);
              return (
                <li key={`${request.clubId}:${request.userId}`} className="flex flex-wrap items-center gap-3 px-4 py-3">
                  {person ? <Avatar identity={person} size="sm" /> : null}
                  <div className="min-w-0 flex-1 text-sm">
                    <span className="font-medium">{person?.displayName ?? "Someone"}</span>
                    {person ? <ClassTag user={person} /> : null}
                    <span className="text-subtle">
                      {" "}
                      → {club?.name ?? "a club"} · {relativeDay(request.joinedAt)}
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => answerJoinRequest(request.clubId, request.userId, false)}
                    >
                      Decline
                    </Button>
                    <Button size="sm" onClick={() => answerJoinRequest(request.clubId, request.userId, true)}>
                      Accept
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
