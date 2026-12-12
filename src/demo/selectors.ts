import { sectionApplies } from "./types";
import type {
  Club,
  ClubMember,
  ClubResource,
  CouncilSeat,
  DemoState,
  Event,
  Post,
  PostStatus,
  ReactionType,
  Role,
  User,
} from "./types";

/** A post with everything the card needs, already joined and counted. */
export type FeedPost = Post & {
  author: User | null;
  positive: number;
  negative: number;
  myReaction: ReactionType | null;
  /** Votes per option id, plus which one is mine. Empty when there is no poll. */
  pollCounts: Record<string, number>;
  pollTotal: number;
  myVote: string | null;
};

export function userById(state: DemoState, id: string): User | null {
  return state.users.find((u) => u.id === id) ?? null;
}

/**
 * Newest first. `clubId` of null is the main forum.
 *
 * Only published posts. A club member's submission sits in the review queue
 * until an officer rules on it, and a denied one never appears here at all —
 * its author sees the outcome on the club's Review tab instead.
 */
export function feed(state: DemoState, clubId: string | null): FeedPost[] {
  return state.posts
    .filter((p) => p.clubId === clubId && p.status === "published")
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((post) => {
      const mine = state.reactions.find(
        (r) => r.postId === post.id && r.userId === state.currentUserId,
      );
      const votes = post.poll
        ? state.pollVotes.filter((v) => v.postId === post.id)
        : [];
      const pollCounts: Record<string, number> = {};
      for (const option of post.poll?.options ?? []) pollCounts[option.id] = 0;
      for (const vote of votes) {
        if (vote.optionId in pollCounts) pollCounts[vote.optionId] += 1;
      }

      return {
        ...post,
        author: userById(state, post.authorId),
        positive: state.reactions.filter((r) => r.postId === post.id && r.type === "positive").length,
        negative: state.reactions.filter((r) => r.postId === post.id && r.type === "negative").length,
        myReaction: mine?.type ?? null,
        pollCounts,
        pollTotal: votes.length,
        myVote: votes.find((v) => v.userId === state.currentUserId)?.optionId ?? null,
      };
    });
}

export function clubBySlug(state: DemoState, slug: string): Club | null {
  return state.clubs.find((c) => c.slug === slug) ?? null;
}

export type Roster = {
  president: User | null;
  vp: User | null;
  members: User[];
  pending: Array<{ user: User; invitedBy: User | null }>;
  /** Students who asked to join and are waiting on the president or VP. */
  requests: User[];
};

export function roster(state: DemoState, club: Club): Roster {
  const accepted = state.clubMembers.filter(
    (m) => m.clubId === club.id && m.status === "accepted",
  );
  const leaders = new Set(
    [club.presidentId, club.vpId].filter((id): id is string => Boolean(id)),
  );

  return {
    president: club.presidentId ? userById(state, club.presidentId) : null,
    vp: club.vpId ? userById(state, club.vpId) : null,
    members: accepted
      .filter((m) => !leaders.has(m.userId))
      .map((m) => userById(state, m.userId))
      .filter((u): u is User => u !== null),
    pending: state.clubMembers
      .filter((m) => m.clubId === club.id && m.status === "invited")
      .map((m) => ({ user: userById(state, m.userId), invitedBy: userById(state, m.invitedById ?? "") }))
      .filter((entry): entry is { user: User; invitedBy: User | null } => entry.user !== null),
    requests: state.clubMembers
      .filter((m) => m.clubId === club.id && m.status === "requested")
      .map((m) => userById(state, m.userId))
      .filter((u): u is User => u !== null),
  };
}

/** President + VP + members, counting only seats that are actually filled. */
export function rosterSize(people: Roster): number {
  return people.members.length + (people.president ? 1 : 0) + (people.vp ? 1 : 0);
}

export function membership(state: DemoState, clubId: string, userId: string): ClubMember | null {
  return state.clubMembers.find((m) => m.clubId === clubId && m.userId === userId) ?? null;
}

/** Clubs the given person has accepted, for their profile page. */
export function clubsOf(state: DemoState, userId: string): Club[] {
  return state.clubs.filter((club) =>
    state.clubMembers.some(
      (m) => m.clubId === club.id && m.userId === userId && m.status === "accepted",
    ),
  );
}

export function pendingInvites(state: DemoState, userId: string): Array<{ club: Club; from: User | null }> {
  return state.clubMembers
    .filter((m) => m.userId === userId && m.status === "invited")
    .map((m) => ({
      club: state.clubs.find((c) => c.id === m.clubId) ?? null,
      from: userById(state, m.invitedById ?? ""),
    }))
    .filter((entry): entry is { club: Club; from: User | null } => entry.club !== null);
}

/* -------------------------------------------------------------- permissions */

