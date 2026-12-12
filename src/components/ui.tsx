"use client";

/** Shared primitives, so pages stay about behaviour rather than class strings. */

import { PageHead, Sparkle } from "@/components/Poster";

export { PageHead, Sparkle, SparkleRule } from "@/components/Poster";

/**
 * Four levels, and the choice means something.
 *
 * `raised` is the default for anything sitting on the page wash — 88% surface
 * over an 8px blur, which is what makes a hairline border read as a card at
 * all. `sunken` is the opposite move and it *means* not-yet-published:
 * submissions, inert wells, read-only quotes.
 */
const CARD_LEVELS = {
  sunken: "rounded-sm border-line bg-paper",
  flat: "rounded-md border-line bg-surface",
  raised: "rounded-md border-line bg-surface/[0.88] shadow-e1 backdrop-blur-card",
  panel: "rounded-lg border-line bg-surface/[0.82] shadow-e2 backdrop-blur-card",
} as const;

const CARD_PADS = {
  none: "",
  xs: "p-2.5",
  sm: "p-3",
  md: "p-4",
  lg: "p-6",
} as const;

export function Card({
  children,
  level = "raised",
  pad = "md",
  className = "",
}: {
  children: React.ReactNode;
  level?: keyof typeof CARD_LEVELS;
  pad?: keyof typeof CARD_PADS;
  className?: string;
}) {
  return (
    <div
      className={`relative border text-ink ${CARD_LEVELS[level]} ${CARD_PADS[pad]} ${className}`}
    >
      {children}
    </div>
  );
}

/** Kept as a thin alias so older call sites still work; PageHead is canonical. */
export function PageTitle({ title, subtitle }: { title: string; subtitle?: string }) {
  return <PageHead title={title} lede={subtitle} />;
}

/**
 * Nothing here yet.
 *
 * `title` states the situation and the body says what to do about it, because
 * an empty box that only says "no posts" reads as a broken page rather than a
 * new one. `action` puts the thing to do inside the box.
 */
/**
 * Empty states carry this product — six clubs open with nothing in them.
 *
 * The rule: never apologise, never say "no posts". State what the space is
 * for, then hand over a specific first move. `prompts` are the starters that
 * make the difference between an empty page and an invitation. Left-aligned,
 * not centred: a centred column of text reads as an error page.
 */
export function EmptyState({
  title,
  children,
  action,
  prompts = [],
  compact = false,
}: {
  title?: string;
  children: React.ReactNode;
  action?: React.ReactNode;
  prompts?: string[];
  compact?: boolean;
}) {
  return (
    <div
      className={`grid justify-items-start gap-3 rounded-md border border-dashed border-line-strong bg-paper ${
        compact ? "p-4" : "p-6"
      }`}
    >
      <span className="grid h-[34px] w-[34px] place-items-center rounded-sm bg-brand-soft text-brand">
        <Sparkle size={18} />
      </span>
      <div className="grid max-w-[34rem] gap-1.5">
        {title ? <h3 className="text-d4">{title}</h3> : null}
        <p className="text-pretty text-base leading-[var(--leading-body)] text-subtle">
          {children}
        </p>
      </div>
      {prompts.length > 0 ? (
        <ul className="flex flex-wrap gap-2">
          {prompts.map((prompt) => (
            <li
              key={prompt}
              className="max-w-80 rounded-sm border border-line-strong bg-surface px-3 py-2 text-sm text-ink"
            >
              {prompt}
            </li>
          ))}
        </ul>
      ) : null}
      {action ? <div className="flex flex-wrap gap-2">{action}</div> : null}
    </div>
  );
}

export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold">{label}</span>
      {children}
      {hint ? <span className="mt-1.5 block text-xs text-subtle">{hint}</span> : null}
    </label>
  );
}

/* `line-strong`, not `line`: a form control is a meaningful boundary and has
   to clear 3:1, which decorative hairlines do not. */
const CONTROL =
  "w-full min-h-11 rounded-sm border border-line-strong bg-surface px-3 py-2.5 text-base text-ink placeholder:text-subtle/70 transition-colors duration-[var(--dur-1)] focus:border-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";

export function TextInput(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`${CONTROL} ${props.className ?? ""}`} />;
}

export function TextArea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={`${CONTROL} resize-y ${props.className ?? ""}`} />;
}

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
  full?: boolean;
};

/* Hover changes background or border colour only — never size, never shadow. */
const VARIANTS = {
  primary: "border-transparent bg-brand text-on-brand hover:bg-ink",
  secondary: "border-line-strong bg-surface text-ink hover:bg-surface-hi",
  ghost: "border-transparent bg-transparent text-subtle hover:bg-surface-hi hover:text-ink",
  danger: "border-down bg-transparent text-down hover:bg-down-soft",
} as const;

const SIZES = {
  sm: "h-8 px-3 text-sm",
  md: "h-11 px-4 text-base",
  lg: "h-[3.25rem] px-6 text-lg",
} as const;

export function Button({
  variant = "primary",
  size = "md",
  full = false,
  className = "",
  ...rest
}: ButtonProps) {
  return (
    <button
      {...rest}
      className={`inline-flex touch-manipulation items-center justify-center gap-1.5 whitespace-nowrap rounded-sm border font-semibold transition-colors duration-[var(--dur-1)] ease-[var(--ease-standard)] active:scale-[var(--press-scale)] disabled:pointer-events-none disabled:opacity-45 ${
        SIZES[size]
      } ${VARIANTS[variant]} ${full ? "w-full" : ""} ${className}`}
    />
  );
}

/* A badge always carries words. Colour is a second signal, never the only
   one — which is why there is no icon-only variant. */
const BADGE_TONES = {
  neutral: "border-line bg-surface-hi text-subtle",
  brand: "border-transparent bg-brand-soft text-brand",
  up: "border-transparent bg-up-soft text-up",
  down: "border-transparent bg-down-soft text-down",
  outline: "border-line-strong bg-transparent text-subtle",
  muted: "border-line-strong bg-transparent text-subtle",
} as const;

export function Badge({
  children,
  tone = "brand",
  uppercase = false,
}: {
  children: React.ReactNode;
  tone?: keyof typeof BADGE_TONES;
  uppercase?: boolean;
}) {
  return (
    <span
      className={`inline-flex h-[1.375rem] flex-none items-center gap-1 rounded-xs border px-2 font-semibold ${
        uppercase ? "text-label uppercase" : "text-xs"
      } ${BADGE_TONES[tone]}`}
    >
      {children}
    </span>
  );
}

/** "In 3 days" / "2 days ago" — friendlier than a bare date on cards. */
export function relativeDay(iso: string): string {
  const target = new Date(iso);
  const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((midnight(target) - midnight(new Date())) / 86_400_000);

  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  if (days === -1) return "Yesterday";
  return days > 0 ? `In ${days} days` : `${Math.abs(days)} days ago`;
}
