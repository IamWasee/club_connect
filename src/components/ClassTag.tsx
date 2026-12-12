import { romanClass } from "@/demo/selectors";
import type { User } from "@/demo/types";

/**
 * A person's class in Roman numerals, set quietly after their name: "IX-A".
 * Renders nothing for people without a class, so it is safe beside any name.
 */
export function ClassTag({ user, className = "" }: { user: Partial<Pick<User, "grade" | "section">> | object; className?: string }) {
  // Placeholder authors (a deleted account) carry no class; they render nothing.
  const label = romanClass(user as Partial<Pick<User, "grade" | "section">>);
  if (!label) return null;
  return (
    <span
      className={`ml-1.5 shrink-0 text-xs font-normal tracking-wide text-subtle tabular-nums ${className}`}
      aria-label={`Class ${label}`}
    >
      {label}
    </span>
  );
}
