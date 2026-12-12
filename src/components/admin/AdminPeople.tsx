"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import { ConfirmDialog } from "@/components/Dialogs";
import { Badge, Button, Card, Field, TextInput, relativeDay } from "@/components/ui";
import { useActions, useDemo } from "@/demo/store";
import { db, type AdminPerson } from "@/lib/db";
import type { Role } from "@/demo/types";

const ROLE_LABEL: Record<AdminPerson["role"], string> = {
  student: "Student",
  council: "Council",
  admin: "Admin",
  school_admin: "School admin",
};

/**
 * The approved list. Adding someone gives back a one-time sign-up code: the
 * person enters it with their email the first time, and the database refuses a
 * sign-up without it (0026). That code is the verification step — email
 * confirmation is off because the built-in mailer only reaches the project team.
 */
export function AdminPeople() {
  const { me, refresh } = useDemo();
  const { setRole } = useActions();
  const fullAdmin = me.role === "admin";

  const [people, setPeople] = useState<AdminPerson[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setNewRole] = useState<AdminPerson["role"]>("student");
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  const [issued, setIssued] = useState<{ name: string; email: string; code: string } | null>(null);
  const [removing, setRemoving] = useState<AdminPerson | null>(null);

  const load = useCallback(async () => {
    try {
      setPeople(await db.adminPeople());
      setLoadError(null);
    } catch (cause) {
      setLoadError(cause instanceof Error ? cause.message : "Could not load people.");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function add(event: React.FormEvent) {
    event.preventDefault();
    if (adding) return;
    setAdding(true);
    setAddError(null);
    try {
      const code = await db.adminAddPerson(email.trim(), name.trim(), role);
      setIssued({ name: name.trim(), email: email.trim().toLowerCase(), code });
      setName("");
      setEmail("");
      setNewRole("student");
      await Promise.all([load(), refresh()]);
    } catch (cause) {
      setAddError(cause instanceof Error ? cause.message : "Could not add them.");
    } finally {
      setAdding(false);
    }
  }

  async function newCode(person: AdminPerson) {
    try {
      const code = await db.adminNewCode(person.id);
      setIssued({ name: person.display_name, email: person.email, code });
      await load();
    } catch (cause) {
      setLoadError(cause instanceof Error ? cause.message : "Could not make a new code.");
    }
  }

  async function remove(person: AdminPerson) {
    try {
      await db.deleteUser(person.id);
      await Promise.all([load(), refresh()]);
    } catch (cause) {
      setLoadError(cause instanceof Error ? cause.message : "Could not remove them.");
    }
  }

  async function changeRole(person: AdminPerson, next: AdminPerson["role"]) {
    setRole(person.id, next as Role);
    setPeople((list) => list?.map((p) => (p.id === person.id ? { ...p, role: next } : p)) ?? list);
  }

  const shown = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!people) return [];
    if (!needle) return people;
    return people.filter(
      (p) => p.display_name.toLowerCase().includes(needle) || p.email.toLowerCase().includes(needle),
    );
  }, [people, query]);

  const waiting = people?.filter((p) => !p.registered).length ?? 0;

  return (
    <div className="space-y-6">
      <Card>
        <h2 className="text-d4">Add someone</h2>
        <p className="mt-1 text-sm text-subtle">
          They&apos;ll get a one-time code to sign up with. Nobody can create an account for an
          address that isn&apos;t here.
        </p>
        <form onSubmit={add} className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto_auto] sm:items-end">
          <Field label="Name">
            <TextInput value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required />
          </Field>
          <Field label="School email">
            <TextInput
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              maxLength={254}
              required
            />
          </Field>
          <Field label="Role">
            <select
              value={role}
              onChange={(e) => setNewRole(e.target.value as AdminPerson["role"])}
              className="h-11 rounded-sm border border-line bg-surface px-3 text-sm"
            >
              <option value="student">Student</option>
              <option value="council">Council</option>
              {fullAdmin ? <option value="school_admin">School admin</option> : null}
              {fullAdmin ? <option value="admin">Admin</option> : null}
            </select>
          </Field>
          <Button type="submit" disabled={adding || !name.trim() || !email.trim()}>
            {adding ? "Adding…" : "Add"}
          </Button>
        </form>
        {addError ? (
          <p role="alert" className="mt-3 text-sm text-down">
            {addError}
          </p>
        ) : null}
        {issued ? (
          <div role="status" className="mt-4 rounded-md border border-line bg-surface-hi p-4">
            <p className="text-sm">
              Give <strong>{issued.name}</strong> this code. They choose &ldquo;First time
              here?&rdquo; and sign up with <span className="font-mono">{issued.email}</span>.
            </p>
            <div className="mt-3 flex items-center gap-3">
              <span className="font-mono text-2xl tracking-[0.25em]">{issued.code}</span>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => void navigator.clipboard?.writeText(issued.code)}
              >
                Copy
              </Button>
            </div>
            <p className="mt-2 text-xs text-subtle">It works once and stops working after they sign up.</p>
          </div>
        ) : null}
      </Card>

      <section>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[11px] font-medium uppercase tracking-[0.18em] text-subtle">
            Everyone ({people?.length ?? "…"}){waiting ? ` · ${waiting} not signed up` : ""}
          </h2>
          <TextInput
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name or email"
            aria-label="Search people"
            className="max-w-xs"
          />
        </div>

        {loadError ? (
          <p role="alert" className="mb-3 text-sm text-down">
            {loadError}
          </p>
        ) : null}

        <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">
          {shown.map((person) => {
            const self = person.id === me.id;
            return (
              <li key={person.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">
                    {person.display_name}
                    {self ? <span className="text-subtle"> (you)</span> : null}
                  </p>
                  <p className="truncate font-mono text-xs text-subtle">{person.email}</p>
                </div>

                {person.registered ? (
                  <span className="text-xs text-subtle">
                    {person.last_sign_in_at ? `Seen ${relativeDay(person.last_sign_in_at)}` : "Signed up"}
                  </span>
                ) : (
                  <Badge tone="neutral">
                    Not signed up{person.signup_code ? ` · ${person.signup_code}` : " · no code"}
                  </Badge>
                )}

                {fullAdmin && !self ? (
                  <select
                    value={person.role}
                    onChange={(e) => void changeRole(person, e.target.value as AdminPerson["role"])}
                    aria-label={`Role for ${person.display_name}`}
                    className="h-8 rounded-sm border border-line bg-surface px-2 text-xs"
                  >
                    {Object.entries(ROLE_LABEL).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                ) : (
                  <Badge tone="outline">{ROLE_LABEL[person.role]}</Badge>
                )}

                {!person.registered ? (
                  <div className="flex gap-1.5">
                    <Button size="sm" variant="secondary" onClick={() => void newCode(person)}>
                      New code
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setRemoving(person)}>
                      Remove
                    </Button>
                  </div>
                ) : null}
              </li>
            );
          })}
          {people && shown.length === 0 ? (
            <li className="px-4 py-6 text-center text-sm text-subtle">Nobody matches that.</li>
          ) : null}
        </ul>
      </section>

      <ConfirmDialog
        open={removing !== null}
        title={`Take ${removing?.display_name ?? "them"} off the list?`}
        body="They haven't signed up, so nothing of theirs is lost. Their code stops working."
        confirmLabel="Remove"
        onConfirm={() => {
          if (removing) void remove(removing);
          setRemoving(null);
        }}
        onClose={() => setRemoving(null)}
      />
    </div>
  );
}
