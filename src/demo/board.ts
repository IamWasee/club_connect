import { feed, roster, rosterSize, userById } from "./selectors";
import type { FeedPost } from "./selectors";
import type { Club, ClubResource, DemoState, Event, User } from "./types";

/**
 * What turns a list of posts into a board.
 *
 * Split out of `selectors.ts` so the permission rules stay one readable file:
 * everything here is presentation — how a feed is sliced, what the discover
 * rail shows, what a club's history looks like. Nothing in this module decides
 * who may do anything.
 */

/**
 * How a feed can be sliced.
 *
 * Deliberately short. Every extra filter is another thing that can be empty,
 * and an empty filter is what made the page feel dead in the first place.
 */
export const FEED_FILTERS = ["all", "latest", "popular", "polls", "pinned"] as const;
export type FeedFilter = (typeof FEED_FILTERS)[number];

export const FILTER_LABELS: Record<FeedFilter, string> = {
  all: "All",
  latest: "Latest",
  popular: "Popular",
  polls: "Polls",
  pinned: "Pinned",
};

const engagement = (post: FeedPost) => post.positive + post.negative + post.pollTotal;

/** Pinned posts first, then whatever the filter asked for. */
export function filterFeed(posts: FeedPost[], filter: FeedFilter): FeedPost[] {
  const chosen =
    filter === "polls"
      ? posts.filter((p) => p.poll !== null)
      : filter === "pinned"
        ? posts.filter((p) => p.pinned)
        : posts;

  if (filter === "popular") {
    return [...chosen].sort((a, b) => engagement(b) - engagement(a));
  }
  if (filter === "pinned") return chosen;

  // `all` and `latest` are both newest-first; `all` floats the pinned ones.
  const sorted = [...chosen].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  if (filter === "latest") return sorted;
  return [...sorted.filter((p) => p.pinned), ...sorted.filter((p) => !p.pinned)];
}

/** How many posts each filter would show, so a dead tab can be dimmed. */
export function filterCounts(posts: FeedPost[]): Record<FeedFilter, number> {
  return {
    all: posts.length,
    latest: posts.length,
    popular: posts.length,
    polls: posts.filter((p) => p.poll !== null).length,
    pinned: posts.filter((p) => p.pinned).length,
  };
}

/** The most-engaged-with posts of the last week, for the discover rail. */
export function trending(state: DemoState, limit = 3): FeedPost[] {
  const since = Date.now() - 7 * 86_400_000;
  return feed(state, null)
    .concat(state.clubs.flatMap((club) => feed(state, club.id)))
    .filter((post) => new Date(post.createdAt).getTime() >= since)
    .filter((post) => engagement(post) > 0)
    .sort((a, b) => engagement(b) - engagement(a))
    .slice(0, limit);
}

/** Clubs with the most members, so the rail shows a school rather than a list. */
export function activeClubs(state: DemoState, limit = 5): Array<{ club: Club; size: number }> {
  return state.clubs
    .map((club) => ({ club, size: rosterSize(roster(state, club)) }))
    .sort((a, b) => b.size - a.size || a.club.name.localeCompare(b.club.name))
    .slice(0, limit);
}

/** The next few events, school-wide or for one club. */
export function upcoming(state: DemoState, limit = 3, clubId?: string): Event[] {
  const now = Date.now();
  return state.events
    .filter((event) => (clubId === undefined ? true : event.clubId === clubId))
    .filter((event) => new Date(event.endDate ?? event.date).getTime() >= now)
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, limit);
}

export function pastEvents(state: DemoState, clubId: string, limit = 5): Event[] {
  const now = Date.now();
  return state.events
    .filter((event) => event.clubId === clubId)
    .filter((event) => new Date(event.endDate ?? event.date).getTime() < now)
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, limit);
}

export function clubResources(state: DemoState, clubId: string): ClubResource[] {
  return state.clubResources.filter((r) => r.clubId === clubId);
}

/* ---------------------------------------------------------------- activity */

export type ActivityKind = "joined" | "posted" | "event" | "officer" | "resource";

export type Activity = {
  id: string;
  kind: ActivityKind;
  at: string;
  who: User | null;
  what: string;
};

/**
 * A club's own history, derived rather than logged.
 *
 * Nothing writes an activity row: every line here is read back off something
 * that already had to be stored — when someone joined, when a post landed,
 * when an event was created. A club with no posts still has a history, which
 * is the whole point: an empty feed should not mean an empty page.
 */
export function clubActivity(state: DemoState, club: Club, limit = 6): Activity[] {
  const officers = new Set([club.presidentId, club.vpId].filter(Boolean));

  const joins: Activity[] = state.clubMembers
    .filter((m) => m.clubId === club.id && m.status === "accepted")
    .map((m) => ({
      id: `join-${m.userId}`,
      kind: officers.has(m.userId) ? ("officer" as const) : ("joined" as const),
      at: m.joinedAt,
      who: userById(state, m.userId),
      what: officers.has(m.userId)
        ? club.presidentId === m.userId
          ? "became president"
          : "became vice president"
        : "joined the club",
    }));

  const posts: Activity[] = state.posts
    .filter((p) => p.clubId === club.id && p.status === "published")
    .map((p) => ({
      id: `post-${p.id}`,
      kind: "posted" as const,
      at: p.createdAt,
      who: userById(state, p.authorId),
      what: p.poll ? `asked “${p.title}”` : `posted “${p.title}”`,
    }));

  const events: Activity[] = state.events
    .filter((e) => e.clubId === club.id)
    .map((e) => ({
      id: `event-${e.id}`,
      kind: "event" as const,
      at: e.createdAt,
      who: userById(state, e.createdBy),
      what: `scheduled ${e.title}`,
    }));

  const resources: Activity[] = state.clubResources
    .filter((r) => r.clubId === club.id)
    .map((r) => ({
      id: `res-${r.id}`,
      kind: "resource" as const,
      at: r.createdAt,
      who: r.createdBy ? userById(state, r.createdBy) : null,
      what: `added ${r.label}`,
    }));

  return [...joins, ...posts, ...events, ...resources]
    .filter((entry) => entry.at && new Date(entry.at).getTime() > 0)
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, limit);
}
