"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  AddressBookIcon,
  CalendarBlankIcon,
  CertificateIcon,
  LockSimpleIcon,
  MegaphoneSimpleIcon,
  ShieldCheckIcon,
  UsersThreeIcon,
} from "@phosphor-icons/react";

import { Avatar } from "@/components/Avatar";
import { useActions, useDemo } from "@/demo/store";
import { canSeeDirectory, pendingInvites, ROLE_LABELS } from "@/demo/selectors";
import type { Role, User } from "@/demo/types";
import { getSupabase } from "@/lib/supabase";
import { BugReport } from "@/components/BugReport";
import { ThemeToggle } from "@/components/ThemeToggle";

/**
 * The right rail.
 *
 * From `md` up: a floating rounded card on the RIGHT, vertically centred.
 * There is no top bar on any screen at any width. Icon-only at 72px — the
 * destination names live in tooltips and in screen-reader text, which is what
 * lets the rail sit in the margin instead of eating a column of the page.
 *
 * Restricted destinations are shown with a lock rather than hidden: the
 * permission model is legible, and a student can see that the directory exists
 * and is not for them.
 */
const DESTINATIONS = [
  { href: "/", label: "The Board", Icon: MegaphoneSimpleIcon },
  { href: "/clubs", label: "Clubs", Icon: UsersThreeIcon },
  { href: "/events", label: "Events", Icon: CalendarBlankIcon },
  { href: "/council", label: "Council", Icon: CertificateIcon },
  { href: "/directory", label: "Directory", Icon: AddressBookIcon, council: true },
] as const;

export function Sidebar() {
  const { state, me } = useDemo();
  const pathname = usePathname();
  const invites = pendingInvites(state, me.id).length;
  const maySeeDirectory = canSeeDirectory(state, me);
  const adminWaiting =
    state.posts.filter((p) => p.status === "pending").length +
    state.clubMembers.filter((m) => m.status === "requested").length;

  return (
    <>
      {me.role === "admin" ? <PermissionsBubble users={state.users} /> : null}
      <nav
        aria-label="Sections"
        className="fixed right-4 top-1/2 z-60 hidden w-[var(--nav-rail-w)] -translate-y-1/2 justify-items-center gap-2 rounded-xl border border-line bg-surface/[0.78] p-2.5 shadow-e2 backdrop-blur-chrome md:grid"
      >
      {DESTINATIONS.map(({ href, label, Icon, ...rest }) => {
        const locked = "council" in rest && !maySeeDirectory;
        const active = href === "/" ? pathname === "/" : pathname.startsWith(href);

        const body = (
          <>
            <Icon size={22} weight={active ? "fill" : "regular"} aria-hidden="true" />
            {locked ? (
              <LockSimpleIcon
                size={10}
                weight="fill"
                aria-hidden="true"
                className="absolute bottom-1.5 right-1.5"
              />
            ) : null}
            <span className="sr-only">
              {label}
              {locked ? " (council only)" : ""}
            </span>
          </>
        );

        const shape = `group relative grid h-11 w-11 place-items-center rounded-sm transition-colors duration-[var(--dur-1)] ease-[var(--ease-standard)] ${
          active
            ? "bg-brand-soft text-brand"
            : locked
              ? "text-subtle/60"
              : "text-subtle hover:bg-surface-hi hover:text-ink"
        }`;

        return (
          <RailTip key={href} label={locked ? `${label} — council only` : label}>
            {locked ? (
              <span aria-disabled="true" className={shape}>
                {body}
              </span>
            ) : (
              <Link href={href} aria-current={active ? "page" : undefined} className={shape}>
                {body}
              </Link>
            )}
          </RailTip>
        );
      })}

      {me.role === "admin" || me.role === "school_admin" ? (
        <RailTip label="Admin console">
          <Link
            href="/admin"
            aria-current={pathname.startsWith("/admin") ? "page" : undefined}
            className={`relative grid h-11 w-11 place-items-center rounded-sm transition-colors duration-[var(--dur-1)] ${
              pathname.startsWith("/admin")
                ? "bg-brand-soft text-brand"
                : "text-subtle hover:bg-surface-hi hover:text-ink"
            }`}
          >
            <ShieldCheckIcon
              size={22}
              weight={pathname.startsWith("/admin") ? "fill" : "regular"}
              aria-hidden="true"
            />
            {adminWaiting > 0 ? (
              <span className="absolute right-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-brand px-1 font-mono text-[10px] font-semibold text-on-brand">
                {adminWaiting}
              </span>
            ) : null}
            <span className="sr-only">Admin console</span>
          </Link>
        </RailTip>
      ) : null}

      <span aria-hidden="true" className="my-0.5 h-px w-3/5 bg-line" />

      <RailTip label="Your profile">
        <Link
          href="/profile"
          aria-current={pathname === "/profile" ? "page" : undefined}
          className={`relative grid h-11 w-11 place-items-center rounded-sm transition-colors duration-[var(--dur-1)] ${
            pathname === "/profile" ? "bg-brand-soft" : "hover:bg-surface-hi"
          }`}
        >
          <Avatar identity={me} size="sm" />
          {invites > 0 ? (
            <span className="absolute right-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-brand px-1 font-mono text-[10px] font-semibold text-on-brand">
              {invites}
            </span>
          ) : null}
          <span className="sr-only">Your profile</span>
        </Link>
      </RailTip>

      <RailTip label="Appearance">
        <ThemeToggle variant="rail" />
      </RailTip>

      <RailTip label="Report a bug">
        <BugReport variant="rail" />
      </RailTip>

      <AccountSwitcher compact />
      </nav>
    </>
  );
}

