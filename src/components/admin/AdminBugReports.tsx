"use client";

import { useCallback, useEffect, useState } from "react";

import { Button, EmptyState, relativeDay } from "@/components/ui";
import { useDemo } from "@/demo/store";
import { db, type BugReportRow } from "@/lib/db";

/** What people sent with "Report a bug" (0025). Only admins can read these. */
export function AdminBugReports() {
  const { state } = useDemo();
  const [reports, setReports] = useState<BugReportRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setReports(await db.bugReports());
      setError(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load reports.");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function resolve(id: string) {
    setReports((list) => list?.filter((r) => r.id !== id) ?? list);
    try {
      await db.deleteBugReport(id);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not remove that report.");
      void load();
    }
  }

  const nameOf = (id: string | null) =>
    state.users.find((u) => u.id === id)?.displayName ?? "Someone";

  if (error) return <p role="alert" className="text-sm text-down">{error}</p>;
  if (!reports) return <p className="text-sm text-subtle">Loading…</p>;
  if (reports.length === 0) {
    return <EmptyState title="No bug reports.">When someone reports a problem it lands here.</EmptyState>;
  }

  return (
    <ul className="space-y-3">
      {reports.map((report) => (
        <li key={report.id} className="rounded-lg border border-line bg-surface p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs text-subtle">
            <span>
              <span className="font-medium text-ink">{nameOf(report.reporter_id)}</span> on{" "}
              <span className="font-mono">{report.page}</span>
            </span>
            <span>{relativeDay(report.created_at)}</span>
          </div>
          <p className="mt-2 whitespace-pre-wrap text-sm">{report.message}</p>
          {report.user_agent ? (
            <p className="mt-2 truncate font-mono text-[11px] text-subtle" title={report.user_agent}>
              {report.user_agent}
            </p>
          ) : null}
          <div className="mt-3 flex justify-end">
            <Button size="sm" variant="secondary" onClick={() => void resolve(report.id)}>
              Mark as fixed
            </Button>
          </div>
        </li>
      ))}
    </ul>
  );
}
