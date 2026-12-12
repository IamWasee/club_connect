"use client";

import { Field, TextInput } from "@/components/ui";
import { GRADE_MAX, GRADE_MIN, sectionApplies } from "@/demo/types";
import { checkGrade, checkName, checkPhone, checkSection } from "@/lib/validation";

/**
 * The four student details, and the one place they are validated.
 *
 * First-run setup and the profile page both render this, so a rule cannot hold
 * in one and not the other — the grade that is refused on the way in is the
 * same grade that is refused on the way to editing it later.
 *
 * Errors are shown per field and only once a field has been touched, so the
 * form does not open shouting at someone who has not typed anything yet.
 */
export type ProfileDraft = {
  name: string;
  grade: string;
  section: string;
  phone: string;
};

export type Touched = Partial<Record<keyof ProfileDraft, boolean>>;

/** Every field's verdict. `valid` is what gates submission. */
export function checkProfile(draft: ProfileDraft) {
  const name = checkName(draft.name);
  const grade = checkGrade(draft.grade);
  // Section is only a question for classes 9 and 10, so its verdict depends on
  // the class — and on a class that is not yet valid, it cannot be judged.
  const section = checkSection(draft.section, grade.ok ? grade.value : undefined);
  const phone = checkPhone(draft.phone);

  return {
    name,
    grade,
    section,
    phone,
    valid: name.ok && grade.ok && section.ok && phone.ok,
  };
}

export function ProfileFields({
  draft,
  onChange,
  touched,
  onBlur,
  showAllErrors = false,
}: {
  draft: ProfileDraft;
  onChange: (draft: ProfileDraft) => void;
  touched: Touched;
  onBlur: (field: keyof ProfileDraft) => void;
  showAllErrors?: boolean;
}) {
  const checks = checkProfile(draft);
  const gradeNumber = checks.grade.ok ? checks.grade.value : undefined;
  const hasSections = sectionApplies(gradeNumber);

  const set = (field: keyof ProfileDraft) => (value: string) =>
    onChange({ ...draft, [field]: value });

  /* Changing class to 11 or 12 clears any section already typed, so a student
     who moves up does not carry a stale "A" that the class no longer has. */
  const setGrade = (value: string) => {
    const next = checkGrade(value);
    const keepsSections = next.ok ? sectionApplies(next.value) : true;
    onChange({ ...draft, grade: value, section: keepsSections ? draft.section : "" });
  };

  const errorFor = (field: keyof ProfileDraft) => {
    const check = checks[field];
    if (check.ok) return null;
    return showAllErrors || touched[field] ? check.message : null;
  };

  return (
    <div className="space-y-4">
      <Labelled label="Full name" error={errorFor("name")}>
        <TextInput
          value={draft.name}
          maxLength={32}
          autoComplete="name"
          placeholder="Ada Lovelace"
          aria-invalid={errorFor("name") !== null}
          onChange={(e) => set("name")(e.target.value)}
          onBlur={() => onBlur("name")}
        />
      </Labelled>

      <div className="grid gap-4 sm:grid-cols-2">
        <Labelled label="Class" error={errorFor("grade")} hint={`${GRADE_MIN} to ${GRADE_MAX}.`}>
          {/* A real number input, but the raw string is what gets validated:
              parsing first would throw away the difference between 9 and 9.5. */}
          <TextInput
            type="number"
            inputMode="numeric"
            min={GRADE_MIN}
            max={GRADE_MAX}
            step={1}
            value={draft.grade}
            placeholder="9"
            aria-invalid={errorFor("grade") !== null}
            onChange={(e) => setGrade(e.target.value)}
            onBlur={() => onBlur("grade")}
          />
        </Labelled>

        <Labelled
          label="Section"
          error={errorFor("section")}
          hint={
            gradeNumber !== undefined && !hasSections
              ? `Class ${gradeNumber} is not split into sections.`
              : "Your section, like A."
          }
        >
          <TextInput
            value={hasSections ? draft.section : ""}
            maxLength={8}
            placeholder={hasSections ? "A" : "—"}
            disabled={gradeNumber !== undefined && !hasSections}
            aria-invalid={errorFor("section") !== null}
            onChange={(e) => set("section")(e.target.value.toUpperCase())}
            onBlur={() => onBlur("section")}
          />
        </Labelled>
      </div>

      <Labelled
        label="Phone number"
        error={errorFor("phone")}
        hint="Yours or a guardian's — whichever reaches you."
      >
        <TextInput
          type="tel"
          inputMode="tel"
          value={draft.phone}
          maxLength={32}
          autoComplete="tel"
          placeholder="+880 1XXX XXXXXX"
          aria-invalid={errorFor("phone") !== null}
          onChange={(e) => set("phone")(e.target.value)}
          onBlur={() => onBlur("phone")}
        />
      </Labelled>
    </div>
  );
}

/** A Field that also carries its own error line, so nothing shifts on error. */
function Labelled({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string;
  error: string | null;
  children: React.ReactNode;
}) {
  return (
    <div>
      <Field label={label} hint={error ? undefined : hint}>
        {children}
      </Field>
      {error ? (
        <p role="alert" className="mt-1.5 text-xs text-down">
          {error}
        </p>
      ) : null}
    </div>
  );
}
