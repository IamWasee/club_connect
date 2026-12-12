import { describe, expect, it } from "vitest";

import {
  classSectionKey,
  classSections,
  classesPresent,
  directoryByClass,
  directoryPeople,
  groupByLetter,
  needsProfileSetup,
  sectionsInClass,
  sectionsPresent,
} from "./selectors";
import { createEmpty } from "./initial";
import type { DemoState, Role, User } from "./types";

function student(
  id: string,
  displayName: string,
  grade?: number,
  section?: string,
  role: Role = "student",
): User {
  return {
    id,
    displayName,
    email: `${id}@school.edu`,
    pfpUrl: null,
    role,
    grade,
    section,
    phone: grade === undefined ? undefined : "+880 1712 345678",
    profileCompleted: grade !== undefined,
  };
}

/** 9 and 10 are sectioned; 11 and 12 are single cohorts. */
function school(): DemoState {
  return {
    ...createEmpty(),
    users: [
      student("zara", "Zara Ahmed", 9, "A"),
      student("ada", "Ada Lovelace", 9, "A"),
      student("bob", "Bob Chen", 9, "B"),
      student("cara", "Cara Diaz", 10, "A"),
      student("dev", "Dev Kumar", 11),
      student("eve", "Eve Foster", 12),
      student("staff", "Head Teacher", undefined, undefined, "admin"),
    ],
  };
}

describe("first-run gate", () => {
  it("asks an uncustomised student to complete their profile", () => {
    expect(needsProfileSetup(student("new", "New Student"))).toBe(true);
  });

  it("does not ask again once it is completed", () => {
    expect(needsProfileSetup(student("ada", "Ada Lovelace", 9, "A"))).toBe(false);
  });

  it("never asks staff, who have no class", () => {
    expect(needsProfileSetup(student("s", "Head", undefined, undefined, "admin"))).toBe(false);
    expect(
      needsProfileSetup(student("s2", "Deputy", undefined, undefined, "school_admin")),
    ).toBe(false);
  });

  it("does ask a council member, who is still a student", () => {
    expect(needsProfileSetup(student("c", "Rep", undefined, undefined, "council"))).toBe(true);
  });

  it("keeps asking until the flag is set, even if fields are filled", () => {
    const partial = { ...student("p", "Partial", 9, "A"), profileCompleted: false };
    expect(needsProfileSetup(partial)).toBe(true);
  });
});

describe("class and section keys", () => {
  it("keys a sectioned class by class and section", () => {
    expect(classSectionKey({ grade: 9, section: "a" })).toBe("9A");
  });

  it("keys 11 and 12 by the class alone — they have no sections", () => {
    expect(classSectionKey({ grade: 11, section: undefined })).toBe("11");
    expect(classSectionKey({ grade: 12, section: undefined })).toBe("12");
  });

  it("ignores a section typed against a class that has none", () => {
    expect(classSectionKey({ grade: 12, section: "A" })).toBe("12");
  });

  it("has no key for a 9 or 10 with no section yet", () => {
    expect(classSectionKey({ grade: 9, section: undefined })).toBeNull();
    expect(classSectionKey({ grade: undefined, section: "A" })).toBeNull();
  });
});

describe("class-section options", () => {
  it("is built from the students who exist, not a fixed list", () => {
    expect(classSections(school()).map((s) => s.label)).toEqual([
      "Class 9 — A",
      "Class 9 — B",
      "Class 10 — A",
      "Class 11",
      "Class 12",
    ]);
  });

  it("counts the people in each", () => {
    expect(classSections(school()).find((s) => s.key === "9A")?.count).toBe(2);
    expect(classSections(school()).find((s) => s.key === "11")?.count).toBe(1);
  });

  it("lists the classes present, in order", () => {
    expect(classesPresent(school())).toEqual([9, 10, 11, 12]);
  });

  it("lists every section in use, for the filter panel", () => {
    expect(sectionsPresent(school())).toEqual(["A", "B"]);
  });

  it("offers sections only for the classes that have them", () => {
    expect(sectionsInClass(school(), 9)).toEqual(["A", "B"]);
    expect(sectionsInClass(school(), 10)).toEqual(["A"]);
    expect(sectionsInClass(school(), 11)).toEqual([]);
    expect(sectionsInClass(school(), 12)).toEqual([]);
  });

  it("offers nothing when nobody has saved a class yet", () => {
    const empty = { ...createEmpty(), users: [student("new", "New Student")] };
    expect(classSections(empty)).toEqual([]);
    expect(classesPresent(empty)).toEqual([]);
  });
});

