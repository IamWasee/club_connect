"use client";

import { useEffect, useState } from "react";
import { FunnelSimpleIcon } from "@phosphor-icons/react";

import { Overlay } from "@/components/Motion";
import { Button, Card } from "@/components/ui";

/**
 * The directory's filter, behind a button rather than spread across the page.
 *
 * Two lists of chips — the classes that exist and the sections that exist —
 * and nothing takes effect until Apply. That is the point of a panel over
 * inline chips: picking a class and then a section is one decision, and a list
 * that reshuffles after each tap makes the second choice harder than the first.
 *
 * Cancel throws the draft away, so opening the panel to look is free.
 */
export type DirectoryFilters = { grades: number[]; sections: string[] };

export function DirectoryFilter({
  classes,
  sections,
  value,
  onApply,
}: {
  classes: number[];
  sections: string[];
  value: DirectoryFilters;
  onApply: (next: DirectoryFilters) => void;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<DirectoryFilters>(value);

  // Opening always starts from what is actually applied, never from an
  // abandoned draft left behind by a previous Cancel.
  useEffect(() => {
    if (open) setDraft(value);
  }, [open, value]);

  const applied = value.grades.length + value.sections.length;

  const toggle = <T,>(list: T[], entry: T) =>
    list.includes(entry) ? list.filter((item) => item !== entry) : [...list, entry];

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={
          applied === 0 ? "Filter the directory" : `Filter the directory, ${applied} applied`
        }
        className={`inline-flex h-11 shrink-0 items-center gap-2 rounded-sm border px-3 text-sm font-semibold transition-colors duration-[var(--dur-1)] ${
          applied > 0
            ? "border-transparent bg-brand-soft text-brand"
            : "border-line-strong hover:bg-surface-hi"
        }`}
      >
        <FunnelSimpleIcon size={17} weight={applied > 0 ? "fill" : "regular"} aria-hidden="true" />
        Filter
        {applied > 0 ? (
          <span className="rounded-full bg-brand px-1.5 font-mono text-xs text-on-brand">
            {applied}
          </span>
        ) : null}
      </button>

      <Overlay open={open} onClose={() => setOpen(false)} labelledBy="directory-filter-heading">
        <Card className="w-full space-y-6">
          <div>
            <h2 id="directory-filter-heading" className="text-d4">
              Filter the directory
            </h2>
            <p className="mt-1.5 text-sm text-subtle">
              Pick as many as you like. Nothing changes until you apply.
            </p>
          </div>

          <Group
            title="Class"
            empty="Nobody has saved a class yet."
            options={classes.map((grade) => ({
              key: String(grade),
              label: `Class ${grade}`,
              active: draft.grades.includes(grade),
              onToggle: () => setDraft((d) => ({ ...d, grades: toggle(d.grades, grade) })),
            }))}
          />

          {/* Only classes 9 and 10 are sectioned, so this list is empty at a
              school where only 11 and 12 have filled anything in. */}
          <Group
            title="Section"
            empty="No sections yet — classes 11 and 12 are not split into any."
            options={sections.map((section) => ({
              key: section,
              label: `Section ${section}`,
              active: draft.sections.includes(section),
              onToggle: () =>
                setDraft((d) => ({ ...d, sections: toggle(d.sections, section) })),
            }))}
          />

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
            <button
              type="button"
              onClick={() => setDraft({ grades: [], sections: [] })}
              disabled={draft.grades.length + draft.sections.length === 0}
              className="text-sm text-subtle underline underline-offset-2 hover:text-ink disabled:opacity-40 disabled:no-underline"
            >
              Clear all
            </button>

            <div className="flex gap-2">
              <Button variant="ghost" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button
                onClick={() => {
                  onApply(draft);
                  setOpen(false);
                }}
              >
                Apply
              </Button>
            </div>
          </div>
        </Card>
      </Overlay>
    </>
  );
}

function Group({
  title,
  empty,
  options,
}: {
  title: string;
  empty: string;
  options: Array<{ key: string; label: string; active: boolean; onToggle: () => void }>;
}) {
  return (
    <fieldset>
      <legend className="mb-2.5 text-label uppercase text-subtle">{title}</legend>
      {options.length === 0 ? (
        <p className="text-sm text-subtle">{empty}</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {options.map((option) => (
            <button
              key={option.key}
              type="button"
              aria-pressed={option.active}
              onClick={option.onToggle}
              className={`inline-flex h-9 items-center rounded-full border px-3.5 text-sm transition-colors duration-[var(--dur-2)] ${
                option.active
                  ? "border-transparent bg-ink font-semibold text-canvas"
                  : "border-line-strong font-medium text-subtle hover:text-ink"
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      )}
    </fieldset>
  );
}
