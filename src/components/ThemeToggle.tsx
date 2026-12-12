"use client";

import { useEffect, useState } from "react";
import { DesktopIcon, MoonIcon, SunIcon } from "@phosphor-icons/react";

type Theme = "system" | "light" | "dark";

const KEY = "cc-theme";
const NEXT: Record<Theme, Theme> = { system: "light", light: "dark", dark: "system" };
const LABEL: Record<Theme, string> = {
  system: "Theme: match device",
  light: "Theme: light",
  dark: "Theme: dark",
};

function apply(theme: Theme) {
  const root = document.documentElement;
  if (theme === "system") delete root.dataset.theme;
  else root.dataset.theme = theme;
  try {
    if (theme === "system") localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, theme);
  } catch {
    // Private mode: the choice just won't survive a reload.
  }
}

/**
 * Cycles device → light → dark. The layout's inline script restores the
 * choice before paint; this only reads it back and changes it.
 *
 * `variant="rail"` is an icon for the desktop rail; `"row"` is a labelled row
 * for the profile page on phones.
 */
export function ThemeToggle({ variant }: { variant: "rail" | "row" }) {
  const [theme, setTheme] = useState<Theme>("system");

  useEffect(() => {
    const saved = document.documentElement.dataset.theme;
    setTheme(saved === "light" || saved === "dark" ? saved : "system");
  }, []);

  const Icon = theme === "light" ? SunIcon : theme === "dark" ? MoonIcon : DesktopIcon;

  function cycle() {
    const next = NEXT[theme];
    apply(next);
    setTheme(next);
  }

  if (variant === "rail") {
    return (
      <button
        type="button"
        onClick={cycle}
        aria-label={`${LABEL[theme]}. Change theme`}
        className="grid h-11 w-11 place-items-center rounded-sm text-subtle transition-colors duration-[var(--dur-1)] hover:bg-surface-hi hover:text-ink"
      >
        <Icon size={19} aria-hidden="true" />
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={cycle}
      className="flex w-full items-center gap-3 rounded-xl border border-line bg-surface px-4 py-3 text-left text-sm transition-colors duration-[var(--dur-1)] hover:bg-surface-hi"
    >
      <Icon size={18} className="text-subtle" aria-hidden="true" />
      <span className="flex-1 font-medium">Appearance</span>
      <span className="text-xs text-subtle">
        {theme === "system" ? "Match device" : theme === "light" ? "Light" : "Dark"}
      </span>
    </button>
  );
}
