"use client";

import { useEffect, useId, useState } from "react";

import { Overlay } from "@/components/Motion";
import { PhotoUpload } from "@/components/PhotoUpload";
import { Button, Field, TextArea, TextInput } from "@/components/ui";
import { useActions, useDemo } from "@/demo/store";
import { councilSeat } from "@/demo/selectors";
import {
  BIO_MAX,
  CARD_COLORS,
  CONTRIBUTION_MAX,
  INTERESTS_MAX,
  INTEREST_LEN_MAX,
  PRONOUNS_MAX,
  cardColorValue,
} from "@/demo/types";
import type { CardColor } from "@/demo/types";
import type { User } from "@/demo/types";

/**
 * In-app dialogs, replacing `window.confirm`.
 *
 * The native prompt cannot be styled, blocks the whole page, says "localhost
 * says", and gives no room to explain what is about to be lost. For a
 * destructive action all of that matters.
 */
export function ConfirmDialog({
  open,
  title,
  body,
  confirmLabel,
  /** When set, the confirm button stays disabled until this is typed exactly. */
  typeToConfirm,
  destructive = true,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  body: React.ReactNode;
  confirmLabel: string;
  typeToConfirm?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const headingId = useId();
  const [typed, setTyped] = useState("");

  // Reset the gate each time it opens, so a previous attempt cannot carry over.
  useEffect(() => {
    if (open) setTyped("");
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const ready = !typeToConfirm || typed.trim() === typeToConfirm;

  return (
    <Overlay open={open} onClose={onClose} labelledBy={headingId}>
      <div className="rounded-2xl border border-line bg-surface p-6 shadow-xl">
        <h2 id={headingId} className="text-balance font-display text-2xl">
          {title}
        </h2>

        <div className="mt-3 text-sm leading-relaxed text-subtle">{body}</div>

        {typeToConfirm ? (
          <div className="mt-5">
            <Field
              label={`Type ${typeToConfirm} to confirm`}
              hint="This cannot be undone."
            >
              <TextInput
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                autoComplete="off"
                spellCheck={false}
                placeholder={typeToConfirm}
              />
            </Field>
          </div>
        ) : null}

        <div className="mt-6 flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="button"
            variant={destructive ? "danger" : "primary"}
            disabled={!ready}
            onClick={() => {
              onConfirm();
              onClose();
            }}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Overlay>
  );
}

/**
 * Self-service portfolio editing. Reached from the council page by the person
 * whose card it is, and from their own profile page.
 */
export function ProfileDialog({
  open,
  person,
  onClose,
}: {
  open: boolean;
  person: User;
  onClose: () => void;
}) {
  const headingId = useId();
  const { updateProfile } = useActions();
  const { state } = useDemo();
  const [draft, setDraft] = useState(person);

  // "What I do" only applies to a plain council member; the two officers have
  // titles that already describe the job.
  const showContribution = councilSeat(state, person.id) === "member";

  useEffect(() => {
    if (open) setDraft(person);
  }, [open, person]);

  function save() {
    updateProfile({
      displayName: draft.displayName.trim() || person.displayName,
      pfpUrl: draft.pfpUrl,
      bio: draft.bio?.slice(0, BIO_MAX),
      instagram: draft.instagram?.trim().replace(/^@/, ""),
      facebook: draft.facebook?.trim().replace(/^@/, ""),
      publicEmail: draft.publicEmail?.trim(),
      contribution: draft.contribution?.slice(0, CONTRIBUTION_MAX),
      pronouns: draft.pronouns?.trim().slice(0, PRONOUNS_MAX) ?? "",
      cardColor: draft.cardColor,
      interests: (draft.interests ?? []).slice(0, INTERESTS_MAX),
    });
    onClose();
  }

  const bio = draft.bio ?? "";

  return (
    <Overlay open={open} onClose={onClose} labelledBy={headingId}>
      <div className="max-h-[80vh] overflow-y-auto overscroll-contain rounded-2xl border border-line bg-surface p-6 shadow-xl">
        <h2 id={headingId} className="font-display text-2xl">
          Your card
        </h2>
        <p className="mt-1 text-sm text-subtle">
          This is what everyone sees on the council page and on club rosters.
        </p>

        <div className="mt-6 space-y-5">
          <PhotoUpload
            name={draft.displayName}
            value={draft.pfpUrl}
            onChange={(pfpUrl) => setDraft({ ...draft, pfpUrl })}
          />

          <Field label="Display name">
            <TextInput
              value={draft.displayName}
              maxLength={32}
              onChange={(e) => setDraft({ ...draft, displayName: e.target.value })}
            />
          </Field>

          <Field label="Pronouns" hint="Optional. Shown after your name.">
            <TextInput
              value={draft.pronouns ?? ""}
              maxLength={PRONOUNS_MAX}
              autoComplete="off"
              onChange={(e) => setDraft({ ...draft, pronouns: e.target.value })}
              placeholder="she/her"
            />
          </Field>

          <ColorPicker
            value={draft.cardColor}
            onChange={(cardColor) => setDraft({ ...draft, cardColor })}
          />

          <InterestsInput
            value={draft.interests ?? []}
            onChange={(interests) => setDraft({ ...draft, interests })}
          />

          <Field label="Description" hint={`${bio.length}/${BIO_MAX} characters.`}>
            <TextArea
              rows={3}
              value={bio}
              maxLength={BIO_MAX}
              onChange={(e) => setDraft({ ...draft, bio: e.target.value })}
              placeholder="Senior. Runs the club fair and the clubs budget."
            />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Instagram" hint="Handle only, no @.">
              <TextInput
                value={draft.instagram ?? ""}
                autoComplete="off"
                spellCheck={false}
                onChange={(e) => setDraft({ ...draft, instagram: e.target.value })}
                placeholder="oras.oreos"
              />
            </Field>
            <Field label="Facebook" hint="Handle only.">
              <TextInput
                value={draft.facebook ?? ""}
                autoComplete="off"
                spellCheck={false}
                onChange={(e) => setDraft({ ...draft, facebook: e.target.value })}
                placeholder="rashmin.school"
              />
            </Field>
          </div>

          <Field
            label="Contact email"
            hint="Shown on your card. Not the address you signed in with."
          >
            <TextInput
              type="email"
              value={draft.publicEmail ?? ""}
              autoComplete="off"
              spellCheck={false}
              onChange={(e) => setDraft({ ...draft, publicEmail: e.target.value })}
              placeholder="council.events@northside.edu"
            />
          </Field>

          {showContribution ? (
            <Field
              label="What I do"
              hint={`${(draft.contribution ?? "").length}/${CONTRIBUTION_MAX} characters. Shown on your council card.`}
            >
              <TextInput
                value={draft.contribution ?? ""}
                maxLength={CONTRIBUTION_MAX}
                onChange={(e) => setDraft({ ...draft, contribution: e.target.value })}
                placeholder="Runs the suggestion box and spirit week"
              />
            </Field>
          ) : null}
        </div>

        <div className="mt-6 flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="button" onClick={save}>
            Save card
          </Button>
        </div>
      </div>
    </Overlay>
  );
}

/** Admin-facing account removal, with a typed confirmation. */
export function DeleteAccountDialog({
  open,
  person,
  onClose,
}: {
  open: boolean;
  person: User;
  onClose: () => void;
}) {
  const { state } = useDemo();
  const { deleteAccount } = useActions();

  const posts = state.posts.filter((p) => p.authorId === person.id).length;
  const events = state.events.filter((e) => e.createdBy === person.id).length;
  const clubs = state.clubs.filter(
    (c) => c.presidentId === person.id || c.vpId === person.id,
  ).length;
  const isLast = state.users.length <= 1;

  return (
    <ConfirmDialog
      open={open}
      title={`Delete ${person.displayName}?`}
      confirmLabel="Delete account"
      typeToConfirm={isLast ? undefined : person.displayName}
      onConfirm={() => deleteAccount(person.id)}
      onClose={onClose}
      body={
        isLast ? (
          <p>
            This is the only account left. Add another one first, otherwise
            there would be nobody to sign in as.
          </p>
        ) : (
          <>
            <p>This also removes everything attributed to them:</p>
            <ul className="mt-3 space-y-1">
              <li>
                <span className="tabular-nums text-ink">{posts}</span> post
                {posts === 1 ? "" : "s"}, and every reaction on them
              </li>
              <li>
                <span className="tabular-nums text-ink">{events}</span> event
                {events === 1 ? "" : "s"} they organized, and the signups
              </li>
              <li>Their place on every club roster and the council</li>
            </ul>
            {clubs > 0 ? (
              <p className="mt-3">
                <span className="tabular-nums text-ink">{clubs}</span> club
                {clubs === 1 ? "" : "s"} they run will stay, with the seat left
                vacant.
              </p>
            ) : null}
          </>
        )
      }
    />
  );
}

/** Eight fixed accents. The database refuses anything else (0029). */
function ColorPicker({
  value,
  onChange,
}: {
  value: CardColor | undefined;
  onChange: (value: CardColor | undefined) => void;
}) {
  const keys = Object.keys(CARD_COLORS) as CardColor[];
  return (
    <fieldset>
      <legend className="mb-2 block text-sm font-medium">Card colour</legend>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => onChange(undefined)}
          aria-pressed={value === undefined}
          className={`h-8 rounded-full border px-3 text-xs transition-colors ${
            value === undefined ? "border-ink text-ink" : "border-line text-subtle hover:border-ink"
          }`}
        >
          None
        </button>
        {keys.map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => onChange(key)}
            aria-label={key}
            aria-pressed={value === key}
            title={key}
            className={`h-8 w-8 rounded-full transition-shadow ${
              value === key ? "ring-2 ring-ink ring-offset-2 ring-offset-[var(--color-surface)]" : ""
            }`}
            style={{ background: cardColorValue(key) }}
          />
        ))}
      </div>
    </fieldset>
  );
}

