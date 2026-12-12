"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { Onboarding } from "@/components/Onboarding";
import { ProfileSetup } from "@/components/ProfileSetup";
import { POSTS_PAGE_SIZE, REALTIME_TABLES, db, ensureProfile, loadAll, loadMorePosts as fetchMorePosts, mapPostRow, mapPostRowSigned, mediaPath } from "@/lib/db";
import { getSupabase } from "@/lib/supabase";
import { DEFAULT_EVENT_COLOR } from "./calendar";
import { STARTER_CLUBS, createEmpty, slugify } from "./initial";
import { needsProfileSetup, postStatusFor } from "./selectors";
import { BIO_MAX, TAGS_MAX } from "./types";
import type {
  Club,
  ClubPattern,
  CouncilSeat,
  DemoState,
  ClubResource,
  Event,
  Poll,
  Post,
  ReactionType,
  Role,
  User,
} from "./types";

/**
 * Application state.
 *
 * The shared authenticated backend is the only supported mode:
 *
 *   backend  Everything lives in Postgres and is shared. Every client
 *            subscribes to changes, so one person's post appears on everyone
 *            else's screen without a refresh.
 * The active account always comes from the Supabase Auth session. The client
 * never chooses an identity or persists one in localStorage.
 */
const STORAGE_KEY = "clubconnect.demo.v2";
type Mode = "backend" | "local";

type Ctx = {
  state: DemoState;
  me: User;
  mode: Mode;
  /** Set when talking to the backend failed, so the UI can say so. */
  error: string | null;
  dismissError: () => void;
  update: (fn: (draft: DemoState) => DemoState) => void;
  restore: (snapshot: DemoState) => void;
  reportError: (message: string) => void;
  loadMorePosts: () => Promise<void>;
  /** Re-read everything from the backend. */
  refresh: () => Promise<void>;
};

const DemoContext = createContext<Ctx | null>(null);

/* ---------------------------------------------------------------- local IO */

function loadLocal(): DemoState {
  if (typeof window === "undefined") return createEmpty();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createEmpty();
    const parsed = JSON.parse(raw) as DemoState;
    if (!Array.isArray(parsed?.users)) return createEmpty();
    return migrate(parsed);
  } catch {
    return createEmpty();
  }
}

const STARTER_REV = "2";

/** Brings a localStorage save forward to the current shape. */
function migrate(state: DemoState): DemoState {
  const clubs = state.clubs ?? [];

  return {
    ...state,
    starterRev: STARTER_REV,
    users: (state.users ?? []).map((user) => {
      const seat = (state.council ?? []).find((c) => c.userId === user.id);
      return user.bio === undefined && seat?.bio ? { ...user, bio: seat.bio } : user;
    }),
    clubs: (clubs.length === 0 ? STARTER_CLUBS.map((club) => ({ ...club })) : clubs).map(
      (club) => {
        const base = { ...club, pattern: club.pattern ?? "confetti" };
        if (state.starterRev === STARTER_REV) return base;
        const starter = STARTER_CLUBS.find((entry) => entry.id === club.id);
        return starter
          ? {
              ...base,
              themeColor: starter.themeColor,
              pattern: starter.pattern,
              description: starter.description,
            }
          : base;
      },
    ),
    // Saves from before the club review flow have no status on their posts.
    // Everything already in a feed was published by definition.
    posts: (state.posts ?? []).map((post) => ({
      ...post,
      status: post.status ?? "published",
      reviewedById: post.reviewedById ?? null,
      reviewedAt: post.reviewedAt ?? null,
      pinned: post.pinned ?? false,
      tags: post.tags ?? [],
      poll: post.poll ?? null,
    })),
    pollVotes: state.pollVotes ?? [],
    clubResources: state.clubResources ?? [],
    councilRoles: state.councilRoles ?? [
      { id: "president", label: "President" },
      { id: "vice-president", label: "Vice President" },
      { id: "member", label: "Member" },
    ],
    clubMembers: (state.clubMembers ?? []).map((m) => ({
      ...m,
      joinedAt: m.joinedAt ?? new Date(0).toISOString(),
    })),
    events: (state.events ?? []).map((event) => ({
      ...event,
      endDate: event.endDate ?? new Date(new Date(event.date).getTime() + 3_600_000).toISOString(),
      allDay: event.allDay ?? false,
      color: event.color ?? DEFAULT_EVENT_COLOR,
      clubId: event.clubId ?? null,
      createdAt: event.createdAt ?? event.date,
    })),
  };
}

