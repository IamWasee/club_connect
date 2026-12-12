"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  AddressBookIcon,
  CalendarBlankIcon,
  CertificateIcon,
  LockSimpleIcon,
  MegaphoneSimpleIcon,
  UserIcon,
  UsersThreeIcon,
} from "@phosphor-icons/react";

import { Avatar } from "@/components/Avatar";
import { useDemo } from "@/demo/store";
import { canSeeDirectory, pendingInvites } from "@/demo/selectors";

/**
 * Phone navigation. Below `md`, and it is the whole of the chrome — there is
 * no top bar on any screen at any width.
 *
 * Icon *and* word, always: a wordless tab bar is not legible standing on a
 * bus. Sits above the iOS home indicator via the safe-area inset.
 */
const TABS = [
  { href: "/", label: "Board", Icon: MegaphoneSimpleIcon },
  { href: "/clubs", label: "Clubs", Icon: UsersThreeIcon },
  { href: "/events", label: "Events", Icon: CalendarBlankIcon },
  { href: "/council", label: "Council", Icon: CertificateIcon },
] as const;

export function BottomNav() {
  const { state, me } = useDemo();
  const pathname = usePathname();

  const maySeeDirectory = canSeeDirectory(state, me);
  const invites = pendingInvites(state, me.id).length;
  const onProfile = pathname === "/profile";

  return (
    <nav
      aria-label="Sections"
      className="fixed inset-x-0 bottom-0 z-60 flex items-stretch border-t border-line bg-surface/[0.86] backdrop-blur-chrome md:hidden"
      style={{ paddingBottom: "var(--safe-bottom)" }}
    >
      {TABS.map(({ href, label, Icon }) => {
        const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`grid flex-1 content-center justify-items-center gap-0.5 py-1.5 transition-colors duration-[var(--dur-1)] ${
              active ? "text-brand" : "text-subtle"
            }`}
            style={{ minHeight: "var(--bottom-tabs-h)" }}
          >
            <Icon size={21} weight={active ? "fill" : "regular"} aria-hidden="true" />
            <span className={`text-[0.6875rem] ${active ? "font-semibold" : "font-medium"}`}>
              {label}
            </span>
          </Link>
        );
      })}

      {/* Restricted destinations are shown with a lock rather than hidden, so
          the permission model stays legible from the phone too. */}
      {maySeeDirectory ? (
        <Link
          href="/directory"
          aria-current={pathname.startsWith("/directory") ? "page" : undefined}
          className={`grid flex-1 content-center justify-items-center gap-0.5 py-1.5 transition-colors duration-[var(--dur-1)] ${
            pathname.startsWith("/directory") ? "text-brand" : "text-subtle"
          }`}
          style={{ minHeight: "var(--bottom-tabs-h)" }}
        >
          <AddressBookIcon
            size={21}
            weight={pathname.startsWith("/directory") ? "fill" : "regular"}
            aria-hidden="true"
          />
          <span className="text-[0.6875rem] font-medium">Students</span>
        </Link>
      ) : (
        <span
          aria-disabled="true"
          className="relative grid flex-1 content-center justify-items-center gap-0.5 py-1.5 text-subtle/60"
          style={{ minHeight: "var(--bottom-tabs-h)" }}
        >
          <AddressBookIcon size={21} aria-hidden="true" />
          <LockSimpleIcon
            size={9}
            weight="fill"
            aria-hidden="true"
            className="absolute left-1/2 top-3 ml-1.5"
          />
          <span className="text-[0.6875rem] font-medium">Students</span>
          <span className="sr-only">Directory (council only)</span>
        </span>
      )}

      <Link
        href="/profile"
        aria-current={onProfile ? "page" : undefined}
        className={`grid flex-1 content-center justify-items-center gap-0.5 py-1.5 transition-colors duration-[var(--dur-1)] ${
          onProfile ? "text-brand" : "text-subtle"
        }`}
        style={{ minHeight: "var(--bottom-tabs-h)" }}
      >
        <span className="relative">
          {me.pfpUrl ? (
            <Avatar identity={me} size="xs" />
          ) : (
            <UserIcon size={21} weight={onProfile ? "fill" : "regular"} aria-hidden="true" />
          )}
          {invites > 0 ? (
            <span className="absolute -right-1.5 -top-1 grid h-3.5 min-w-3.5 place-items-center rounded-full bg-brand px-1 font-mono text-[9px] font-semibold text-on-brand">
              {invites}
            </span>
          ) : null}
        </span>
        <span className={`text-[0.6875rem] ${onProfile ? "font-semibold" : "font-medium"}`}>
          You
        </span>
      </Link>
    </nav>
  );
}
