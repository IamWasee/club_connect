import { describe, expect, it } from "vitest";

import {
  awaitingReview,
  canSubmitToClub,
  feed,
  postStatusFor,
  reviewQueue,
} from "./selectors";
import { createEmpty } from "./initial";
import type { Club, DemoState, Post, User } from "./types";

/**
 * The club review flow, which had no coverage at all.
 *
 * These are the rules the database also has to enforce — migration 0015 adds
 * the `guard_post_write` trigger for exactly the case in "a member cannot
 * publish their own submission". If one of these ever disagrees with the
 * trigger, the trigger is right and this is the bug.
 */
const club: Club = {
  id: "club-debate",
  slug: "debate",
  name: "Debate Club",
  description: "",
  logoUrl: null,
    bannerUrl: null,
  themeColor: "#2f6b4f",
  pattern: "podium",
  presidentId: "prez",
  vpId: "veep",
};

function user(id: string, role: User["role"] = "student"): User {
  return { id, displayName: id, email: `${id}@example.com`, pfpUrl: null, role };
}

function post(id: string, authorId: string, status: Post["status"]): Post {
  return {
    id,
    authorId,
    clubId: club.id,
    title: id,
    content: "body",
    imageUrl: null,
    createdAt: `2026-09-0${id.length}T10:00:00.000Z`,
    status,
    reviewedById: null,
    reviewedAt: null,
    pinned: false,
    tags: [],
    poll: null,
  };
}

function school(): DemoState {
  return {
    ...createEmpty(),
    clubs: [club],
    users: [user("prez"), user("veep"), user("member"), user("outsider")],
    clubMembers: [
      { clubId: club.id, userId: "prez", status: "accepted", role: "officer", invitedById: null, joinedAt: "2026-01-01T00:00:00.000Z" },
      { clubId: club.id, userId: "veep", status: "accepted", role: "officer", invitedById: null, joinedAt: "2026-01-01T00:00:00.000Z" },
      { clubId: club.id, userId: "member", status: "accepted", role: "member", invitedById: "prez", joinedAt: "2026-01-02T00:00:00.000Z" },
    ],
    posts: [
      post("published", "prez", "published"),
      post("waiting", "member", "pending"),
      post("refused", "member", "denied"),
    ],
  };
}

describe("club post review", () => {
  it("publishes an officer's post and holds a member's for review", () => {
    const state = school();
    expect(postStatusFor(state, club.id, user("prez"))).toBe("published");
    expect(postStatusFor(state, club.id, user("veep"))).toBe("published");
    expect(postStatusFor(state, club.id, user("member"))).toBe("pending");
  });

  it("lets an admin publish anywhere", () => {
    const state = school();
    expect(postStatusFor(state, club.id, user("root", "admin"))).toBe("published");
  });

  it("never routes a main-forum post through review", () => {
    const state = school();
    expect(postStatusFor(state, null, user("member"))).toBe("published");
  });

  it("refuses a non-member the right to write in the club at all", () => {
    const state = school();
    expect(canSubmitToClub(state, club, user("member"))).toBe(true);
    expect(canSubmitToClub(state, club, user("outsider"))).toBe(false);
  });

  it("keeps pending and denied posts out of the feed", () => {
    const ids = feed(school(), club.id).map((p) => p.id);
    expect(ids).toEqual(["published"]);
  });

  it("shows an officer the whole queue", () => {
    const state = school();
    const ids = reviewQueue(state, club, user("prez")).map((p) => p.id);
    expect(ids.sort()).toEqual(["refused", "waiting"]);
    expect(awaitingReview(state, club, user("prez"))).toBe(1);
  });

  it("shows a member only their own submissions, decided or not", () => {
    const state = school();
    const queue = reviewQueue(state, club, user("member"));
    expect(queue.map((p) => p.id).sort()).toEqual(["refused", "waiting"]);
    expect(queue.every((p) => p.authorId === "member")).toBe(true);
  });

  it("does not leak one member's submission to another member", () => {
    const state = school();
    state.users.push(user("other"));
    state.clubMembers.push({
      clubId: club.id, userId: "other", status: "accepted", role: "member",
      invitedById: "prez", joinedAt: "2026-01-03T00:00:00.000Z",
    });
    expect(reviewQueue(state, club, user("other"))).toEqual([]);
    expect(awaitingReview(state, club, user("other"))).toBe(0);
  });

  it("counts only what is still waiting, not what was already ruled on", () => {
    const state = school();
    expect(awaitingReview(state, club, user("member"))).toBe(1);
  });
});