/** Which council seat this person holds, if any. */
export function councilSeat(state: DemoState, userId: string): CouncilSeat | null {
  return state.council.find((c) => c.userId === userId)?.role ?? null;
}

/**
 * Posting and running events belong to the council's two officers, not to the
 * whole council. A plain council member is a student with one extra privilege:
 * they can see the student directory. They cannot announce or schedule.
 */
function isCouncilOfficer(state: DemoState, user: User): boolean {
  const seat = councilSeat(state, user.id);
  return seat === "president" || seat === "vice-president";
}

function isAdmin(user: User): boolean {
  return user.role === "admin" || user.role === "school_admin";
}

/** Admins and every Student Council member — any seat — post on the Board. */
export function canPostToMainForum(state: DemoState, user: User): boolean {
  return isAdmin(user) || user.role === "council" || councilSeat(state, user.id) !== null;
}

/**
 * Removing anything — a post, an event, a resource — is an admin act.
 * Mirrors the delete policies in migration 0024.
 */
export function canDelete(user: User): boolean {
  return isAdmin(user);
}

export function canManageEvents(state: DemoState, user: User): boolean {
  return user.role === "admin" || user.role === "school_admin" || isCouncilOfficer(state, user);
}

/**
 * A club's President and VP run it — plus Admin, who can act anywhere. Council
 * membership grants nothing here unless they also hold a club office.
 */
export function isClubOfficer(state: DemoState, club: Club, user: User): boolean {
  if (user.role === "admin" || user.role === "school_admin") return true;
  // A vacant seat is null, which must never match a real user id.
  return (
    (club.presidentId !== null && club.presidentId === user.id) ||
    (club.vpId !== null && club.vpId === user.id)
  );
}

/** An accepted member of this club — officers included. */
export function canManageClubEvents(state: DemoState, club: Club, user: User): boolean {
  return isClubOfficer(state, club, user);
}

export function isClubMember(state: DemoState, club: Club, user: User): boolean {
  return state.clubMembers.some(
    (m) => m.clubId === club.id && m.userId === user.id && m.status === "accepted",
  );
}

/**
 * Who may write into a club at all: its officers, and any accepted member.
 *
 * The two are not the same act. An officer's post is published on the spot; a
 * member's is a submission that an officer has to pass. `postStatusFor` is the
 * single place that difference is decided, so no caller can accidentally
 * publish something that should have been reviewed.
 */
export function canSubmitToClub(state: DemoState, club: Club, user: User): boolean {
  return isClubOfficer(state, club, user) || isClubMember(state, club, user);
}

export function postStatusFor(
  state: DemoState,
  clubId: string | null,
  user: User,
): PostStatus {
  if (clubId === null) return "published";
  const club = state.clubs.find((c) => c.id === clubId);
  if (!club) return "published";
  return isClubOfficer(state, club, user) ? "published" : "pending";
}

export function canReviewPosts(state: DemoState, club: Club, user: User): boolean {
  return isClubOfficer(state, club, user);
}

export type Submission = Post & { author: User | null; reviewedBy: User | null };

/**
 * The club's Review tab.
 *
 * Everyone in the club gets the tab, but an ordinary member only ever sees
 * their own submissions — both the ones still waiting and the ones already
 * ruled on. Officers see the whole queue. Filtering here rather than in the
 * component means one rule serves the list, its counts and its empty state.
 *
 * An approved post stays on the list rather than vanishing into the feed: the
 * author needs to see that their submission was accepted, not just guess it
 * from the feed. `reviewedById` is what distinguishes it from a post an
 * officer published directly, which was never reviewed by anyone.
 */
