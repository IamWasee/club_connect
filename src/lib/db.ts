"use client";

import { getSupabase } from "@/lib/supabase";
import { STARTER_CLUBS, createEmpty } from "@/demo/initial";
import type { DemoState, Post } from "@/demo/types";
import {
  assertId,
  assertValid,
  eventWriteSchema,
  postWriteSchema,
  postRowSchema,
  reactionSchema,
  userPatchSchema,
  userWriteSchema,
} from "@/lib/validation";

/**
 * Reading and writing the shared backend.
 *
 * The app keeps working against one in-memory `DemoState`, so this module's job
 * is to load every table into that shape and to push individual changes back.
 * Rows are snake_case in Postgres and camelCase in the app; the mapping happens
 * here and nowhere else.
 *
 * The dataset is one school, so `loadAll` fetches everything. That is a few
 * hundred rows at most, and it means a change anywhere can be reconciled by
 * refetching rather than by patching state by hand.
 */

const TABLES = [
  "users",
  "clubs",
  "club_members",
  "posts",
  "reactions",
  "poll_votes",
  "events",
  "event_signups",
  "council",
  "council_roles",
  "club_resources",
] as const;

export type TableName = (typeof TABLES)[number];
export const REALTIME_TABLES = TABLES;
export const POSTS_PAGE_SIZE = 20;

/**
 * Ceiling on the per-post tables.
 *
 * Posts are paged, but reactions and poll votes grow one row per person per
 * post, so they outrun the feed by a factor of the school roll. Supabase caps
 * a response at 1000 rows anyway; asking for an explicit window makes the limit
 * visible here instead of silently truncating. The feed only needs the
 * reactions belonging to posts it actually has, which is what the `in` filter
 * below narrows it to.
 */
const PER_POST_ROW_LIMIT = 2000;
const ROSTER_ROW_LIMIT = 5000;

/* ------------------------------------------------------------------ media */

const MEDIA_BUCKET = "clubconnect-media";
/** Long enough to browse a session, short enough that a leaked link dies. */
const SIGNED_URL_TTL_SECONDS = 60 * 60;

/**
 * The storage object path behind a stored value, or null if it is not ours.
 *
 * Three kinds of value reach here. An object path (what `uploadImage` writes
 * now), a full public URL (what it wrote before the bucket was closed in
 * migration 0017 — those rows are rewritten to a path here rather than
 * backfilled), and a `data:` URI, which is a generated initials avatar and has
 * no object behind it at all.
 */
export function mediaPath(value: string | null | undefined): string | null {
  if (!value) return null;
  if (value.startsWith("avatars/") || value.startsWith("posts/") || value.startsWith("clubs/")) {
    return value;
  }
  const marker = `/${MEDIA_BUCKET}/`;
  const at = value.indexOf(marker);
  if (at === -1) return null;
  // A signed URL carries ?token=…; the object path is everything before it.
  return value.slice(at + marker.length).split("?")[0] || null;
}

/**
 * One round trip for every image about to go on screen.
 *
 * The bucket is private, so an `<img src>` needs a signed URL. Signing the
 * whole page's worth at once keeps this to a single request per load rather
 * than one per avatar.
 */
export async function signMediaUrls(
  values: Array<string | null | undefined>,
): Promise<Map<string, string>> {
  const signed = new Map<string, string>();
  const paths = [...new Set(values.map(mediaPath).filter((p): p is string => p !== null))];
  if (paths.length === 0) return signed;

  const supabase = getSupabase();
  if (!supabase) return signed;

  const { data } = await supabase.storage
    .from(MEDIA_BUCKET)
    .createSignedUrls(paths, SIGNED_URL_TTL_SECONDS);

  for (const entry of data ?? []) {
    if (entry.path && entry.signedUrl) signed.set(entry.path, entry.signedUrl);
  }
  return signed;
}

/** A `data:` avatar passes through; a stored object resolves, or drops to null. */
export function withSignedMedia(
  value: string | null,
  signed: Map<string, string>,
): string | null {
  const path = mediaPath(value);
  if (path === null) return value;
  return signed.get(path) ?? null;
}