/* ------------------------------------------------------------- the provider */

export function DemoProvider({ children }: { children: React.ReactNode }) {
  const [mode] = useState<Mode>("backend");
  const [state, setState] = useState<DemoState | null>(null);
  const [error, setError] = useState<string | null>(null);

  // A burst of realtime events should cause one round trip, not ten.
  const pending = useRef<ReturnType<typeof setTimeout> | null>(null);

  const refresh = useCallback(async () => {
    try {
      const supabase = getSupabase();
      if (!supabase) throw new Error("Supabase is not configured.");
      const { data: sessionData } = await supabase.auth.getSession();
      if (!sessionData.session) {
        setState({ ...createEmpty(), users: [], currentUserId: "" });
        return;
      }
      const profileId = await ensureProfile();
      const next = await loadAll();
      if (!next) return;
      setError(null);
      setState((current) => ({
        ...next,
        currentUserId: current?.currentUserId || profileId,
      }));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not reach the backend.");
    }
  }, []);

  const scheduleRefresh = useCallback(() => {
    if (pending.current) clearTimeout(pending.current);
    pending.current = setTimeout(() => void refresh(), 120);
  }, [refresh]);

  const applyRealtimeChange = useCallback((table: string, payload: { eventType: string; new: Record<string, any>; old: Record<string, any> }) => {
    if (table !== "posts" && table !== "reactions" && table !== "poll_votes") {
      scheduleRefresh();
      return;
    }
    setState((current) => {
      if (!current) return current;
      if (table === "posts") {
        const id = payload.eventType === "DELETE" ? payload.old.id : payload.new.id;
        const without = current.posts.filter((post) => post.id !== id);
        if (payload.eventType === "DELETE") return { ...current, posts: without };

        // Paint the row now with an unsigned image, then swap in a signed URL
        // when it arrives. Signing is a network call and this reducer is
        // synchronous; a post must not wait on its picture to appear.
        if (payload.new.image_url) {
          void mapPostRowSigned(payload.new).then((signedPost) =>
            setState((latest) =>
              latest
                ? {
                    ...latest,
                    posts: latest.posts.map((post) =>
                      post.id === signedPost.id ? signedPost : post,
                    ),
                  }
                : latest,
            ),
          );
        }
        const row = mapPostRow(payload.new);
        // An edit (approve, pin, deny) keeps the post where it is; only a new
        // post goes to the top of the feed.
        return current.posts.some((post) => post.id === id)
          ? { ...current, posts: current.posts.map((post) => (post.id === id ? row : post)) }
          : { ...current, posts: [row, ...without] };
      }
      if (table === "reactions") {
        const row = payload.eventType === "DELETE" ? payload.old : payload.new;
        const without = current.reactions.filter(
          (reaction) => !(reaction.postId === row.post_id && reaction.userId === row.user_id),
        );
        return payload.eventType === "DELETE"
          ? { ...current, reactions: without }
          : { ...current, reactions: [...without, { postId: row.post_id, userId: row.user_id, type: row.type }] };
      }
      const row = payload.eventType === "DELETE" ? payload.old : payload.new;
      const without = current.pollVotes.filter(
        (vote) => !(vote.postId === row.post_id && vote.userId === row.user_id),
      );
      return payload.eventType === "DELETE"
        ? { ...current, pollVotes: without }
        : { ...current, pollVotes: [...without, { postId: row.post_id, userId: row.user_id, optionId: row.option_id }] };
    });
  }, [scheduleRefresh]);

  useEffect(() => {
    let cancelled = false;

    void (async () => {
      try {
        const supabase = getSupabase();
        if (!supabase) throw new Error("Supabase is not configured.");
        const { data } = await supabase.auth.getSession();
        if (!data.session) {
          setState({ ...createEmpty(), users: [], currentUserId: "" });
          return;
        }
        const profileId = await ensureProfile();
        const next = await loadAll();
        if (cancelled || !next) return;

        setState({
          ...next,
          currentUserId: profileId,
        });
      } catch (cause) {
        if (cancelled) return;
        setError(cause instanceof Error ? cause.message : "Could not reach the backend.");
        // Render the app rather than a dead loading screen. It will be empty
        // until the connection works.
        setState({ ...createEmpty(), users: [], currentUserId: "" });
      }
    })();

    const supabase = getSupabase();
    const { data: authListener } = supabase?.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") {
        setState({ ...createEmpty(), users: [], currentUserId: "" });
      } else if (event === "SIGNED_IN") {
        window.setTimeout(() => {
          void ensureProfile().then(refresh);
        }, 0);
      }
    }) ?? { data: { subscription: null } };

    return () => {
      cancelled = true;
      authListener.subscription?.unsubscribe();
    };
  }, [mode, refresh]);

  // Live updates: what anyone changes lands on every other open client.
  useEffect(() => {
    if (mode !== "backend") return;
    const supabase = getSupabase();
    if (!supabase) return;

    const channel = supabase.channel("clubconnect");
    for (const table of REALTIME_TABLES) {
      channel.on(
        "postgres_changes",
        { event: "*", schema: "public", table },
        (payload) => applyRealtimeChange(table, payload as { eventType: string; new: Record<string, any>; old: Record<string, any> }),
      );
    }
    channel.subscribe();

    return () => {
      if (pending.current) clearTimeout(pending.current);
      void supabase.removeChannel(channel);
    };
  }, [mode, applyRealtimeChange]);

  // localStorage persistence, local mode only.
  useEffect(() => {
    if (mode !== "local" || !state) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Private mode or a full quota.
    }
  }, [mode, state]);

  const update = useCallback((fn: (draft: DemoState) => DemoState) => {
    setState((current) => {
      if (!current) return current;
      const next = fn(current);
      return next;
    });
  }, []);

  const restore = useCallback((snapshot: DemoState) => setState(snapshot), []);
  const reportError = useCallback((message: string) => setError(message), []);

  const loadMorePosts = useCallback(async () => {
    try {
      const nextPosts = await fetchMorePosts(state?.posts.length ?? 0);
      setState((current) => current ? {
        ...current,
        posts: [...current.posts, ...nextPosts.filter((post) => !current.posts.some((item) => item.id === post.id))],
        hasMorePosts: nextPosts.length === POSTS_PAGE_SIZE,
      } : current);
    } catch (cause) {
      reportError(cause instanceof Error ? cause.message : "Could not load more posts.");
    }
  }, [state?.posts.length, reportError]);

  const dismissError = useCallback(() => setError(null), []);

  const value = useMemo<Ctx | null>(() => {
    if (!state || state.users.length === 0) return null;
    const me = state.users.find((u) => u.id === state.currentUserId) ?? state.users[0];
    return { state, me, mode, error, dismissError, update, restore, reportError, loadMorePosts, refresh };
  }, [state, mode, error, dismissError, update, restore, reportError, loadMorePosts, refresh]);

  if (!state) {
    return (
      <div className="flex min-h-dvh items-center justify-center">
        <p className="text-sm text-subtle">Loading ClubConnect…</p>
      </div>
    );
  }

  if (!value) {
    return <Onboarding update={update} mode={mode} error={error} />;
  }

  // First run: a student who has never completed customisation gets the form
  // instead of the app. It is inside the provider (it reads and writes the
  // same user row) but replaces `children`, so there is no nav rail to click
  // past it. Completing it sets `profileCompleted` and this stops matching.
  if (needsProfileSetup(value.me)) {
    return (
      <DemoContext.Provider value={value}>
        <ProfileSetup />
      </DemoContext.Provider>
    );
  }

  return <DemoContext.Provider value={value}>{children}</DemoContext.Provider>;
}

