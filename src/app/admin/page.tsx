"use client";

import { useState } from "react";

import { AdminApprovals } from "@/components/admin/AdminApprovals";
import { AdminBugReports } from "@/components/admin/AdminBugReports";
import { AdminPeople } from "@/components/admin/AdminPeople";
import { PageHead } from "@/components/Poster";
import { EmptyState } from "@/components/ui";
import { useDemo } from "@/demo/store";

type Tab = "people" | "approvals" | "bugs";

/**
 * The admin console: who can sign up, what is waiting for approval, and what
 * people have reported as broken. Every action here is also enforced by the
 * database (0024–0026); hiding the page from non-admins is only courtesy.
 */
export default function AdminPage() {
  const { state, me } = useDemo();
  const [tab, setTab] = useState<Tab>("people");

  if (me.role !== "admin" && me.role !== "school_admin") {
    return (
      <EmptyState title="Admins only.">This page is for the school&apos;s administrators.</EmptyState>
    );
  }

  const waiting =
    state.posts.filter((p) => p.status === "pending").length +
    state.clubMembers.filter((m) => m.status === "requested").length;

  const tabs: Array<{ id: Tab; label: string; count?: number }> = [
    { id: "people", label: "People" },
    { id: "approvals", label: "Approvals", count: waiting },
    { id: "bugs", label: "Bug reports" },
  ];

  return (
    <>
      <PageHead
        label="Admin"
        title="Console"
        lede="Add people and hand out sign-up codes, clear what's waiting for approval, and read bug reports."
      />

      <div
        role="tablist"
        aria-label="Console sections"
        className="mb-6 flex max-w-full gap-1 overflow-x-auto rounded-full border border-line bg-paper p-1 [scrollbar-width:none]"
      >
        {tabs.map(({ id, label, count }) => {
          const selected = id === tab;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setTab(id)}
              className={`inline-flex min-h-[2.375rem] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-4 text-sm transition-colors duration-[var(--dur-2)] ${
                selected ? "bg-surface font-semibold text-ink shadow-e1" : "font-medium text-subtle hover:text-ink"
              }`}
            >
              {label}
              {count ? (
                <span className="rounded-xs bg-brand-soft px-1.5 font-mono text-xs text-brand">{count}</span>
              ) : null}
            </button>
          );
        })}
      </div>

      <div role="tabpanel">
        {tab === "people" ? <AdminPeople /> : null}
        {tab === "approvals" ? <AdminApprovals /> : null}
        {tab === "bugs" ? <AdminBugReports /> : null}
      </div>
    </>
  );
}
