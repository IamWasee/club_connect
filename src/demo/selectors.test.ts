import { describe, expect, it } from "vitest";

import { canManageEvents, canPostToMainForum, canSeeDirectory, isClubOfficer } from "./selectors";
import { createEmpty } from "./initial";
import type { Club, User } from "./types";

const club: Club = {
  id: "club-test",
  slug: "test",
  name: "Test Club",
  description: "",
  logoUrl: null,
    bannerUrl: null,
  themeColor: "#2f6b4f",
  pattern: "confetti",
  presidentId: "president",
  vpId: null,
};

function user(id: string, role: User["role"]): User {
  return { id, displayName: id, email: `${id}@example.com`, pfpUrl: null, role };
}

describe("permission selectors", () => {
  it("gives School Admin operational permissions without role-management semantics", () => {
    const state = createEmpty();
    const schoolAdmin = user("school-admin", "school_admin");

    expect(canPostToMainForum(state, schoolAdmin)).toBe(true);
    expect(canManageEvents(state, schoolAdmin)).toBe(true);
    expect(isClubOfficer(state, club, schoolAdmin)).toBe(true);
  });

  it("does not give a student administrative permissions", () => {
    const state = createEmpty();
    const student = user("student", "student");

    expect(canPostToMainForum(state, student)).toBe(false);
    expect(canManageEvents(state, student)).toBe(false);
    expect(canSeeDirectory(state, student)).toBe(false);
    expect(isClubOfficer(state, club, student)).toBe(false);
  });

  it("lets every council member post, but keeps events with council officers", () => {
    // Tester suggestion (migration 0024): all Student Council members post on
    // the Board. Running events is still the president's and VP's job.
    const state = createEmpty();
    state.council = [{ userId: "president", role: "president" }];
    const president = user("president", "council");
    const member = user("member", "council");

    expect(canPostToMainForum(state, president)).toBe(true);
    expect(canPostToMainForum(state, member)).toBe(true);
    expect(canManageEvents(state, president)).toBe(true);
    expect(canManageEvents(state, member)).toBe(false);
  });
});