export function useDemo(): Ctx {
  const ctx = useContext(DemoContext);
  if (!ctx) throw new Error("useDemo must be used inside <DemoProvider>");
  return ctx;
}

/* ----------------------------------------------------------------- actions */

export const newId = () => `x-${Math.random().toString(36).slice(2, 10)}`;

export function useActions() {
  const { update, restore, reportError, mode, state, refresh } = useDemo();

  /**
   * Every action runs twice: locally so the UI responds immediately, then
   * against the backend. Realtime reconciles every other client. In local mode
   * the second half is skipped.
   */
  const mutate = useCallback(
    (local: (draft: DemoState) => DemoState, remote?: () => Promise<void>) => {
      const snapshot = state;
      update(local);
      if (mode !== "backend" || !remote) return;
      remote().catch((cause: unknown) => {
        restore(snapshot);
        reportError(cause instanceof Error ? cause.message : "Could not save that change.");
        // The snapshot can be older than other changes that did save (two quick
        // actions, or a realtime update in between), so re-read the truth.
        void refresh();
      });
    },
    [update, restore, reportError, mode, state, refresh],
  );

  return useMemo(
    () => ({

      deleteAccount: (userId: string) =>
        mutate(
          (d) => {
            const remaining = d.users.filter((u) => u.id !== userId);
            if (remaining.length === 0) return d;
            const theirPosts = new Set(
              d.posts.filter((p) => p.authorId === userId).map((p) => p.id),
            );
            const theirEvents = new Set(
              d.events.filter((e) => e.createdBy === userId).map((e) => e.id),
            );
            return {
              ...d,
              users: remaining,
              currentUserId: d.currentUserId === userId ? remaining[0].id : d.currentUserId,
              posts: d.posts.filter((p) => p.authorId !== userId),
              reactions: d.reactions.filter(
                (r) => r.userId !== userId && !theirPosts.has(r.postId),
              ),
              events: d.events.filter((e) => e.createdBy !== userId),
              eventSignups: d.eventSignups.filter(
                (s) => s.userId !== userId && !theirEvents.has(s.eventId),
              ),
              clubMembers: d.clubMembers.filter((m) => m.userId !== userId),
              council: d.council.filter((c) => c.userId !== userId),
              clubs: d.clubs.map((c) => ({
                ...c,
                presidentId: c.presidentId === userId ? null : c.presidentId,
                vpId: c.vpId === userId ? null : c.vpId,
              })),
            };
          },
          () => db.deleteUser(userId),
        ),

      /**
       * The council role and a council seat travel together: being made
       * council gives an ordinary seat (unless they already hold one), and
       * going back to student gives the seat up. Otherwise someone could post on the
       * Board while the Council page says there is no council.
       */
      setRole: (userId: string, role: Role) => {
        const hasSeat = state.council.some((c) => c.userId === userId);
        mutate(
          (d) => ({
            ...d,
            users: d.users.map((u) => (u.id === userId ? { ...u, role } : u)),
            council:
              role === "council"
                ? hasSeat
                  ? d.council
                  : [...d.council, { userId, role: "member" as const }]
                : role === "student"
                  ? d.council.filter((c) => c.userId !== userId)
                  : d.council,
          }),
          async () => {
            await db.updateUser(userId, { role });
            if (role === "council" && !hasSeat) await db.setCouncilSeat(userId, "member");
            // Admins can sit on the council too, so only a student loses the seat.
            if (role === "student" && hasSeat) await db.removeCouncilSeat(userId);
          },
        );
      },

      updateProfile: (
        patch: Partial<
          Pick<
            User,
            | "displayName"
            | "pfpUrl"
            | "bio"
            | "instagram"
            | "facebook"
            | "publicEmail"
            | "contribution"
            | "pronouns"
            | "cardColor"
            | "interests"
            | "grade"
            | "section"
            | "phone"
            | "profileCompleted"
          >
        >,
      ) => {
        const id = state.currentUserId;
        mutate(
          (d) => ({
            ...d,
            users: d.users.map((u) => (u.id === d.currentUserId ? { ...u, ...patch } : u)),
          }),
          () =>
            db.updateUser(id, {
              ...(patch.displayName !== undefined && { display_name: patch.displayName }),
              // State holds a signed, expiring URL for display; the row keeps
              // the object path so the picture never rots.
              ...(patch.pfpUrl !== undefined && {
                pfp_url: patch.pfpUrl === null ? null : (mediaPath(patch.pfpUrl) ?? patch.pfpUrl),
              }),
              ...(patch.bio !== undefined && { bio: patch.bio || null }),
              ...(patch.instagram !== undefined && { instagram: patch.instagram || null }),
              ...(patch.facebook !== undefined && { facebook: patch.facebook || null }),
              ...(patch.publicEmail !== undefined && { public_email: patch.publicEmail || null }),
              ...(patch.contribution !== undefined && {
                contribution: patch.contribution || null,
              }),
              ...(patch.pronouns !== undefined && { pronouns: patch.pronouns || null }),
              ...(patch.cardColor !== undefined && { card_color: patch.cardColor || null }),
              ...(patch.interests !== undefined && { interests: patch.interests }),
              ...(patch.grade !== undefined && { grade: patch.grade ?? null }),
              ...(patch.section !== undefined && { section: patch.section || null }),
              ...(patch.phone !== undefined && { phone: patch.phone || null }),
              ...(patch.profileCompleted !== undefined && {
                profile_completed: patch.profileCompleted,
              }),
            }),
        );
      },

      createPost: (input: {
        clubId: string | null;
        title: string;
        content: string;
        imageUrl: string | null;
        tags?: string[];
        poll?: Poll | null;
      }) => {
        const me = state.users.find((u) => u.id === state.currentUserId);
        const post: Post = {
          id: newId(),
          authorId: state.currentUserId,
          createdAt: new Date().toISOString(),
          // An officer publishes; anyone else in the club submits for review.
          // Decided here, once, so no composer can opt out of it.
          status: me ? postStatusFor(state, input.clubId, me) : "pending",
          reviewedById: null,
          reviewedAt: null,
          pinned: false,
          ...input,
          tags: (input.tags ?? []).slice(0, TAGS_MAX),
          poll: input.poll ?? null,
        };
        mutate(
          (d) => ({ ...d, posts: [post, ...d.posts] }),
          () =>
            db.insertPost({
              id: post.id,
              author_id: post.authorId,
              club_id: post.clubId,
              title: post.title,
              content: post.content,
              image_url: post.imageUrl,
              created_at: post.createdAt,
              status: post.status,
              tags: post.tags,
              poll: post.poll,
            }),
        );
      },

      /**
       * A club officer ruling on a member's submission. Approving publishes it
       * into the club feed; denying keeps the row so its author can see the
       * outcome on the Review tab rather than watching it vanish.
       */
      reviewPost: (postId: string, approve: boolean) => {
        const status = approve ? "published" : "denied";
        const reviewedById = state.currentUserId;
        const reviewedAt = new Date().toISOString();
        mutate(
          (d) => ({
            ...d,
            posts: d.posts.map((p) =>
              p.id === postId ? { ...p, status, reviewedById, reviewedAt } : p,
            ),
          }),
          () => db.setPostStatus(postId, status, reviewedById, reviewedAt),
        );
      },

      deletePost: (postId: string) =>
        mutate(
          (d) => ({
            ...d,
            posts: d.posts.filter((p) => p.id !== postId),
            reactions: d.reactions.filter((r) => r.postId !== postId),
            pollVotes: d.pollVotes.filter((v) => v.postId !== postId),
          }),
          () => db.deletePost(postId),
        ),

      /**
       * Pinning holds a post at the top of its own feed. Whoever may post in a
       * place may pin there — a separate permission for it would be one more
       * rule to explain for no gain.
       */
      togglePin: (postId: string) => {
        const next = !state.posts.find((p) => p.id === postId)?.pinned;
        mutate(
          (d) => ({
            ...d,
            posts: d.posts.map((p) => (p.id === postId ? { ...p, pinned: next } : p)),
          }),
          () => db.setPostFlags(postId, { pinned: next }),
        );
      },

      /**
       * One vote each. Voting for the option you already picked takes the vote
       * back, which is the same gesture the reaction bar uses.
       */
      votePoll: (postId: string, optionId: string) => {
        const userId = state.currentUserId;
        const mine = state.pollVotes.find((v) => v.postId === postId && v.userId === userId);
        const clearing = mine?.optionId === optionId;

        mutate(
          (d) => ({
            ...d,
            pollVotes: clearing
              ? d.pollVotes.filter((v) => !(v.postId === postId && v.userId === userId))
              : [
                  ...d.pollVotes.filter((v) => !(v.postId === postId && v.userId === userId)),
                  { postId, userId, optionId },
                ],
          }),
          () =>
            clearing
              ? db.clearPollVote(postId, userId)
              : db.setPollVote(postId, userId, optionId),
        );
      },

      addResource: (clubId: string, input: Omit<ClubResource, "id" | "clubId" | "createdBy" | "createdAt">) => {
        const resource: ClubResource = {
          ...input,
          id: newId(),
          clubId,
          createdBy: state.currentUserId,
          createdAt: new Date().toISOString(),
        };
        mutate(
          (d) => ({ ...d, clubResources: [...d.clubResources, resource] }),
          () =>
            db.insertResource({
              id: resource.id,
              club_id: clubId,
              label: resource.label,
              url: resource.url,
              kind: resource.kind,
              created_by: resource.createdBy,
              created_at: resource.createdAt,
            }),
        );
      },

      deleteResource: (id: string) =>
        mutate(
          (d) => ({ ...d, clubResources: d.clubResources.filter((r) => r.id !== id) }),
          () => db.deleteResource(id),
        ),

      react: (postId: string, type: ReactionType) => {
        const userId = state.currentUserId;
        const mine = state.reactions.find((r) => r.postId === postId && r.userId === userId);
        const clearing = mine?.type === type;

        mutate(
          (d) => {
            const existing = d.reactions.find(
              (r) => r.postId === postId && r.userId === d.currentUserId,
            );
            if (!existing) {
              return { ...d, reactions: [...d.reactions, { postId, userId, type }] };
            }
            if (existing.type === type) {
              return {
                ...d,
                reactions: d.reactions.filter(
                  (r) => !(r.postId === postId && r.userId === d.currentUserId),
                ),
              };
            }
            return {
              ...d,
              reactions: d.reactions.map((r) =>
                r.postId === postId && r.userId === d.currentUserId ? { ...r, type } : r,
              ),
            };
          },
          () =>
            clearing ? db.clearReaction(postId, userId) : db.setReaction(postId, userId, type),
        );
      },

      createEvent: (input: Omit<Event, "id" | "createdBy" | "createdAt">) => {
        const event: Event = {
          ...input,
          id: newId(),
          createdBy: state.currentUserId,
          createdAt: new Date().toISOString(),
        };
        mutate(
          (d) => ({ ...d, events: [...d.events, event] }),
          () =>
            db.insertEvent({
              id: event.id,
              title: event.title,
              description: event.description,
              starts_at: event.date,
              ends_at: event.endDate,
              all_day: event.allDay,
              color: event.color,
              location: event.location,
              image_url: event.imageUrl,
              created_by: event.createdBy,
              club_id: event.clubId,
              created_at: event.createdAt,
            }),
        );
      },

      deleteEvent: (eventId: string) =>
        mutate(
          (d) => ({
            ...d,
            events: d.events.filter((e) => e.id !== eventId),
            eventSignups: d.eventSignups.filter((s) => s.eventId !== eventId),
          }),
          () => db.deleteEvent(eventId),
        ),

      toggleSignup: (eventId: string) => {
        const userId = state.currentUserId;
        const signed = state.eventSignups.some(
          (s) => s.eventId === eventId && s.userId === userId,
        );
        mutate(
          (d) => ({
            ...d,
            eventSignups: signed
              ? d.eventSignups.filter((s) => !(s.eventId === eventId && s.userId === userId))
              : [...d.eventSignups, { eventId, userId }],
          }),
          () => (signed ? db.removeSignup(eventId, userId) : db.addSignup(eventId, userId)),
        );
      },

      createClub: (input: {
        name: string;
        description: string;
        themeColor: string;
        pattern: ClubPattern;
        presidentId: string | null;
        vpId: string | null;
      }) => {
        const id = newId();
        const base = slugify(input.name);
        const taken = new Set(state.clubs.map((c) => c.slug));
        let slug = base;
        for (let n = 2; taken.has(slug); n += 1) slug = `${base}-${n}`;

        const officers = [input.presidentId, input.vpId].filter((v): v is string => Boolean(v));

        mutate(
          (d) => ({
            ...d,
            clubs: [...d.clubs, { id, slug, logoUrl: null, bannerUrl: null, ...input }],
            clubMembers: [
              ...d.clubMembers,
              ...officers.map((userId) => ({
                clubId: id,
                userId,
                status: "accepted" as const,
                role: "officer" as const,
                invitedById: null,
                joinedAt: new Date().toISOString(),
              })),
            ],
          }),
          async () => {
            await db.upsertClub({
              id,
              slug,
              name: input.name,
              description: input.description,
              theme_color: input.themeColor,
              pattern: input.pattern,
              president_id: input.presidentId,
              vp_id: input.vpId,
            });
            await db.upsertMembers(
              officers.map((userId) => ({
                club_id: id,
                user_id: userId,
                status: "accepted",
                role: "officer",
              })),
            );
          },
        );
      },

      updateClub: (
        clubId: string,
        patch: Partial<Pick<Club, "description" | "themeColor" | "logoUrl" | "bannerUrl">>,
      ) =>
        mutate(
          (d) => ({
            ...d,
            clubs: d.clubs.map((c) => (c.id === clubId ? { ...c, ...patch } : c)),
          }),
          async () => {
            await db.updateClub(clubId, {
              ...(patch.description !== undefined && { description: patch.description }),
              ...(patch.themeColor !== undefined && { theme_color: patch.themeColor }),
              // Keep the object path, never an expiring signed URL.
              ...(patch.logoUrl !== undefined && {
                logo_url: patch.logoUrl === null ? null : (mediaPath(patch.logoUrl) ?? patch.logoUrl),
              }),
              ...(patch.bannerUrl !== undefined && {
                banner_url: patch.bannerUrl === null ? null : (mediaPath(patch.bannerUrl) ?? patch.bannerUrl),
              }),
            });
            // A fresh upload is a bare path until it is signed; reload to sign it.
            if (patch.logoUrl || patch.bannerUrl) void refresh();
          },
        ),

      setClubOfficers: (clubId: string, presidentId: string | null, vpId: string | null) => {
        const officers = [presidentId, vpId].filter((v): v is string => Boolean(v));
        mutate(
          (d) => {
            const others = d.clubMembers.filter((m) => m.clubId !== clubId);
            const existing = d.clubMembers.filter((m) => m.clubId === clubId);
            return {
              ...d,
              clubs: d.clubs.map((c) => (c.id === clubId ? { ...c, presidentId, vpId } : c)),
              clubMembers: [
                ...others,
                ...existing
                  .filter((m) => !officers.includes(m.userId))
                  .map((m) => (m.role === "officer" ? { ...m, role: "member" as const } : m)),
                ...officers.map((userId) => {
                  const already = existing.find((m) => m.userId === userId);
                  return {
                    clubId,
                    userId,
                    status: "accepted" as const,
                    role: "officer" as const,
                    invitedById: already?.invitedById ?? null,
                    joinedAt: already?.joinedAt ?? new Date().toISOString(),
                  };
                }),
              ],
            };
          },
          async () => {
            await db.updateClub(clubId, { president_id: presidentId, vp_id: vpId });
            // Outgoing officers stay in the club as ordinary members.
            const outgoing = state.clubMembers.filter(
              (m) => m.clubId === clubId && m.role === "officer" && !officers.includes(m.userId),
            );
            await db.upsertMembers([
              ...outgoing.map((m) => ({
                club_id: clubId,
                user_id: m.userId,
                status: m.status,
                role: "member",
              })),
              ...officers.map((userId) => ({
                club_id: clubId,
                user_id: userId,
                status: "accepted",
                role: "officer",
              })),
            ]);
          },
        );
      },

      deleteClub: (clubId: string) =>
        mutate(
          (d) => ({
            ...d,
            clubs: d.clubs.filter((c) => c.id !== clubId),
            clubMembers: d.clubMembers.filter((m) => m.clubId !== clubId),
            posts: d.posts.filter((p) => p.clubId !== clubId),
            clubResources: d.clubResources.filter((r) => r.clubId !== clubId),
            events: d.events.filter((e) => e.clubId !== clubId),
          }),
          () => db.deleteClub(clubId),
        ),

      inviteToClub: (clubId: string, userId: string) => {
        const invitedById = state.currentUserId;
        mutate(
          (d) => {
            if (d.clubMembers.some((m) => m.clubId === clubId && m.userId === userId)) return d;
            return {
              ...d,
              clubMembers: [
                ...d.clubMembers,
                {
                  clubId,
                  userId,
                  status: "invited" as const,
                  role: "member" as const,
                  invitedById,
                  joinedAt: new Date().toISOString(),
                },
              ],
            };
          },
          () =>
            db.upsertMembers([
              {
                club_id: clubId,
                user_id: userId,
                status: "invited",
                role: "member",
                invited_by_id: invitedById,
              },
            ]),
        );
      },

      respondToInvite: (clubId: string, accept: boolean) => {
        const userId = state.currentUserId;
        mutate(
          (d) => ({
            ...d,
            clubMembers: accept
              ? d.clubMembers.map((m) =>
                  m.clubId === clubId && m.userId === userId
                    ? // The join date is when they said yes, not when they were
                      // asked — that is what the club's activity list means.
                      { ...m, status: "accepted" as const, joinedAt: new Date().toISOString() }
                    : m,
                )
              : d.clubMembers.filter((m) => !(m.clubId === clubId && m.userId === userId)),
          }),
          () =>
            accept
              ? db.acceptMembership(clubId, userId)
              : db.deleteMember(clubId, userId),
        );
      },

      requestToJoin: (clubId: string) => {
        const userId = state.currentUserId;
        mutate(
          (d) => {
            if (d.clubMembers.some((m) => m.clubId === clubId && m.userId === userId)) return d;
            return {
              ...d,
              clubMembers: [
                ...d.clubMembers,
                {
                  clubId,
                  userId,
                  status: "requested" as const,
                  role: "member" as const,
                  invitedById: null,
                  joinedAt: new Date().toISOString(),
                },
              ],
            };
          },
          () => db.requestMembership(clubId, userId),
        );
      },

      /** The club's president or VP saying yes or no to a request to join. */
      answerJoinRequest: (clubId: string, userId: string, accept: boolean) => {
        mutate(
          (d) => ({
            ...d,
            clubMembers: accept
              ? d.clubMembers.map((m) =>
                  m.clubId === clubId && m.userId === userId && m.status === "requested"
                    ? { ...m, status: "accepted" as const, joinedAt: new Date().toISOString() }
                    : m,
                )
              : d.clubMembers.filter((m) => !(m.clubId === clubId && m.userId === userId)),
          }),
          () => (accept ? db.acceptMembership(clubId, userId) : db.deleteMember(clubId, userId)),
        );
      },

      leaveClub: (clubId: string) => {
        const userId = state.currentUserId;
        mutate(
          (d) => ({
            ...d,
            clubMembers: d.clubMembers.filter(
              (m) => !(m.clubId === clubId && m.userId === userId),
            ),
          }),
          () => db.deleteMember(clubId, userId),
        );
      },

      createCouncilRole: (label: string) => {
        const cleanLabel = label.trim().replace(/\s+/g, " ").slice(0, 40);
        if (!cleanLabel) return;
        const base = `custom-${slugify(cleanLabel)}`;
        const existing = new Set(state.councilRoles.map((entry) => entry.id));
        let id = base;
        for (let n = 2; existing.has(id); n += 1) id = `${base}-${n}`;
        const role = { id, label: cleanLabel };
        mutate(
          (d) => ({ ...d, councilRoles: [...d.councilRoles, role] }),
          () => db.createCouncilRole({ ...role, createdBy: state.currentUserId }),
        );
      },

      addCouncilMember: (userId: string, role: CouncilSeat, bio: string) => {
        const person = state.users.find((u) => u.id === userId);
        mutate(
          (d) => ({
            ...d,
            users: d.users.map((u) =>
              u.id === userId
                ? {
                    ...u,
                    role: u.role === "student" ? ("council" as const) : u.role,
                    bio: u.bio?.trim() ? u.bio : bio.slice(0, BIO_MAX),
                  }
                : u,
            ),
            council: [
              ...d.council
                .filter((c) => c.userId !== userId)
                .map((c) =>
                  (role === "president" || role === "vice-president") && c.role === role
                    ? { ...c, role: "member" as const }
                    : c,
                ),
              { userId, role },
            ],
          }),
          async () => {
            const patch: Record<string, unknown> = {};
            if (person?.role === "student") patch.role = "council";
            if (!person?.bio?.trim() && bio.trim()) patch.bio = bio.slice(0, BIO_MAX);
            if (Object.keys(patch).length > 0) await db.updateUser(userId, patch);
            await db.setCouncilSeat(userId, role);
          },
        );
      },

      removeCouncilMember: (userId: string) =>
        mutate(
          (d) => ({
            ...d,
            council: d.council.filter((c) => c.userId !== userId),
            users: d.users.map((u) =>
              u.id === userId && u.role === "council" ? { ...u, role: "student" } : u,
            ),
          }),
          async () => {
            await db.removeCouncilSeat(userId);
            const person = state.users.find((user) => user.id === userId);
            if (person?.role === "council") {
              await db.updateUser(userId, { role: "student" });
            }
          },
        ),
    }),
    [mutate, update, restore, reportError, state],
  );
}