export function mapPostRow(r: Record<string, any>, signed?: Map<string, string>): Post {
  const row = assertValid(postRowSchema, {
    ...r,
    status: r.status ?? "published",
    reviewed_by_id: r.reviewed_by_id ?? null,
    reviewed_at: r.reviewed_at ?? null,
    pinned: r.pinned ?? false,
    tags: r.tags ?? [],
    poll: r.poll ?? null,
  }, "post row");
  return {
    id: row.id,
    authorId: row.author_id,
    clubId: row.club_id,
    title: row.title,
    content: row.content,
    imageUrl: signed ? withSignedMedia(row.image_url, signed) : row.image_url,
    createdAt: row.created_at,
    status: row.status,
    reviewedById: row.reviewed_by_id,
    reviewedAt: row.reviewed_at,
    pinned: row.pinned,
    tags: row.tags,
    poll: row.poll as Post["poll"],
  };
}

/** Postgres 42P01, and PostgREST's own "table not in the schema cache". */
function isMissingTable(error: { code?: string; message?: string }): boolean {
  return (
    error.code === "42P01" ||
    error.code === "PGRST205" ||
    /does not exist|schema cache/i.test(error.message ?? "")
  );
}

/** What any signed-in person may read about anyone (0026 grants exactly these). */
const PUBLIC_USER_COLUMNS =
  "id, auth_id, display_name, pfp_url, role, bio, instagram, facebook, public_email, contribution, pronouns, card_color, interests, grade, section, profile_completed, created_at";

/** Everything the app needs, in the shape the components already read. */
export async function loadAll(): Promise<DemoState | null> {
  const db = getSupabase();
  if (!db) return null;

  const [users, clubs, members, posts, reactions, votes, events, signups, council, roles, resources] =
    await Promise.all([
      db.from("users").select(PUBLIC_USER_COLUMNS).order("display_name"),
      db.from("clubs").select("*").order("name"),
      db.from("club_members").select("*").limit(ROSTER_ROW_LIMIT),
      db.from("posts").select("*").order("created_at", { ascending: false }).range(0, POSTS_PAGE_SIZE - 1),
      db.from("reactions").select("*").limit(PER_POST_ROW_LIMIT),
      db.from("poll_votes").select("*").limit(PER_POST_ROW_LIMIT),
      db.from("events").select("*").order("starts_at"),
      db.from("event_signups").select("*").limit(PER_POST_ROW_LIMIT),
      db.from("council").select("*"),
      db.from("council_roles").select("*").order("label"),
      db.from("club_resources").select("*").order("created_at"),
    ]);

  // The two newest tables arrive with migration 0004. Until it is run they do
  // not exist, and a missing table must not take the whole app down with it —
  // everything else still loads, polls and resources are simply empty.
  const optional = [votes, roles, resources];
  for (const result of optional) {
    if (result.error && !isMissingTable(result.error)) throw new Error(result.error.message);
  }

  const failed = [users, clubs, members, posts, reactions, events, signups, council].find(
    (result) => result.error,
  );
  if (failed?.error) throw new Error(failed.error.message);

  const empty = createEmpty();

  // Email and phone are private (0026): everyone else's arrive blank, and your
  // own come from my_contact().
  const [{ data: sessionData }, contact] = await Promise.all([
    db.auth.getSession(),
    db.rpc("my_contact"),
  ]);
  const myAuthId = sessionData.session?.user.id;
  const mine = (contact.data as Array<{ email: string; phone: string | null }> | null)?.[0];

  // One signing round trip for every avatar and post image in the payload.
  const signed = await signMediaUrls([
    ...(users.data ?? []).map((r) => r.pfp_url),
    ...(posts.data ?? []).map((r) => r.image_url),
    ...(clubs.data ?? []).flatMap((r) => [r.logo_url, r.banner_url]),
  ]);

  return {
    ...empty,
    users: (users.data ?? []).map((r) => ({
      id: r.id,
      displayName: r.display_name,
      email: (r.auth_id === myAuthId ? mine?.email : undefined) ?? "",
      pfpUrl: withSignedMedia(r.pfp_url, signed),
      role: r.role,
      bio: r.bio ?? undefined,
      instagram: r.instagram ?? undefined,
      facebook: r.facebook ?? undefined,
      publicEmail: r.public_email ?? undefined,
      contribution: r.contribution ?? undefined,
      pronouns: r.pronouns ?? undefined,
      cardColor: r.card_color ?? undefined,
      interests: r.interests ?? [],
      grade: r.grade ?? undefined,
      section: r.section ?? undefined,
      phone: (r.auth_id === myAuthId ? mine?.phone : undefined) ?? undefined,
      profileCompleted: r.profile_completed ?? false,
    })),
    clubs: (clubs.data ?? []).map((r) => ({
      id: r.id,
      slug: r.slug,
      name: r.name,
      description: r.description ?? "",
      logoUrl: withSignedMedia(r.logo_url ?? null, signed),
      bannerUrl: withSignedMedia(r.banner_url ?? null, signed),
      themeColor: r.theme_color,
      pattern: r.pattern,
      presidentId: r.president_id,
      vpId: r.vp_id,
    })),
    clubMembers: (members.data ?? []).map((r) => ({
      clubId: r.club_id,
      userId: r.user_id,
      status: r.status,
      role: r.role,
      invitedById: r.invited_by_id,
      joinedAt: r.joined_at ?? new Date(0).toISOString(),
    })),
    posts: (posts.data ?? []).map((row) => mapPostRow(row, signed)),
    hasMorePosts: (posts.data ?? []).length === POSTS_PAGE_SIZE,
    reactions: (reactions.data ?? []).map((r) => ({
      postId: r.post_id,
      userId: r.user_id,
      type: r.type,
    })),
    pollVotes: (votes.data ?? []).map((r) => ({
      postId: r.post_id,
      userId: r.user_id,
      optionId: r.option_id,
    })),
    clubResources: (resources.data ?? []).map((r) => ({
      id: r.id,
      clubId: r.club_id,
      label: r.label,
      url: r.url,
      kind: r.kind,
      createdBy: r.created_by,
      createdAt: r.created_at,
    })),
    events: (events.data ?? []).map((r) => ({
      id: r.id,
      title: r.title,
      description: r.description ?? "",
      date: r.starts_at,
      endDate: r.ends_at,
      allDay: r.all_day,
      color: r.color,
      location: r.location ?? "",
      imageUrl: r.image_url,
      createdBy: r.created_by,
      clubId: r.club_id ?? null,
      createdAt: r.created_at ?? r.starts_at,
    })),
    eventSignups: (signups.data ?? []).map((r) => ({
      eventId: r.event_id,
      userId: r.user_id,
    })),
    council: (council.data ?? []).map((r) => ({ userId: r.user_id, role: r.role })),
    councilRoles: (roles.data ?? []).map((r) => ({ id: r.id, label: r.label })),
    // Who this browser is acting as stays local; see the store.
    currentUserId: "",
  };
}

