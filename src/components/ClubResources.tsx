"use client";

import { useState } from "react";

import { Button, EmptyState, Field, TextInput } from "@/components/ui";
import { useActions, useDemo } from "@/demo/store";
import { clubResources } from "@/demo/board";
import { accentFor } from "@/demo/initial";
import type { Club, ResourceKind } from "@/demo/types";

/**
 * The club's shelf: handbooks, rules, templates, links.
 *
 * The thing a club actually needs a page for, past the feed. Officers add and
 * remove; everyone else reads. Links open in a new tab with `noreferrer`, and
 * only http(s) is accepted — a `javascript:` href pasted in here would run on
 * every member's page.
 */
const KINDS: Array<{ value: ResourceKind; label: string }> = [
  { value: "link", label: "Link" },
  { value: "doc", label: "Document" },
  { value: "sheet", label: "Spreadsheet" },
  { value: "folder", label: "Folder" },
];

const GLYPHS: Record<ResourceKind, string> = {
  link: "↗",
  doc: "▤",
  sheet: "▦",
  folder: "▣",
};

function safeHref(url: string | null): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url.includes("://") ? url : `https://${url}`);
    return parsed.protocol === "http:" || parsed.protocol === "https:" ? parsed.href : null;
  } catch {
    return null;
  }
}

export function ClubResources({
  club,
  canManage,
  canRemove,
}: {
  club: Club;
  /** Officers add resources. */
  canManage: boolean;
  /** Only admins remove them (0024). */
  canRemove: boolean;
}) {
  const { state } = useDemo();
  const { addResource, deleteResource } = useActions();
  const items = clubResources(state, club.id);

  const [label, setLabel] = useState("");
  const [url, setUrl] = useState("");
  const [kind, setKind] = useState<ResourceKind>("link");
  const [adding, setAdding] = useState(false);

  const ready = label.trim().length > 0;

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!ready) return;
    addResource(club.id, { label: label.trim().slice(0, 80), url: url.trim() || null, kind });
    setLabel("");
    setUrl("");
    setKind("link");
    setAdding(false);
  }

  return (
    <div className="space-y-6">
      {items.length === 0 ? (
        <EmptyState
          title="Nothing on the shelf yet."
          action={canManage ? <Button onClick={() => setAdding(true)}>Add a resource</Button> : null}
        >
          {canManage
            ? "Put the handbook, the rules, the templates and the useful links here so members stop asking for them."
            : "The club's officers keep handbooks, templates and links here."}
        </EmptyState>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface/70">
          {items.map((resource) => {
            const href = safeHref(resource.url);
            return (
              <li key={resource.id} className="group flex items-center gap-3 px-4 py-3">
                <span
                  aria-hidden="true"
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-sm"
                  style={{
                    background: `color-mix(in oklch, ${club.themeColor} 12%, transparent)`,
                    color: accentFor(club),
                  }}
                >
                  {GLYPHS[resource.kind]}
                </span>

                {href ? (
                  <a
                    href={href}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="min-w-0 flex-1 truncate text-sm font-medium hover:underline"
                  >
                    {resource.label}
                  </a>
                ) : (
                  <span className="min-w-0 flex-1 truncate text-sm font-medium">
                    {resource.label}
                  </span>
                )}

                {canRemove ? (
                  <button
                    type="button"
                    onClick={() => deleteResource(resource.id)}
                    className="shrink-0 rounded-full px-2 py-1 text-xs text-subtle transition-colors hover:bg-down-soft hover:text-down"
                  >
                    Remove
                  </button>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      {canManage && !adding && items.length > 0 ? (
        <Button variant="ghost" onClick={() => setAdding(true)}>
          Add a resource
        </Button>
      ) : null}

      {canManage && adding ? (
        <form
          onSubmit={submit}
          className="space-y-4 rounded-2xl border border-line bg-surface/80 p-5"
        >
          <Field label="What is it">
            <TextInput
              autoFocus
              value={label}
              maxLength={80}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Tournament rules"
            />
          </Field>

          <Field label="Link" hint="Optional. Anything that is not a web address is ignored.">
            <TextInput
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://…"
            />
          </Field>

          <div>
            <span className="mb-2 block text-sm font-medium">Kind</span>
            <div className="flex flex-wrap gap-2">
              {KINDS.map((choice) => (
                <button
                  key={choice.value}
                  type="button"
                  onClick={() => setKind(choice.value)}
                  className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                    kind === choice.value
                      ? "border-ink bg-ink text-paper"
                      : "border-line text-subtle hover:border-ink"
                  }`}
                >
                  {choice.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setAdding(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={!ready}>
              Add
            </Button>
          </div>
        </form>
      ) : null}
    </div>
  );
}
