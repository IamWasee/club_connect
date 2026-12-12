import { z } from "zod";

import { GRADE_MAX, GRADE_MIN, PHONE_MAX, PHONE_MIN, SECTION_MAX, sectionApplies } from "@/demo/types";

const id = z.string().trim().min(1).max(200);
const email = z.string().trim().email().max(320);

/**
 * A timestamp in any shape Postgres actually hands over.
 *
 * `z.string().datetime()` accepts only a `Z` suffix, but PostgREST returns
 * `2026-09-10T20:22:33.123456+00:00` and a realtime WAL payload can arrive
 * space-separated with a two-digit offset (`2026-09-10 20:22:33.123456+00`).
 * Both were rejected, which meant every post read back from the database blew
 * up with "Invalid ISO datetime".
 *
 * A missing zone is the subtler trap: `timestamptz` is stored in UTC, but
 * `new Date("2026-09-10T20:22:33")` reads it as LOCAL time and silently shifts
 * every timestamp by the reader's offset. So an absent zone is pinned to UTC
 * rather than left to the runtime.
 *
 * Output is normalised to ISO, so the rest of the app only ever sees one shape.
 */
function normalizeTimestamp(raw: string): string | null {
  let value = raw.trim();
  if (!value) return null;

  // Postgres' own text output separates date and time with a space.
  if (!value.includes("T")) value = value.replace(" ", "T");
  // `+00` is a legal Postgres offset but not a legal ISO one.
  value = value.replace(/([+-]\d{2})$/, "$1:00");
  // No zone at all: treat as UTC, never as local.
  if (!/(Z|[+-]\d{2}:\d{2})$/.test(value)) value = `${value}Z`;

  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

const timestamp = z.string().transform((raw, ctx) => {
  const iso = normalizeTimestamp(raw);
  if (iso === null) {
    ctx.addIssue({ code: "custom", message: `not a timestamp: ${raw}` });
    return z.NEVER;
  }
  return iso;
});

export const userWriteSchema = z.object({
  id,
  displayName: z.string().trim().min(2).max(32),
  email,
  pfpUrl: z.string().max(2_000_000).nullable(),
  role: z.enum(["student", "council", "school_admin", "admin"]),
  bio: z.string().max(100).optional(),
  instagram: z.string().max(100).optional(),
  facebook: z.string().max(100).optional(),
  publicEmail: z.string().email().max(320).optional(),
  contribution: z.string().max(80).optional(),
});

export const userPatchSchema = z.object({
  display_name: z.string().trim().min(2).max(32).optional(),
  grade: z.number().int().min(GRADE_MIN).max(GRADE_MAX).nullable().optional(),
  section: z.string().trim().min(1).max(SECTION_MAX).nullable().optional(),
  phone: z.string().trim().min(PHONE_MIN).max(PHONE_MAX + 12).nullable().optional(),
  profile_completed: z.boolean().optional(),
  pfp_url: z.string().max(2_000_000).nullable().optional(),
  role: z.enum(["student", "council", "school_admin", "admin"]).optional(),
  bio: z.string().max(100).nullable().optional(),
  instagram: z.string().max(100).nullable().optional(),
  facebook: z.string().max(100).nullable().optional(),
  public_email: z.string().email().max(320).nullable().optional(),
  contribution: z.string().max(80).nullable().optional(),
  pronouns: z.string().trim().min(1).max(20).nullable().optional(),
  card_color: z.enum(["amber", "coral", "rose", "violet", "sky", "teal", "lime", "slate"]).nullable().optional(),
  interests: z.array(z.string().trim().min(1).max(24)).max(5).optional(),
}).strict();

export const postWriteSchema = z.object({
  id,
  author_id: id,
  club_id: id.nullable(),
  title: z.string().trim().min(1).max(120),
  content: z.string().trim().min(1).max(5000),
  image_url: z.string().max(2_000_000).nullable(),
  created_at: timestamp,
  status: z.enum(["published", "pending", "denied"]),
  reviewed_by_id: id.nullable().optional(),
  reviewed_at: timestamp.nullable().optional(),
  pinned: z.boolean().optional(),
  tags: z.array(z.string().trim().min(1).max(20)).max(4).optional(),
  poll: z.unknown().nullable().optional(),
});

export const postRowSchema = postWriteSchema.extend({
  reviewed_by_id: id.nullable(),
  reviewed_at: timestamp.nullable(),
  pinned: z.boolean(),
  tags: z.array(z.string()),
  poll: z.unknown().nullable(),
});

export const eventWriteSchema = z.object({
  id,
  title: z.string().trim().min(1).max(200),
  description: z.string().max(5_000),
  starts_at: timestamp,
  ends_at: timestamp,
  all_day: z.boolean(),
  color: z.string().regex(/^#[0-9a-f]{6}$/i),
  location: z.string().max(200),
  image_url: z.string().max(2_000_000).nullable(),
  created_by: id,
  club_id: id.nullable(),
  created_at: timestamp,
});

/* ------------------------------------------------- student profile ------ */

export type FieldCheck =
  | { ok: true; value: string }
  | { ok: false; message: string };

export type GradeCheck =
  | { ok: true; value: number }
  | { ok: false; message: string };

/**
 * The grade rule, in one place.
 *
 * The first-run form and the profile page both call this, so "which grades
 * exist" is answered once. It takes the raw string rather than a number
 * because that is the only way to tell 9 from 9.0 from 9.5 from "9e0" — an
 * `<input type="number">` hands back a string, and parsing it first throws
 * away exactly the information needed to reject a decimal.
 */
export function checkGrade(raw: string): GradeCheck {
  const value = raw.trim();
  if (!value) return { ok: false, message: "Enter your grade." };

  // Digits only: rejects decimals (9.5), signs (+9), exponents (1e1),
  // separators (1 0) and anything with a letter in it.
  if (!/^\d+$/.test(value)) {
    return {
      ok: false,
      message: /[.,]/.test(value)
        ? "Grades are whole numbers — 9, 10, 11 or 12."
        : `Grade must be a number: ${GRADE_MIN}, 10, 11 or ${GRADE_MAX}.`,
    };
  }

  const grade = Number(value);
  if (grade < GRADE_MIN || grade > GRADE_MAX) {
    return {
      ok: false,
      message: `ClubConnect is for grades ${GRADE_MIN} to ${GRADE_MAX}. Grade ${grade} is not one of them.`,
    };
  }
  return { ok: true, value: grade };
}

/**
 * Section is a short label within a class — "A", "B". Stored uppercased.
 *
 * Only classes 9 and 10 have sections. For 11 and 12 there is nothing to pick,
 * so an empty value is correct rather than missing, and anything typed is
 * discarded — `grade` decides whether this field means anything at all.
 */
export function checkSection(raw: string, grade?: number): FieldCheck {
  if (grade !== undefined && !sectionApplies(grade)) {
    return { ok: true, value: "" };
  }

  const value = raw.trim().toUpperCase();
  if (!value) return { ok: false, message: "Enter your section." };
  if (value.length > SECTION_MAX) {
    return { ok: false, message: `A section is at most ${SECTION_MAX} characters.` };
  }
  if (!/^[A-Z0-9-]+$/.test(value)) {
    return { ok: false, message: "A section is letters and numbers, like A or 10B." };
  }
  return { ok: true, value };
}

/**
 * A number someone can actually be reached on — the student's or a guardian's.
 *
 * Deliberately permissive about shape. Phone formats differ by country and a
 * strict pattern would reject real numbers; the check is that it is long
 * enough to be a number and contains nothing that could not be one.
 */
export function checkPhone(raw: string): FieldCheck {
  const value = raw.trim();
  if (!value) return { ok: false, message: "Enter a phone number." };
  if (!/^[0-9+\-()\s]+$/.test(value)) {
    return { ok: false, message: "A phone number is digits, and may include + ( ) or -." };
  }
  const digits = value.replace(/\D/g, "");
  if (digits.length < PHONE_MIN || digits.length > PHONE_MAX) {
    return {
      ok: false,
      message: `A phone number has between ${PHONE_MIN} and ${PHONE_MAX} digits.`,
    };
  }
  return { ok: true, value };
}

export function checkName(raw: string): FieldCheck {
  const value = raw.trim();
  if (value.length < 2) return { ok: false, message: "Enter your full name." };
  if (value.length > 32) return { ok: false, message: "A name is at most 32 characters." };
  return { ok: true, value };
}

export const reactionSchema = z.object({
  post_id: id,
  user_id: id,
  type: z.enum(["positive", "negative"]),
});

export function assertValid<T>(schema: z.ZodType<T>, value: unknown, label: string): T {
  const result = schema.safeParse(value);
  if (!result.success) {
    const issue = result.error.issues[0];
    const field = issue?.path.length ? ` (${issue.path.join(".")})` : "";
    throw new Error(`Invalid ${label}${field}: ${issue?.message ?? "value"}`);
  }
  return result.data;
}

export function assertId(value: string, label: string): string {
  return assertValid(id, value, label);
}