export async function loadMorePosts(from: number): Promise<Post[]> {
  const result = await client()
    .from("posts")
    .select("*")
    .order("created_at", { ascending: false })
    .range(from, from + POSTS_PAGE_SIZE - 1);
  if (result.error) throw new Error(result.error.message);

  const signed = await signMediaUrls((result.data ?? []).map((r) => r.image_url));
  return (result.data ?? []).map((row) => mapPostRow(row, signed));
}

/** A single row arriving over realtime, with its image signed. */
export async function mapPostRowSigned(r: Record<string, any>): Promise<Post> {
  const signed = await signMediaUrls([r.image_url]);
  return mapPostRow(r, signed);
}

/**
 * The six clubs ship with the schema, but a project restored from a backup or
 * migrated by hand can end up without them. Cheap to make sure.
 */
export async function ensureStarterClubs(): Promise<void> {
  const db = getSupabase();
  if (!db) return;

  const { error } = await db.from("clubs").upsert(
    STARTER_CLUBS.map((club) => ({
      id: club.id,
      slug: club.slug,
      name: club.name,
      description: club.description,
      theme_color: club.themeColor,
      pattern: club.pattern,
    })),
    { onConflict: "id", ignoreDuplicates: true },
  );
  if (error) throw new Error(error.message);
}

/* ------------------------------------------------------------------ writes */

function client() {
  const db = getSupabase();
  if (!db) throw new Error("The backend is not configured.");
  return db;
}

/** Throws on failure so the caller can surface it rather than fail silently. */
async function run(query: PromiseLike<{ error: { message: string } | null }>) {
  const { error } = await query;
  if (error) throw new Error(error.message);
}

export async function ensureProfile(): Promise<string> {
  const { data, error } = await client().rpc("ensure_profile");
  if (error) throw new Error(error.message);
  return data as string;
}

/**
 * `owner` is the folder an object is filed under. A person's own uploads sit
 * under their auth id; a club's artwork sits under the club id, because it
 * belongs to the club rather than to whoever happened to upload it — the
 * storage policy in migration 0020 checks club officership for that shape.
 */
