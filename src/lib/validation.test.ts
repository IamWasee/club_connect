import { describe, expect, it } from "vitest";

import { assertValid, postRowSchema, postWriteSchema } from "./validation";

describe("database boundary validation", () => {
  it("rejects oversized post content before a request is made", () => {
    expect(() =>
      assertValid(
        postWriteSchema,
        {
          id: "post-1",
          author_id: "user-1",
          club_id: null,
          title: "A valid title",
          content: "x".repeat(5001),
          image_url: null,
          created_at: new Date().toISOString(),
          status: "published",
        },
        "post",
      ),
    ).toThrow();
  });

  it("accepts a valid post payload", () => {
    expect(
      assertValid(
        postWriteSchema,
        {
          id: "post-1",
          author_id: "user-1",
          club_id: null,
          title: "A valid title",
          content: "A valid post.",
          image_url: null,
          created_at: new Date().toISOString(),
          status: "published",
        },
        "post",
      ).id,
    ).toBe("post-1");
  });
});

describe("timestamps as Postgres actually sends them", () => {
  const row = {
    id: "p1",
    author_id: "u1",
    club_id: null,
    title: "Title",
    content: "Body",
    image_url: null,
    status: "published" as const,
    reviewed_by_id: null,
    reviewed_at: null,
    pinned: false,
    tags: [],
    poll: null,
  };

  const parse = (created_at: string) => postRowSchema.safeParse({ ...row, created_at });

  it("accepts the +00:00 offset PostgREST returns", () => {
    const result = parse("2026-09-10T20:22:33.123456+00:00");
    expect(result.success).toBe(true);
    expect(result.success && result.data.created_at).toBe("2026-09-10T20:22:33.123Z");
  });

  it("accepts a realtime payload: space separated, two-digit offset", () => {
    const result = parse("2026-09-10 20:22:33.123456+00");
    expect(result.success).toBe(true);
    expect(result.success && result.data.created_at).toBe("2026-09-10T20:22:33.123Z");
  });

  it("still accepts a plain Z timestamp", () => {
    expect(parse("2026-09-10T20:22:33.123Z").success).toBe(true);
  });

  it("reads a zone-less timestamp as UTC, not as local time", () => {
    // The trap: `new Date("2026-09-10T20:22:33")` is LOCAL, so on any machine
    // west of Greenwich this silently moved every post by hours.
    const result = parse("2026-09-10T20:22:33");
    expect(result.success).toBe(true);
    expect(result.success && result.data.created_at).toBe("2026-09-10T20:22:33.000Z");
  });

  it("still rejects something that is not a date", () => {
    expect(parse("last tuesday").success).toBe(false);
  });
});
