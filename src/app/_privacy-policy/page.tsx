import Link from "next/link";

/**
 * Privacy policy.
 *
 * A template, not legal advice. The bracketed fields have to be filled in by
 * whoever actually operates the school's instance, and a school lawyer or data
 * protection officer should read it before real students are on the platform:
 * this is a roll of minors, which pulls in FERPA and COPPA in the US and the
 * GDPR in the EU/UK.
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
export const metadata = { title: "Privacy policy · ClubConnect" };

const UPDATED = "10 September 2026";

export default function PrivacyPolicyPage() {
  return (
    <main className="mx-auto max-w-2xl px-6 py-16">
      <p className="text-label uppercase text-subtle">Privacy</p>
      <h1 className="mt-3 text-d3">Privacy policy</h1>
      <p className="mt-3 text-sm text-subtle">Last updated {UPDATED}</p>

      <div className="mt-10 space-y-8 text-base leading-[var(--leading-body)]">
        <Section title="Who runs this">
          <p>
            ClubConnect is operated by <Fill>[school name]</Fill> for its own students and
            staff. Questions about this policy, or a request to see or delete data, go to{" "}
            <Fill>[data protection contact email]</Fill>.
          </p>
        </Section>

        <Section title="What is collected">
          <ul className="ml-5 list-disc space-y-1.5">
            <li>Your name and school email address, added by an administrator before you can sign in.</li>
            <li>A profile picture, bio, social handles and public contact email — all optional, all supplied by you.</li>
            <li>What you post, react to, vote on, and which clubs and events you join.</li>
            <li>Standard server logs held by our hosting providers, including IP address.</li>
          </ul>
        </Section>

        <Section title="What is not collected">
          <p>
            No advertising identifiers, no third-party trackers, no analytics profiling, and
            no location data. Nothing here is sold or shared with advertisers, ever.
          </p>
        </Section>

        <Section title="Who can see what">
          <p>
            Posts, reactions and poll results are visible to everyone signed in to the
            school&apos;s instance. Club submissions awaiting review are visible only to
            you and to that club&apos;s president and vice president. The student directory
            is restricted to administrators and council members. Your sign-in email is
            never shown to other students; the &ldquo;public email&rdquo; on your profile is
            a separate field you choose to publish.
          </p>
        </Section>

        <Section title="Processors">
          <p>
            Data is stored with Supabase (database, authentication and file storage) and
            served through <Fill>[hosting provider]</Fill>. Both act as processors under our
            instructions. A data processing agreement with each should be on file before
            launch.
          </p>
        </Section>

        <Section title="How long it is kept">
          <p>
            Account data is kept while you are at the school and deleted within{" "}
            <Fill>[retention period]</Fill> of you leaving. Posts and reactions are deleted
            with the account. Backups roll off within <Fill>[backup retention]</Fill>.
          </p>
        </Section>

        <Section title="Your rights">
          <p>
            You can ask to see, correct, export or delete your data by writing to the
            address above. Where the law gives you a right to complain to a supervisory
            authority, this policy does not take that away.
          </p>
        </Section>

        <Section title="Students under 13">
          <p>
            Accounts are created by the school, not by students signing themselves up. Where
            the law requires parental consent for a pupil under 13, the school obtains it
            before the account is created. <Fill>[Describe the consent process here.]</Fill>
          </p>
        </Section>

        <Section title="Security, honestly stated">
          <p>
            Access is restricted at the database level, uploaded images are served through
            short-lived signed links, and only invited addresses can sign in. No system is
            perfect. If something goes wrong we will tell affected students and, where the
            law requires it, the regulator.
          </p>
        </Section>
      </div>

      <p className="mt-12 text-sm">
        <Link href="/">Back to the board</Link> · <Link href="/terms-of-service">Terms of service</Link>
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