export async function uploadImage(
  dataUrl: string,
  folder: "avatars" | "posts" | "clubs",
  owner?: string,
): Promise<string> {
  const supabase = client();
  const { data: session } = await supabase.auth.getSession();
  const authId = session.session?.user.id;
  if (!authId) throw new Error("You must be signed in to upload an image.");
  const response = await fetch(dataUrl);
  const blob = await response.blob();
  const path = `${folder}/${owner ?? authId}/${crypto.randomUUID()}.jpg`;
  const { error } = await supabase.storage
    .from(MEDIA_BUCKET)
    .upload(path, blob, { contentType: "image/jpeg", upsert: false });
  if (error) throw new Error(error.message);
  // The object PATH, not a URL. The bucket is private, so a URL would be a
  // signed one — and a signed URL stored in a row expires and rots.
  return path;
}

export type AdminPerson = {
  id: string;
  display_name: string;
  email: string;
  role: "student" | "council" | "admin" | "school_admin";
  grade: number | null;
  section: string | null;
  phone: string | null;
  registered: boolean;
  signup_code: string | null;
  last_sign_in_at: string | null;
  created_at: string;
};

export type BugReportRow = {
  id: string;
  reporter_id: string | null;
  page: string;
  message: string;
  user_agent: string | null;
  created_at: string;
};

