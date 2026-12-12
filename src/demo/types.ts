/**
 * Demo data model.
 *
 * Deliberately mirrors the shape the real database will have, so swapping the
 * in-memory store for a backend later is a change of data source, not a change
 * of component props.
 */

export type Role = "student" | "council" | "school_admin" | "admin";

/** The only way a person is ever shown: picture + display name. */
export type User = {
  id: string;
  displayName: string;
  pfpUrl: string | null;
  role: Role;
  /** Private in the real app; here only the officer search reads it. */
  email: string;
  /** Shown on the person's card. Kept to the spec's 100-character cap. */
  bio?: string;
  /** Handles, stored without the @ or any host. */
  instagram?: string;
  facebook?: string;
  /**
   * A contact address the person chooses to publish. Deliberately separate
   * from `email`, which is the private one they signed in with and is never
   * shown to anyone.
   */
  publicEmail?: string;
  /**
   * "What I do" on the council. Only meaningful for the `member` seat: the
   * president and vice-president have titles that already say it.
   */
  contribution?: string;
  /** Optional, free text, shown after the name. "she/her", "they/them". */
  pronouns?: string;
  /** A key from CARD_COLORS: the accent their card is drawn in. */
  cardColor?: CardColor;
  /** Up to five short tags, shown on the card. */
  interests?: string[];

  /* ---------------------------------------------------- student details -- */

  /** The class: 9 to 12. Nothing else is a class at this school. */
  grade?: number;
  /**
   * The section within a class — "A", "B". Stored uppercased.
   *
   * Only classes 9 and 10 are split into sections; 11 and 12 are single
   * cohorts and carry no section at all. See `sectionApplies`.
   */
  section?: string;
  /** A number to reach the student or their guardian on. */
  phone?: string;
  /**
   * Whether the first-run customisation has been completed.
   *
   * Explicit rather than inferred from "are grade, section and phone filled
   * in": a student who later clears a field on their profile should get a
   * validation error there, not be thrown back into first-run setup.
   */
  profileCompleted?: boolean;
};

/**
 * The colours someone can pick for their card. The database only accepts these
 * keys (0029), so the browser can never be talked into an arbitrary CSS value.
 */
export const CARD_COLORS = {
  amber: 70,
  coral: 35,
  rose: 0,
  violet: 300,
  sky: 235,
  teal: 190,
  lime: 130,
  slate: 260,
} as const;
export type CardColor = keyof typeof CARD_COLORS;
export const PRONOUNS_MAX = 20;
export const INTERESTS_MAX = 5;
export const INTEREST_LEN_MAX = 24;

/** The colour for a card key: one value that reads in light and dark mode. */
export function cardColorValue(key: CardColor | undefined): string | undefined {
  if (!key) return undefined;
  const chroma = key === "slate" ? 0.03 : 0.13;
  return `oklch(0.66 ${chroma} ${CARD_COLORS[key]})`;
}

/** The only classes this school has. Enforced in the browser and in the DB. */
export const GRADE_MIN = 9;
export const GRADE_MAX = 12;

/** The classes that are split into sections. 11 and 12 are not. */
export const SECTIONED_GRADES = [9, 10] as const;

/** Whether a class has sections at all. A class 12 student has none to pick. */
export function sectionApplies(grade: number | undefined): boolean {
  return grade !== undefined && (SECTIONED_GRADES as readonly number[]).includes(grade);
}
export const SECTION_MAX = 8;
export const PHONE_MIN = 7;
export const PHONE_MAX = 20;

export const CONTRIBUTION_MAX = 80;

export const BIO_MAX = 100;

export type ReactionType = "positive" | "negative";

/**
 * Where a post is in the club review flow.
 *
 * `published` is the only state that reaches a feed. Ordinary club members
 * write into `pending`; the club's president or VP moves it to `published` or
 * `denied`. Main-forum posts are always `published` — only the council's
 * officers and admin can write there in the first place, so there is nobody
 * left to review them.
 */
export type PostStatus = "published" | "pending" | "denied";

/**
 * A poll attached to a post.
 *
 * This app has no comments, replies or shares, and is not getting them: a
 * school board where anyone can reply to anyone is a place to argue. A poll is
 * the way a post asks something back — one vote each, results visible once you
 * have voted.
 */
