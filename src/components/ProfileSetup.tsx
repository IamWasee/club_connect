"use client";

import { useState } from "react";

import { ProfileFields, checkProfile } from "@/components/ProfileFields";
import type { ProfileDraft, Touched } from "@/components/ProfileFields";
import { Button, Card } from "@/components/ui";
import { useActions, useDemo } from "@/demo/store";

/**
 * First run.
 *
 * Shown once, to a student whose profile has never been completed, in place of
 * the whole app — there is no nav rail and no way past it, because a directory
 * that half the school is missing from is worse than a short form.
 *
 * It writes to the same `public.users` row the profile page edits and the
 * directory reads. Completing it sets `profileCompleted`, which is what stops
 * it appearing again on the next login.
 */
export function ProfileSetup() {
  const { me } = useDemo();
  const { updateProfile } = useActions();

  const [draft, setDraft] = useState<ProfileDraft>({
    // Their name is already on the approved list, so it starts filled in and
    // they only correct it if the school spelled it wrong.
    name: me.displayName ?? "",
    grade: me.grade === undefined ? "" : String(me.grade),
    section: me.section ?? "",
    phone: me.phone ?? "",
  });
  const [touched, setTouched] = useState<Touched>({});
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);

  const checks = checkProfile(draft);

  function submit(event: React.FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    if (!checks.valid || !checks.grade.ok || !checks.name.ok) return;
    if (!checks.section.ok || !checks.phone.ok) return;

    setBusy(true);
    updateProfile({
      displayName: checks.name.value,
      grade: checks.grade.value,
      section: checks.section.value,
      phone: checks.phone.value,
      profileCompleted: true,
    });
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center px-4 py-12">
      <div className="mb-8">
        <p className="text-label uppercase text-subtle">First time here</p>
        <h1 className="mt-3 text-d3">Tell us who you are</h1>
        <p className="mt-3 text-base leading-[var(--leading-body)] text-subtle">
          This is what your classmates and club officers see in the school
          directory. You can change any of it later from your profile.
        </p>
      </div>

      <Card>
        <form onSubmit={submit} noValidate className="space-y-5">
          <ProfileFields
            draft={draft}
            onChange={setDraft}
            touched={touched}
            onBlur={(field) => setTouched((t) => ({ ...t, [field]: true }))}
            showAllErrors={submitted}
          />

          {submitted && !checks.valid ? (
            <p role="alert" className="text-sm text-down">
              Fix the fields above before continuing.
            </p>
          ) : null}

          <Button type="submit" disabled={busy} full>
            {busy ? "Saving…" : "Save and continue"}
          </Button>
        </form>
      </Card>

      <p className="mt-8 text-center text-xs text-subtle">
        Signed in as {me.email}. Accounts are created by the school.
      </p>
    </main>
  );
}