/** Up to five short tags. Enter or comma adds one; × removes it. */
function InterestsInput({
  value,
  onChange,
}: {
  value: string[];
  onChange: (value: string[]) => void;
}) {
  const [text, setText] = useState("");
  const full = value.length >= INTERESTS_MAX;

  function add(raw: string = text) {
    const tag = raw.trim().replace(/,$/, "").slice(0, INTEREST_LEN_MAX);
    if (!tag || full) return;
    if (value.some((v) => v.toLowerCase() === tag.toLowerCase())) {
      setText("");
      return;
    }
    onChange([...value, tag]);
    setText("");
  }

  return (
    <Field
      label="Interests"
      hint={full ? `That's the maximum of ${INTERESTS_MAX}.` : `Up to ${INTERESTS_MAX}. Press Enter to add.`}
    >
      <div>
        {value.length > 0 ? (
          <ul className="mb-2 flex flex-wrap gap-1.5">
            {value.map((tag) => (
              <li
                key={tag}
                className="inline-flex items-center gap-1 rounded-full border border-line bg-paper py-0.5 pl-2.5 pr-1 text-xs"
              >
                {tag}
                <button
                  type="button"
                  aria-label={`Remove ${tag}`}
                  onClick={() => onChange(value.filter((v) => v !== tag))}
                  className="grid h-5 w-5 place-items-center rounded-full text-subtle hover:bg-down-soft hover:text-down"
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        <TextInput
          value={text}
          maxLength={INTEREST_LEN_MAX + 1}
          disabled={full}
          autoComplete="off"
          placeholder={full ? "" : "Robotics, debate, photography…"}
          onChange={(e) => {
            const next = e.target.value;
            if (next.endsWith(",")) add(next);
            else setText(next);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            } else if (e.key === "Backspace" && text === "" && value.length > 0) {
              onChange(value.slice(0, -1));
            }
          }}
          onBlur={() => add()}
        />
      </div>
    </Field>
  );
}
