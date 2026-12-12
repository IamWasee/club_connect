"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { Avatar } from "@/components/Avatar";
import { ProfileDialog } from "@/components/Dialogs";
import { PersonCard } from "@/components/PersonCard";
import { ProfileFields, checkProfile } from "@/components/ProfileFields";
import type { ProfileDraft, Touched } from "@/components/ProfileFields";
import {
  Badge,
  Button,
  Card,
  PageHead,
} from "@/components/ui";
import { useActions, useDemo } from "@/demo/store";
import { ROLE_LABELS, clubsOf, pendingInvites, romanClass } from "@/demo/selectors";
import { AVATAR_HUES, avatarFor } from "@/demo/initial";
import { AccountSwitcher } from "@/components/Sidebar";
import { BugReport } from "@/components/BugReport";
import { ThemeToggle } from "@/components/ThemeToggle";

export default function ProfilePage() {
  const { state, me } = useDemo();
  const { updateProfile, respondToInvite } = useActions();

  // One draft for the four student details, checked by the same code the
  // first-run form uses — editing here cannot get past a rule that setup
  // enforced.
  const asDraft = (): ProfileDraft => ({
    name: me.displayName,
    grade: me.grade === undefined ? "" : String(me.grade),
    section: me.section ?? "",
    phone: me.phone ?? "",
  });

  const [draft, setDraft] = useState<ProfileDraft>(asDraft);
  const [touched, setTouched] = useState<Touched>({});
  const [pfp, setPfp] = useState(me.pfpUrl);
  const [editingCard, setEditingCard] = useState(false);

  // The card editor can change the name and photo too; when it does, follow it
  // here so this form does not offer to "save" the old values back.
  useEffect(() => {
    setDraft((d) => ({ ...d, name: me.displayName }));
    setPfp(me.pfpUrl);
  }, [me.displayName, me.pfpUrl]);

  const invites = pendingInvites(state, me.id);
  const clubs = clubsOf(state, me.id);
  const checks = checkProfile(draft);
  const saved = asDraft();
  const dirty =
    draft.name !== saved.name ||
    draft.grade !== saved.grade ||
    draft.section !== saved.section ||
    draft.phone !== saved.phone ||
    pfp !== me.pfpUrl;

  function save() {
    if (!checks.name.ok || !checks.grade.ok || !checks.section.ok || !checks.phone.ok) return;
    updateProfile({
      displayName: checks.name.value,
      grade: checks.grade.value,
      section: checks.section.value,
      phone: checks.phone.value,
      pfpUrl: pfp,
      profileCompleted: true,
    });
  }

  return (
    <>
      <PageHead
        label="You, publicly"
        title="Your profile"
        lede="This is all anyone else sees. Your real name and school email stay private."
      />

      {invites.length > 0 ? (
        <Card className="mb-6 border-brand">
          <p className="text-sm font-semibold">
            Pending {invites.length === 1 ? "invite" : "invites"}
          </p>
          <ul className="mt-3 space-y-3">
            {invites.map(({ club, from }) => (
              <li key={club.id} className="flex flex-wrap items-center gap-3">
                <span className="min-w-0 flex-1 text-sm">
                  <Link href={`/clubs/${club.slug}`} className="font-medium hover:underline">
                    {club.name}
                  </Link>
                  {from ? (
                    <span className="text-subtle"> - invited by {from.displayName}</span>
                  ) : null}
                </span>
                <div className="flex gap-2">
                  <Button onClick={() => respondToInvite(club.id, true)}>Accept</Button>
                  <Button variant="ghost" onClick={() => respondToInvite(club.id, false)}>
                    Decline
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      <Card className="space-y-5">
        <div className="flex items-center gap-4">
          <Avatar identity={{ displayName: draft.name || "?", pfpUrl: pfp }} size="xl" />
          <div>
            <p className="font-medium">{draft.name || "Unnamed"}</p>
            <p className="mt-1 text-xs text-subtle">
              {ROLE_LABELS[me.role]}
              {romanClass(me) ? ` · Class ${romanClass(me)}` : ""}
            </p>
          </div>
        </div>

        <ProfileFields
          draft={draft}
          onChange={setDraft}
          touched={touched}
          onBlur={(field) => setTouched((t) => ({ ...t, [field]: true }))}
        />

        <div>
          <span className="mb-2 block text-sm font-medium">Picture</span>
          <div className="flex flex-wrap gap-2">
            {AVATAR_HUES.map((hue) => {
              const url = avatarFor(draft.name || "?", hue);
              return (
                <button
                  key={hue}
                  type="button"
                  aria-label="Use this picture"
                  onClick={() => setPfp(url)}
                  className={`rounded-full transition ${
                    pfp === url ? "ring-2 ring-ink ring-offset-2 ring-offset-[var(--color-surface)]" : ""
                  }`}
                >
                  <Avatar identity={{ displayName: draft.name || "?", pfpUrl: url }} size="sm" />
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex justify-end gap-2">
          {dirty ? (
            <Button
              variant="ghost"
              onClick={() => {
                setDraft(asDraft());
                setTouched({});
                setPfp(me.pfpUrl);
              }}
            >
              Cancel
            </Button>
          ) : null}
          <Button disabled={!checks.valid || !dirty} onClick={save}>
            {dirty ? "Save profile" : "Saved"}
          </Button>
        </div>
      </Card>

      <Card className="mt-4">
        <div className="flex flex-wrap items-start gap-6">
          <div className="min-w-0 flex-1 basis-56">
            <p className="text-sm font-semibold">Your card</p>
            <p className="mt-1 text-sm text-subtle">
              How you appear on club rosters and the council page: your photo, pronouns, a colour,
              your interests, a short description and where to find you.
            </p>
            <Button className="mt-4" onClick={() => setEditingCard(true)}>
              Edit your card
            </Button>
          </div>
          <div className="w-full max-w-[15rem] shrink-0">
            <PersonCard person={me} />
          </div>
        </div>
      </Card>

      <ProfileDialog open={editingCard} person={me} onClose={() => setEditingCard(false)} />

      {/* On phones the rail is gone, so signing out and reporting a bug live here. */}
      <div className="mt-4 space-y-3 md:hidden">
        {me.role === "admin" || me.role === "school_admin" ? (
          <Link
            href="/admin"
            className="flex w-full items-center gap-3 rounded-xl border border-line bg-surface px-4 py-3 text-left text-sm transition-colors duration-[var(--dur-1)] hover:bg-surface-hi"
          >
            <span className="flex-1 font-medium">Admin console</span>
            <span className="text-xs text-subtle">People, approvals, bug reports</span>
          </Link>
        ) : null}
        <ThemeToggle variant="row" />
        <BugReport variant="row" />
        <AccountSwitcher />
      </div>

      <Card className="mt-4">
        <p className="mb-3 text-xs font-semibold text-subtle">Your clubs</p>
        {clubs.length === 0 ? (
          <p className="text-sm text-subtle">
            You&apos;re not in any clubs yet. Open one from{" "}
            <Link href="/clubs" className="text-brand underline underline-offset-4">
              Clubs
            </Link>{" "}
            and ask to join — its president or VP lets you in.
          </p>
        ) : (
          <ul className="flex flex-wrap gap-2">
            {clubs.map((club) => (
              <li key={club.id}>
                <Link href={`/clubs/${club.slug}`}>
                  <Badge tone="muted">{club.name}</Badge>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