export function reviewQueue(state: DemoState, club: Club, user: User): Submission[] {
  const all = canReviewPosts(state, club, user);

  return state.posts
    .filter(
      (p) =>
        p.clubId === club.id && (p.status !== "published" || p.reviewedById !== null),
    )
    .filter((p) => all || p.authorId === user.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((post) => ({
      ...post,
      author: userById(state, post.authorId),
      reviewedBy: post.reviewedById ? userById(state, post.reviewedById) : null,
    }));
}

/** What the Review tab's badge counts: submissions still waiting on someone. */
export function awaitingReview(state: DemoState, club: Club, user: User): number {
  return reviewQueue(state, club, user).filter((p) => p.status === "pending").length;
}

/**
 * Clubs this person may invite someone into.
 *
 * Admin and the council's president and vice-president cover every club, since
 * they run the club list itself. A club's own president or VP covers only the
 * clubs where they hold a seat. Everyone else gets nothing, which is also what
 * hides the directory from them.
 */
export function clubsICanInviteTo(state: DemoState, user: User): Club[] {
  if (user.role === "admin" || user.role === "school_admin") return state.clubs;
  if (isCouncilOfficer(state, user)) return state.clubs;

  return state.clubs.filter((club) => club.presidentId === user.id || club.vpId === user.id);
}

/**
 * Who may open the student directory.
 *
 * Wider than who may invite: every council member can browse it, but a plain
 * member has no club to invite into, so they see the list without any invite
 * actions on it.
 */
export function canSeeDirectory(state: DemoState, user: User): boolean {
  return (
    user.role === "admin" ||
    user.role === "school_admin" ||
    councilSeat(state, user.id) !== null ||
    clubsICanInviteTo(state, user).length > 0
  );
}



/** The signup list is the organizer's alone — and Admin's. */
export function canSeeSignups(event: Event, user: User): boolean {
  return event.createdBy === user.id || user.role === "admin" || user.role === "school_admin";
}

export function signupsFor(state: DemoState, eventId: string): User[] {
  return state.eventSignups
    .filter((s) => s.eventId === eventId)
    .map((s) => userById(state, s.userId))
    .filter((u): u is User => u !== null);
}

export function isSignedUp(state: DemoState, eventId: string, userId: string): boolean {
  return state.eventSignups.some((s) => s.eventId === eventId && s.userId === userId);
}

/**
 * Exact-email lookup, the one place a real email is ever used. Returns display
 * identity only — never the email back, never a partial match, and never a
 * browsable list.
 */
export function findByEmail(state: DemoState, email: string): User | null {
  const needle = email.trim().toLowerCase();
  if (!needle) return null;
  return state.users.find((u) => u.email.toLowerCase() === needle) ?? null;
}

/**
 * The clubs a person is actually in, for their badges in the directory, with
 * the seat they hold in each. Invitations they have not accepted do not count.
 */
export function clubBadges(
  state: DemoState,
  userId: string,
): Array<{ club: Club; seat: "President" | "Vice President" | "Member" }> {
  return state.clubs
    .filter((club) =>
      state.clubMembers.some(
        (m) => m.clubId === club.id && m.userId === userId && m.status === "accepted",
      ),
    )
    .map((club) => ({
      club,
      seat:
        club.presidentId === userId
          ? ("President" as const)
          : club.vpId === userId
            ? ("Vice President" as const)
            : ("Member" as const),
    }));
}

/* ------------------------------------------------- student profile ------ */

/**
 * Whether this person still has to complete first-run customisation.
 *
 * Staff do not: an admin has no grade or section, and blocking them behind a
 * student form would lock the one account that can fix anything. Students and
 * council members — who are students with a seat — do.
 */
export function needsProfileSetup(user: User): boolean {
  if (user.role === "admin" || user.role === "school_admin") return false;
  return user.profileCompleted !== true;
}

/** "9A", or "11" for a class that has no sections. The stable group key. */
export function classSectionKey(user: Pick<User, "grade" | "section">): string | null {
  if (user.grade === undefined) return null;
  if (!sectionApplies(user.grade)) return String(user.grade);
  return user.section ? `${user.grade}${user.section.toUpperCase()}` : null;
}

const ROMAN: Record<number, string> = { 9: "IX", 10: "X", 11: "XI", 12: "XII" };

/**
 * The class as it is written beside a name: "IX-A", or "XI" for a class with
 * no sections. Null when the person has not set a class (staff, mostly).
 */
export function romanClass(user: Partial<Pick<User, "grade" | "section">>): string | null {
  if (user.grade === undefined) return null;
  const numeral = ROMAN[user.grade];
  if (!numeral) return null;
  if (!sectionApplies(user.grade) || !user.section) return numeral;
  return `${numeral}-${user.section.toUpperCase()}`;
}

export function classSectionLabel(grade: number, section: string | null): string {
  return section ? `Class ${grade} — ${section.toUpperCase()}` : `Class ${grade}`;
}

export type ClassSection = {
  key: string;
  grade: number;
  /** Null for classes 11 and 12, which are single cohorts. */
  section: string | null;
  label: string;
  count: number;
};

/**
 * Every class-and-section somebody is actually in.
 *
 * Derived from saved profiles, never from a fixed list: a school that adds a
 * section D gets the option the moment the first student saves it, and a
 * section nobody is in does not appear at all. Classes 11 and 12 contribute a
 * single entry each, because they have no sections to split by.
 */
export function classSections(state: DemoState): ClassSection[] {
  const found = new Map<string, ClassSection>();

  for (const person of state.users) {
    const key = classSectionKey(person);
    if (key === null || person.grade === undefined) continue;

    const existing = found.get(key);
    if (existing) {
      existing.count += 1;
      continue;
    }
    const section = sectionApplies(person.grade) && person.section
      ? person.section.toUpperCase()
      : null;
    found.set(key, {
      key,
      grade: person.grade,
      section,
      label: classSectionLabel(person.grade, section),
      count: 1,
    });
  }

  return [...found.values()].sort(
    (a, b) => a.grade - b.grade || (a.section ?? "").localeCompare(b.section ?? ""),
  );
}

/** The distinct classes present, in order. */
export function classesPresent(state: DemoState): number[] {
  return [...new Set(classSections(state).map((entry) => entry.grade))].sort((a, b) => a - b);
}

/** The sections within one class, in order. Empty for 11 and 12. */
export function sectionsInClass(state: DemoState, grade: number): string[] {
  return classSections(state)
    .filter((entry) => entry.grade === grade && entry.section !== null)
    .map((entry) => entry.section as string);
}

/** Every section letter in use anywhere, for the filter panel. */
export function sectionsPresent(state: DemoState): string[] {
  return [
    ...new Set(
      classSections(state)
        .map((entry) => entry.section)
        .filter((section): section is string => section !== null),
    ),
  ].sort();
}

/**
 * The directory, sliced.
 *
 * One function so the search, the A-Z ordering and the class filter compose
 * instead of fighting: filtering never rebuilds the list from a different
 * source, it narrows the same one. The search matches a class or a section as
 * well as a name, so typing "9" or "9A" or "B" finds people.
 */
export function directoryPeople(
  state: DemoState,
  { query = "", grades = [], sections = [], order = "az" }: {
    query?: string;
    /** Empty means every class. */
    grades?: number[];
    /** Empty means every section. */
    sections?: string[];
    order?: "az" | "za";
  } = {},
): User[] {
  const needle = query.trim().toLowerCase();

  const matches = (person: User) => {
    if (!needle) return true;
    const key = classSectionKey(person) ?? "";
    return (
      person.displayName.toLowerCase().includes(needle) ||
      key.toLowerCase().includes(needle) ||
      (person.grade !== undefined && String(person.grade) === needle) ||
      (person.section ?? "").toLowerCase() === needle
    );
  };

  const wantedSections = sections.map((entry) => entry.toUpperCase());

  return [...state.users]
    .filter(matches)
    .filter((person) =>
      grades.length === 0
        ? true
        : person.grade !== undefined && grades.includes(person.grade),
    )
    .filter((person) =>
      wantedSections.length === 0
        ? true
        : wantedSections.includes((person.section ?? "").toUpperCase()),
    )
    .sort((a, b) => {
      const byName = a.displayName.localeCompare(b.displayName, undefined, {
        sensitivity: "base",
      });
      return order === "za" ? -byName : byName;
    });
}

export type ClassGroup = {
  grade: number | null;
  label: string;
  sections: Array<{ section: string | null; label: string; people: User[] }>;
  count: number;
};

/**
 * The directory as the school is actually shaped: Class 9, then its sections,
 * then the people in each. Classes 11 and 12 have one unnamed group, because
 * they are not split. Anyone with no class yet collects at the end rather than
 * disappearing — a directory that silently omits people is worse than an
 * untidy one.
 */
export function directoryByClass(people: User[]): ClassGroup[] {
  const byGrade = new Map<number | null, Map<string | null, User[]>>();

  for (const person of people) {
    const grade = person.grade ?? null;
    const section =
      grade !== null && sectionApplies(grade) && person.section
        ? person.section.toUpperCase()
        : null;

    const sections = byGrade.get(grade) ?? new Map<string | null, User[]>();
    sections.set(section, [...(sections.get(section) ?? []), person]);
    byGrade.set(grade, sections);
  }

  return [...byGrade.entries()]
    .sort(([a], [b]) => {
      // No class yet sorts last, so the school reads 9, 10, 11, 12, then the rest.
      if (a === null) return 1;
      if (b === null) return -1;
      return a - b;
    })
    .map(([grade, sections]) => ({
      grade,
      label: grade === null ? "No class yet" : `Class ${grade}`,
      count: [...sections.values()].reduce((sum, list) => sum + list.length, 0),
      sections: [...sections.entries()]
        .sort(([a], [b]) => (a ?? "").localeCompare(b ?? ""))
        .map(([section, people]) => ({
          section,
          label: section ? `Section ${section}` : "",
          people,
        })),
    }));
}

/** Group a list under its initials, preserving order. Used by the A-Z view. */
export function groupByLetter(people: User[]): Array<{ letter: string; people: User[] }> {
  const groups = new Map<string, User[]>();
  for (const person of people) {
    const first = person.displayName.trim().charAt(0).toUpperCase();
    // Anything outside A-Z (digits, symbols, other scripts) collects under #.
    const letter = /[A-Z]/.test(first) ? first : "#";
    groups.set(letter, [...(groups.get(letter) ?? []), person]);
  }
  return [...groups.entries()].map(([letter, people]) => ({ letter, people }));
}

export const ROLE_LABELS: Record<Role, string> = {
  student: "Student",
  council: "Student Council",
  school_admin: "School Admin",
  admin: "Admin",
};
