import Link from "next/link";

/**
 * Terms of service.
 *
 * A template, not legal advice — see the note on the privacy policy. The
 * conduct rules below are the ones the product actually enforces, so they are
 * worth keeping in step with the code: there are no comments or replies, club
 * submissions are reviewed by officers, and reactions are two states.
 */
/**
 * NOT PUBLISHED. The parent folder is `_privacy-policy` / `_terms-of-service`,
 * and an underscore opts a folder and everything under it out of routing — so
 * this is a real 404, not a page that renders one.
 *
 * It stays unpublished until the `[bracketed]` fields are filled in and a
 * school lawyer has read it. A policy that is public but wrong is worse than
 * one that is not published, because people rely on it.
 *
 * To publish: rename the folder to drop the leading underscore, and put the
 * links back in the sign-in footer (src/components/Onboarding.tsx).
 */
export const metadata = { title: "Terms of service · ClubConnect" };

const UPDATED = "10 September 2026";

export default function TermsOfServicePage() {
  return (
    <main className="mx-auto max-w-2xl px-6 py-16">
      <p className="text-label uppercase text-subtle">Terms</p>
      <h1 className="mt-3 text-d3">Terms of service</h1>
      <p className="mt-3 text-sm text-subtle">Last updated {UPDATED}</p>

      <div className="mt-10 space-y-8 text-base leading-[var(--leading-body)]">
        <Section title="Who this is for">
          <p>
            ClubConnect is a private noticeboard for students and staff of{" "}
            <Fill>[school name]</Fill>. Accounts are created by the school. You may not
            share your login, and you may not use an account that is not yours.
          </p>
        </Section>

        <Section title="How you are expected to behave">
          <ul className="ml-5 list-disc space-y-1.5">
            <li>Post under your own name and stand behind what you write.</li>
            <li>
              No harassment, bullying, threats, slurs, or content that targets a person or
              group. This is a school; the school&apos;s behaviour policy applies here too.
            </li>
            <li>Do not post someone else&apos;s personal information or photograph without their agreement.</li>
            <li>Do not post anything unlawful, sexual, or dangerous.</li>
            <li>Do not spam, and do not use the platform to sell things.</li>
          </ul>
        </Section>

        <Section title="How posting works">
          <p>
            Announcements on the Board come from the student council&apos;s president and
            vice president and from administrators. Inside a club, officers publish
            directly and members send submissions that the club&apos;s president or vice
            president approves or denies. There are no comments and no replies anywhere —
            you respond with a reaction, or by voting in a poll.
          </p>
        </Section>

        <Section title="Moderation">
          <p>
            Club officers rule on submissions to their own club. Administrators can remove
            any post or account. A post can be taken down without notice if it breaks the
            rules above. Serious or repeated breaches are handled under the school&apos;s
            normal disciplinary process, not just here.
          </p>
        </Section>

        <Section title="Your content">
          <p>
            What you post stays yours. By posting it you let the school display it inside
            this platform to other signed-in members. Deleting a post removes it and its
            reactions; copies may persist in backups for a short period.
          </p>
        </Section>

        <Section title="Reporting a problem">
          <p>
            Tell a teacher, or write to <Fill>[safeguarding / support contact]</Fill>. If
            you or someone else is at risk, contact a member of staff directly rather than
            posting about it.
          </p>
        </Section>

        <Section title="Availability">
          <p>
            This is a school service, not a paid product. It may be unavailable for
            maintenance and it may change. The school can suspend an account that breaks
            these terms.
          </p>
        </Section>
      </div>

      <p className="mt-12 text-sm">
        <Link href="/">Back to the board</Link> · <Link href="/privacy-policy">Privacy policy</Link>
      </p>
    </main>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="text-d4">{title}</h2>
      <div className="mt-2.5 space-y-2.5 text-subtle">{children}</div>
    </section>
  );
}

/** Marks a value the operating school still has to supply. */
function Fill({ children }: { children: React.ReactNode }) {
  return <mark className="rounded-xs bg-brand-soft px-1 text-brand">{children}</mark>;
}