describe("directory listing", () => {
  it("sorts A to Z by name", () => {
    expect(directoryPeople(school()).map((p) => p.displayName)).toEqual([
      "Ada Lovelace",
      "Bob Chen",
      "Cara Diaz",
      "Dev Kumar",
      "Eve Foster",
      "Head Teacher",
      "Zara Ahmed",
    ]);
  });

  it("sorts Z to A when asked", () => {
    const names = directoryPeople(school(), { order: "za" }).map((p) => p.displayName);
    expect(names[0]).toBe("Zara Ahmed");
    expect(names[names.length - 1]).toBe("Ada Lovelace");
  });

  it("filters by class", () => {
    expect(directoryPeople(school(), { grades: [9] }).map((p) => p.displayName)).toEqual([
      "Ada Lovelace",
      "Bob Chen",
      "Zara Ahmed",
    ]);
    expect(directoryPeople(school(), { grades: [11] }).map((p) => p.displayName)).toEqual([
      "Dev Kumar",
    ]);
  });

  it("filters by several classes at once", () => {
    expect(directoryPeople(school(), { grades: [11, 12] }).map((p) => p.displayName)).toEqual([
      "Dev Kumar",
      "Eve Foster",
    ]);
  });

  it("filters by class and section together", () => {
    expect(
      directoryPeople(school(), { grades: [9], sections: ["A"] }).map((p) => p.displayName),
    ).toEqual(["Ada Lovelace", "Zara Ahmed"]);
  });

  it("filters by a section across every class that has one", () => {
    expect(directoryPeople(school(), { sections: ["A"] }).map((p) => p.displayName)).toEqual([
      "Ada Lovelace",
      "Cara Diaz",
      "Zara Ahmed",
    ]);
  });

  it("restores everyone when the filters are cleared", () => {
    expect(directoryPeople(school(), { grades: [], sections: [] })).toHaveLength(7);
  });

  it("searches by class number and by section", () => {
    expect(directoryPeople(school(), { query: "9" }).map((p) => p.displayName)).toEqual([
      "Ada Lovelace",
      "Bob Chen",
      "Zara Ahmed",
    ]);
    expect(directoryPeople(school(), { query: "9b" }).map((p) => p.displayName)).toEqual([
      "Bob Chen",
    ]);
    expect(directoryPeople(school(), { query: "b" }).map((p) => p.displayName)).toEqual([
      "Bob Chen",
    ]);
  });

  it("still searches by name", () => {
    expect(directoryPeople(school(), { query: "ada" }).map((p) => p.displayName)).toEqual([
      "Ada Lovelace",
    ]);
  });

  it("does not lose or duplicate anyone while filtering", () => {
    const state = school();
    const rebuilt = classSections(state).flatMap((entry) =>
      directoryPeople(state, {
        grades: [entry.grade],
        sections: entry.section === null ? [] : [entry.section],
      }),
    );
    expect(rebuilt).toHaveLength(6);
    expect(new Set(rebuilt.map((p) => p.id)).size).toBe(6);
    expect(directoryPeople(state)).toHaveLength(state.users.length);
  });

  it("follows a renamed student to their new place in the order", () => {
    const state = school();
    state.users = state.users.map((p) =>
      p.id === "zara" ? { ...p, displayName: "Aaron Zhu" } : p,
    );
    expect(directoryPeople(state)[0].displayName).toBe("Aaron Zhu");
  });
});

describe("class-section grouping", () => {
  it("nests sections under their class, in school order", () => {
    const groups = directoryByClass(directoryPeople(school()));
    expect(groups.map((g) => g.label)).toEqual([
      "Class 9",
      "Class 10",
      "Class 11",
      "Class 12",
      "No class yet",
    ]);
  });

  it("splits class 9 into its sections", () => {
    const nine = directoryByClass(directoryPeople(school())).find((g) => g.grade === 9);
    expect(nine?.sections.map((s) => s.label)).toEqual(["Section A", "Section B"]);
    expect(nine?.sections[0].people.map((p) => p.displayName)).toEqual([
      "Ada Lovelace",
      "Zara Ahmed",
    ]);
    expect(nine?.count).toBe(3);
  });

  it("gives 11 and 12 a single unnamed group", () => {
    const twelve = directoryByClass(directoryPeople(school())).find((g) => g.grade === 12);
    expect(twelve?.sections).toHaveLength(1);
    expect(twelve?.sections[0].section).toBeNull();
    expect(twelve?.sections[0].label).toBe("");
  });

  it("keeps someone with no class rather than dropping them", () => {
    const last = directoryByClass(directoryPeople(school())).at(-1);
    expect(last?.grade).toBeNull();
    expect(last?.sections[0].people.map((p) => p.displayName)).toEqual(["Head Teacher"]);
  });

  it("groups under initials for the A-Z view", () => {
    const groups = groupByLetter(directoryPeople(school()));
    expect(groups.map((g) => g.letter)).toEqual(["A", "B", "C", "D", "E", "H", "Z"]);
    expect(groupByLetter([student("n", "123 Numeric", 9, "A")])[0].letter).toBe("#");
  });
});
