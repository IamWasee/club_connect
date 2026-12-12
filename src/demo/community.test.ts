import { describe, expect, it } from "vitest";

import { canDelete, canPostToMainForum, roster, romanClass } from "./selectors";
import { createEmpty } from "./initial";
import type { Club, DemoState, User } from "./types";

/**
 * The first round of tester suggestions. The database enforces the same rules
 * in migration 0024; if these ever disagree with it, the migration is right.
 */
const club: Club = {
  id: "club-chess",
  slug: "chess",
  name: "Chess Club",
  description: "",
  logoUrl: null,
  bannerUrl: null,
  themeColor: "#2f6b4f",
  pattern: "podium",
  presidentId: "prez",
  vpId: null,
};

function user(id: string, role: User["role"] = "student", extra: Partial<User> = {}): User {
  return { id, displayName: id, email: `${id}@example.com`, pfpUrl: null, role, ...extra };
}

function stateWith(patch: Partial<DemoState>): DemoState {
  return { ...createEmpty(), ...patch };
}

describe("class in Roman numerals", () => {
  it("writes a sectioned class as numeral and section", () => {
    expect(romanClass({ grade: 9, section: "a" })).toBe("IX-A");
    expect(romanClass({ grade: 10, section: "B" })).toBe("X-B");
  });

  it("writes classes 11 and 12 without a section", () => {
    expect(romanClass({ grade: 11 })).toBe("XI");
    // A stray section on an unsectioned class is ignored, not shown.
    expect(romanClass({ grade: 12, section: "C" })).toBe("XII");
  });

  it("shows the bare numeral while a class 9 or 10 student has no section yet", () => {
    expect(romanClass({ grade: 9 })).toBe("IX");
  });

  it("shows nothing for people without a class", () => {
    expect(romanClass({})).toBeNull();
    expect(romanClass({ grade: 8 })).toBeNull();
  });
});

describe("who posts on the Board", () => {
  it("lets every council member post, not only the president and VP", () => {
    const member = user("treasurer");
    const state = stateWith({ users: [member], council: [{ userId: "treasurer", role: "treasurer" }] });
    expect(canPostToMainForum(state, member)).toBe(true);
  });

  it("lets admins post", () => {
    expect(canPostToMainForum(stateWith({}), user("a", "admin"))).toBe(true);
    expect(canPostToMainForum(stateWith({}), user("s", "school_admin"))).toBe(true);
  });

  it("keeps ordinary students off the Board", () => {
    expect(canPostToMainForum(stateWith({}), user("kid"))).toBe(false);
  });
});

describe("only admins delete", () => {
  it("allows admins", () => {
    expect(canDelete(user("a", "admin"))).toBe(true);
    expect(canDelete(user("s", "school_admin"))).toBe(true);
  });

  it("refuses council members and students — even for their own content", () => {
    expect(canDelete(user("c", "council"))).toBe(false);
    expect(canDelete(user("kid"))).toBe(false);
  });
});

describe("asking to join a club", () => {
  it("lists requests separately from members and invitations", () => {
    const state = stateWith({
      clubs: [club],
      users: [user("prez"), user("asker"), user("invitee"), user("member")],
      clubMembers: [
        { clubId: club.id, userId: "asker", status: "requested", role: "member", invitedById: null, joinedAt: "" },
        { clubId: club.id, userId: "invitee", status: "invited", role: "member", invitedById: "prez", joinedAt: "" },
        { clubId: club.id, userId: "member", status: "accepted", role: "member", invitedById: "prez", joinedAt: "" },
      ],
    });
    const people = roster(state, club);
    expect(people.requests.map((u) => u.id)).toEqual(["asker"]);
    expect(people.pending.map((p) => p.user.id)).toEqual(["invitee"]);
    expect(people.members.map((u) => u.id)).toEqual(["member"]);
  });
});