function PermissionsBubble({ users }: { users: User[] }) {
  const { setRole } = useActions();
  const [open, setOpen] = useState(false);
  const selectableRoles: Role[] = ["student", "council", "school_admin"];

  return (
    <div className="fixed right-4 top-4 z-60">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-label="Manage permissions"
        className="flex items-center gap-2 rounded-full border border-line bg-surface/[0.9] px-3 py-2 text-xs font-semibold text-ink shadow-e2 backdrop-blur-chrome transition-colors hover:bg-surface-hi"
      >
        <ShieldCheckIcon size={16} aria-hidden="true" />
        Permissions
      </button>
      {open ? (
        <div className="absolute right-0 mt-2 w-80 rounded-xl border border-line bg-surface p-4 shadow-e2">
          <div className="mb-3">
            <h2 className="font-display text-lg">Manage permissions</h2>
            <p className="mt-1 text-xs text-subtle">
              Admin is database-only. Assign the other roles here.
            </p>
          </div>
          <div className="max-h-[min(60vh,28rem)] space-y-3 overflow-y-auto">
            {users.map((user) => (
              <div key={user.id} className="flex items-center gap-3">
                <Avatar identity={user} size="xs" />
                <span className="min-w-0 flex-1 truncate text-sm">{user.displayName}</span>
                {user.role === "admin" ? (
                  <span className="text-xs font-medium text-subtle">Admin</span>
                ) : (
                  <select
                    value={user.role}
                    aria-label={`Role for ${user.displayName}`}
                    onChange={(event) => setRole(user.id, event.target.value as Role)}
                    className="max-w-36 rounded-lg border border-line bg-canvas px-2 py-1.5 text-xs text-ink focus:border-brand focus:outline-none"
                  >
                    {selectableRoles.map((role) => (
                      <option key={role} value={role}>
                        {ROLE_LABELS[role]}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

/** Hover/focus label for an icon-only target. Left side, so it never leaves the viewport. */
function RailTip({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <span className="group relative grid place-items-center">
      {children}
      <span
        role="tooltip"
        className="pointer-events-none absolute right-full top-1/2 mr-2 -translate-y-1/2 whitespace-nowrap rounded-xs border border-line bg-surface px-2 py-1 text-xs text-ink opacity-0 shadow-e2 transition-opacity duration-[var(--dur-2)] group-hover:opacity-100 group-focus-within:opacity-100"
      >
        {label}
      </span>
    </span>
  );
}

export function AccountSwitcher({ compact = false }: { compact?: boolean }) {
  const { me } = useDemo();

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => void getSupabase()?.auth.signOut()}
        aria-label={`Sign out ${me.displayName}`}
        className={`flex items-center gap-2 rounded-sm text-xs font-medium text-subtle transition-colors duration-[var(--dur-1)] hover:bg-surface-hi hover:text-ink ${
          compact ? "h-8 w-11 justify-center" : "w-full px-3 py-2"
        }`}
      >
        <span aria-hidden="true">↪</span>
        {compact ? null : (
          <>
            Sign out <span className="truncate text-ink">{me.displayName.split(" ")[0]}</span>
          </>
        )}
      </button>
    </div>
  );
}

/** Connection state, shown inline at the top of the content column. */
export function StatusBanners() {
  const { mode, error, dismissError } = useDemo();

  if (mode === "backend" && !error) return null;

  return (
    <div className="mb-6 space-y-2">
      {mode === "local" ? (
        <p className="rounded-[10px] border border-line bg-brand-soft/60 px-4 py-2 text-center text-[11px] text-subtle">
          On this browser only. Add your Supabase keys to share across devices.
        </p>
      ) : null}

      {error ? (
        <p
          role="alert"
          className="flex items-center justify-center gap-3 rounded-[10px] border border-down/30 bg-down-soft px-4 py-2 text-center text-[11px] text-ink"
        >
          <span>Backend problem: {error}</span>
          <button
            type="button"
            onClick={dismissError}
            className="rounded-full px-2 py-0.5 font-medium underline underline-offset-2"
          >
            Dismiss
          </button>
        </p>
      ) : null}
    </div>
  );
}