export type PollOption = { id: string; label: string };

export type Poll = { options: PollOption[] };

export const POLL_MIN_OPTIONS = 2;
export const POLL_MAX_OPTIONS = 6;
export const POLL_OPTION_MAX = 60;

export type PollVote = {
  postId: string;
  userId: string;
  optionId: string;
};

/** Lowercase, no leading '#'. Display and filtering only. */
export const TAG_MAX = 20;
export const TAGS_MAX = 4;

export type Post = {
  id: string;
  authorId: string;
  /** null = main forum. */
  clubId: string | null;
  title: string;
  content: string;
  imageUrl: string | null;
  createdAt: string;
  status: PostStatus;
  /** The officer who approved or denied it, and when. Null while pending. */
  reviewedById: string | null;
  reviewedAt: string | null;
  /** Held at the top of its feed. Whoever may post there may pin there. */
  pinned: boolean;
  tags: string[];
  poll: Poll | null;
};

export type Reaction = {
  postId: string;
  userId: string;
  type: ReactionType;
};

/** `requested` is a student asking to join; the club's president or VP answers it. */
export type ClubMemberStatus = "invited" | "requested" | "accepted";
export type ClubMemberRole = "member" | "officer";

export type ClubMember = {
  clubId: string;
  userId: string;
  status: ClubMemberStatus;
  role: ClubMemberRole;
  /** Who sent the invite — shown on the invited student's profile. */
  invitedById: string | null;
  /** When the row was written. Orders the club's activity list. */
  joinedAt: string;
};

/** Which motif `ClubArt` draws for the club's banner and badge. */
export type ClubPattern =
  | "field"
  | "podium"
  | "filmstrip"
  | "grid"
  | "circuit"
  | "leaves"
  | "waves"
  | "confetti";

export type Club = {
  id: string;
  slug: string;
  name: string;
  description: string;
  /** The club's own picture, shown wherever its monogram would otherwise be. */
  logoUrl: string | null;
  /** Full-page background. Replaces the drawn scene when a club supplies one. */
  bannerUrl: string | null;
  themeColor: string;
  pattern: ClubPattern;
  /** Null while the seat is vacant — a club can exist before it has officers. */
  presidentId: string | null;
  vpId: string | null;
};

export type Event = {
  id: string;
  title: string;
  description: string;
  /** ISO date-time the event starts. */
  date: string;
  /** ISO date-time it ends. Always after `date`; a calendar needs a duration. */
  endDate: string;
  /** All-day events sit in the band above the hour grid, as in Google Calendar. */
  allDay: boolean;
  /** Hex from `EVENT_COLORS`. Purely cosmetic, chosen when the event is made. */
  color: string;
  location: string;
  imageUrl: string | null;
  createdBy: string;
  /** null = a school-wide event. Otherwise it belongs to that club. */
  clubId: string | null;
  createdAt: string;
};

/** A link or document a club keeps for its members. */
export type ResourceKind = "link" | "doc" | "sheet" | "folder";

export type ClubResource = {
  id: string;
  clubId: string;
  label: string;
  url: string | null;
  kind: ResourceKind;
  createdBy: string | null;
  createdAt: string;
};

export type EventSignup = {
  eventId: string;
  userId: string;
};

export type CouncilSeat = string;

export type CouncilRole = {
  id: string;
  label: string;
};

export type CouncilMember = {
  userId: string;
  role: CouncilSeat;
  /**
   * Legacy. The blurb now lives on the user's own profile so one edit updates
   * their council card and every club roster they appear on. Kept only so old
   * saves can be migrated forward.
   */
  bio?: string;
};

export type DemoState = {
  users: User[];
  clubs: Club[];
  clubMembers: ClubMember[];
  posts: Post[];
  hasMorePosts?: boolean;
  reactions: Reaction[];
  pollVotes: PollVote[];
  clubResources: ClubResource[];
  events: Event[];
  eventSignups: EventSignup[];
  council: CouncilMember[];
  councilRoles: CouncilRole[];
  /** Who you are "signed in" as. The demo swaps this instead of authenticating. */
  currentUserId: string;
  /** Presentation revision of the starter clubs this save has been brought to. */
  starterRev?: string;
};
