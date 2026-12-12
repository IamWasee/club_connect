"use client";

import { usePathname } from "next/navigation";

import { BottomNav } from "@/components/BottomNav";
import { Sidebar, StatusBanners } from "@/components/Sidebar";
import { DemoProvider } from "@/demo/store";

/**
 * The app's chrome, and the one route that must live outside it.
 *
 * `/reset-password` is reached from a link in an email. The token arrives in
 * the URL fragment and is exchanged for a session a tick after mount, so a
 * route gated on "are we signed in yet" would show the sign-in screen instead
 * of the form — which is exactly what made the reset link look broken. It also
 * has no business showing a nav rail: the person is not in the app yet.
 *
 * So that route renders bare, with no provider and no chrome, and manages its
 * own session.
 */
const BARE_ROUTES = ["/reset-password"];

export function Shell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  if (BARE_ROUTES.includes(pathname)) return <>{children}</>;

  return (
    <DemoProvider>
      <Sidebar />
      {/* Nothing across the top: the rail holds the chrome, so the content
          column starts at the very top of the viewport. pb-24 on phones
          clears the fixed bottom bar; the right padding clears the 72px rail
          plus its margin. Wide enough on a large screen for a feed and a
          discover column side by side; pages that do not use one keep their
          own max-width and stay centred. */}
      <main className="mx-auto max-w-3xl px-4 pb-24 pt-8 sm:px-6 sm:pb-14 md:max-w-none md:pl-6 md:pr-[7.5rem]">
        <div className="mx-auto max-w-3xl lg:max-w-5xl">
          <StatusBanners />
          {children}
        </div>
      </main>
      <BottomNav />
    </DemoProvider>
  );
}