export const db = {
  async upsertUser(user: {
    id: string;
    displayName: string;
    email: string;
    pfpUrl: string | null;
    role: string;
    bio?: string;
    instagram?: string;
    facebook?: string;
    publicEmail?: string;
    contribution?: string;
  }) {
    const valid = assertValid(userWriteSchema, user, "user");
    await run(
      client()
        .from("users")
        .upsert({
          id: valid.id,
          display_name: valid.displayName,
          email: valid.email.toLowerCase(),
          pfp_url: valid.pfpUrl,
          role: valid.role,
          bio: valid.bio ?? null,
          instagram: valid.instagram ?? null,
          facebook: valid.facebook ?? null,
          public_email: valid.publicEmail ?? null,
          contribution: valid.contribution ?? null,
        }),
    );
  },

  async updateUser(id: string, patch: Record<string, unknown>) {
    await run(client().from("users").update(assertValid(userPatchSchema, patch, "user update")).eq("id", assertId(id, "user id")));
  },

  async deleteUser(id: string) {
    // Foreign keys cascade, so posts, reactions, signups and memberships go
    // with the account and club seats are set null.
    await run(client().from("users").delete().eq("id", id));
  },

  async upsertClub(club: Record<string, unknown>) {
    await run(client().from("clubs").upsert(club));
  },

  async updateClub(id: string, patch: Record<string, unknown>) {
    await run(client().from("clubs").update(patch).eq("id", id));
  },

  async deleteClub(id: string) {
    await run(client().from("clubs").delete().eq("id", id));
  },

  async upsertMembers(rows: Array<Record<string, unknown>>) {
    if (rows.length === 0) return;
    await run(client().from("club_members").upsert(rows, { onConflict: "club_id,user_id" }));
  },

  /**
   * Accept an invitation that already exists.
   *
   * Deliberately an UPDATE and not an upsert. Since 0015 only a club's officers
   * may INSERT a membership, and an upsert asks for insert permission even when
   * the row is already there — so upserting here would fail for exactly the
   * person it is meant to serve.
   */
  async acceptMembership(clubId: string, userId: string) {
    await run(
      client()
        .from("club_members")
        .update({ status: "accepted", joined_at: new Date().toISOString() })
        .eq("club_id", clubId)
        .eq("user_id", userId),
    );
  },

  /**
   * Ask to join a club. A plain INSERT: the 0024 trigger rewrites whatever a
   * student sends into a 'requested' row, so this cannot make anyone a member.
   */
  async requestMembership(clubId: string, userId: string) {
    await run(
      client()
        .from("club_members")
        .insert({ club_id: clubId, user_id: userId, status: "requested", role: "member" }),
    );
  },

  async deleteMember(clubId: string, userId: string) {
    await run(
      client().from("club_members").delete().eq("club_id", clubId).eq("user_id", userId),
    );
  },

  async deleteClubMembersExcept(clubId: string, keepUserIds: string[]) {
    let query = client().from("club_members").delete().eq("club_id", clubId);
    if (keepUserIds.length > 0) query = query.not("user_id", "in", `(${keepUserIds.join(",")})`);
    await run(query);
  },

  async insertPost(post: Record<string, unknown>) {
    await run(client().from("posts").insert(assertValid(postWriteSchema, post, "post")));
  },

  async deletePost(id: string) {
    await run(client().from("posts").delete().eq("id", id));
  },

  async setPostStatus(
    id: string,
    status: string,
    reviewedById: string,
    reviewedAt: string,
  ) {
    await run(
      client()
        .from("posts")
        .update({ status, reviewed_by_id: reviewedById, reviewed_at: reviewedAt })
        .eq("id", id),
    );
  },

  async setPostFlags(id: string, patch: Record<string, unknown>) {
    await run(client().from("posts").update(patch).eq("id", id));
  },

  async setPollVote(postId: string, userId: string, optionId: string) {
    await run(
      client()
        .from("poll_votes")
        .upsert(
          { post_id: postId, user_id: userId, option_id: optionId },
          { onConflict: "post_id,user_id" },
        ),
    );
  },

  async clearPollVote(postId: string, userId: string) {
    await run(
      client().from("poll_votes").delete().eq("post_id", postId).eq("user_id", userId),
    );
  },

  /** Filed by anyone signed in; readable only by admins (0025). */
  async insertBugReport(row: { reporter_id: string; page: string; message: string; user_agent: string }) {
    await run(client().from("bug_reports").insert(row));
  },

  async insertResource(row: Record<string, unknown>) {
    await run(client().from("club_resources").insert(row));
  },

  async deleteResource(id: string) {
    await run(client().from("club_resources").delete().eq("id", id));
  },

  async setReaction(postId: string, userId: string, type: string) {
    const reaction = assertValid(reactionSchema, { post_id: postId, user_id: userId, type }, "reaction");
    await run(
      client()
        .from("reactions")
        .upsert(reaction, { onConflict: "post_id,user_id" }),
    );
  },

  async clearReaction(postId: string, userId: string) {
    await run(
      client().from("reactions").delete().eq("post_id", postId).eq("user_id", userId),
    );
  },

  async insertEvent(event: Record<string, unknown>) {
    await run(client().from("events").insert(assertValid(eventWriteSchema, event, "event")));
  },

  async deleteEvent(id: string) {
    await run(client().from("events").delete().eq("id", id));
  },

  async addSignup(eventId: string, userId: string) {
    await run(
      client()
        .from("event_signups")
        .upsert({ event_id: eventId, user_id: userId }, { onConflict: "event_id,user_id" }),
    );
  },

  async removeSignup(eventId: string, userId: string) {
    await run(
      client().from("event_signups").delete().eq("event_id", eventId).eq("user_id", userId),
    );
  },

  async setCouncilSeat(userId: string, role: string) {
    // The unique partial indexes allow only one president and one VP, so an
    // incoming officer displaces the current holder first.
    if (role === "president" || role === "vice-president") {
      await run(client().from("council").update({ role: "member" }).eq("role", role));
    }
    await run(
      client().from("council").upsert({ user_id: userId, role }, { onConflict: "user_id" }),
    );
  },

  async createCouncilRole(role: { id: string; label: string; createdBy: string }) {
    await run(
      client().from("council_roles").insert({
        id: role.id,
        label: role.label,
        created_by: role.createdBy,
      }),
    );
  },

  async removeCouncilSeat(userId: string) {
    await run(client().from("council").delete().eq("user_id", userId));
  },

  /** An officer's invite lookup: the id behind a full school address, or null. */
  async findPersonByEmail(email: string): Promise<string | null> {
    const { data, error } = await client().rpc("find_person_by_email", { target_email: email });
    if (error) throw new Error(error.message);
    return (data as string | null) ?? null;
  },

  /** Admin console: everyone on the approved list, with private details. */
  async adminPeople(): Promise<AdminPerson[]> {
    const { data, error } = await client().rpc("admin_people");
    if (error) throw new Error(error.message);
    return (data ?? []) as AdminPerson[];
  },

  /** Put someone on the approved list. Returns their one-time sign-up code. */
  async adminAddPerson(email: string, name: string, role: string): Promise<string> {
    const { data, error } = await client().rpc("admin_add_person", {
      person_email: email,
      person_name: name,
      person_role: role,
    });
    if (error) throw new Error(error.message);
    return data as string;
  },

  /** A fresh sign-up code for someone who has not registered. */
  async adminNewCode(personId: string): Promise<string> {
    const { data, error } = await client().rpc("admin_new_code", { person_id: personId });
    if (error) throw new Error(error.message);
    return data as string;
  },

  /** Admin console: the bug reports people have sent (0025). */
  async bugReports(): Promise<BugReportRow[]> {
    const { data, error } = await client()
      .from("bug_reports")
      .select("id, reporter_id, page, message, user_agent, created_at")
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) throw new Error(error.message);
    return (data ?? []) as BugReportRow[];
  },

  async deleteBugReport(id: string) {
    await run(client().from("bug_reports").delete().eq("id", id));
  },

};
