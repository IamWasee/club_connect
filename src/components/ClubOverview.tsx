"use client";

import { Avatar } from "@/components/Avatar";
import { ClubActivity } from "@/components/ClubActivity";
import { EventCard } from "@/components/ClubEvents";
import { useDemo } from "@/demo/store";
import { clubActivity, clubResources, upcoming } from "@/demo/board";
import { feed, roster } from "@/demo/selectors";
import type { Club } from "@/demo/types";

/**
 * What a club looks like before you have read anything.
 *
 * The old page opened straight onto the feed, so a club with no posts opened
 * onto the words "No posts in this club yet" and nothing else. A club is more
 * than its feed: it meets, it has officers, it keeps documents, people join
 * it. All of that already existed in the data and none of it was on screen.
 */
export function ClubOverview({
  club,
  onGoTo,
  membersView = true,
}: {
  club: Club;
  onGoTo: (tab: "discussions" | "events" | "members" | "resources" | "about") => void;
  /** False for non-members: the Overview is all they get, without post or shelf previews. */
  membersView?: boolean;
}) {
  const { state } = useDemo();

  const next = upcoming(state, 1, club.id)[0] ?? null;
  const people = roster(state, club);
  const everyone = [people.president, people.vp, ...people.members].filter(
    (person) => person !== null,
  );
  const posts = feed(state, club.id).slice(0, 3);
  const shelf = clubResources(state, club.id).slice(0, 4);
  // Post titles are discussion content, so non-members see joins only.
  const history = clubActivity(state, club, 5).filter(
    (item) => membersView || item.kind !== "posted",
  );

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Panel
        title="Next up"
        action={
          <button
            type="button"
            onClick={() => onGoTo("events")}
            className="text-[11px] text-subtle underline-offset-2 hover:underline"
          >
            All events
          </button>
        }
      >
        {next ? (
          <EventCard event={next} />
        ) : (
          <p className="text-sm leading-relaxed text-subtle">
            Nothing scheduled. A club that meets should say when.
          </p>
        )}
      </Panel>

      <Panel title="Recent activity">
        {/* Empty only before anyone is in the club at all: a club gets its
            first line the moment it has an officer. */}
        {history.length === 0 ? (
          <p className="text-sm leading-relaxed text-subtle">
            Nothing has happened yet. Invite someone and it starts here.
          </p>
        ) : (
          <ClubActivity club={club} limit={5} />
        )}
      </Panel>

      <Panel
        title="About"
        action={
          <button
            type="button"
            onClick={() => onGoTo("about")}
            className="text-[11px] text-subtle underline-offset-2 hover:underline"
          >
            More
          </button>
        }
      >
        <p className="whitespace-pre-wrap text-sm leading-relaxed text-ink/85">
          {club.description || "No description yet."}
        </p>
      </Panel>

      <Panel
        title={`Members (${everyone.length})`}
        action={
          <button
            type="button"
            onClick={() => onGoTo("members")}
            className="text-[11px] text-subtle underline-offset-2 hover:underline"
          >
            View all
          </button>
        }
      >
        {everyone.length === 0 ? (
          <p className="text-sm text-subtle">Nobody yet. Students can ask to join, or officers can invite them.</p>
        ) : (
          <ul className="flex flex-wrap gap-4">
            {everyone.slice(0, 6).map((person) => (
              <li key={person.id} className="w-16 text-center">
                <Avatar identity={person} size="md" />
                <p className="mt-1.5 truncate text-[11px] font-medium">
                  {person.displayName.split(" ")[0]}
                </p>
                <p className="truncate text-[10px] text-subtle">
                  {person.id === club.presidentId
                    ? "President"
                    : person.id === club.vpId
                      ? "Vice Pres."
                      : "Member"}
                </p>
              </li>
            ))}
            {everyone.length > 6 ? (
              <li className="self-center text-xs text-subtle">+{everyone.length - 6} more</li>
            ) : null}
          </ul>
        )}
      </Panel>

      {membersView && posts.length > 0 ? (
        <Panel
          title="Recent discussions"
          className="md:col-span-2"
          action={
            <button
              type="button"
              onClick={() => onGoTo("discussions")}
              className="text-[11px] text-subtle underline-offset-2 hover:underline"
            >
              All
            </button>
          }
        >
          <ul className="divide-y divide-line">
            {posts.map((post) => (
              <li key={post.id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                {post.author ? <Avatar identity={post.author} size="xs" /> : null}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{post.title}</p>
                  <p className="mt-0.5 text-[11px] text-subtle">
                    {post.author?.displayName ?? "Former student"} ·{" "}
                    {post.positive + post.negative} reactions
                    {post.poll ? ` · ${post.pollTotal} votes` : ""}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </Panel>
      ) : null}

      {membersView && shelf.length > 0 ? (
        <Panel
          title="Resources"
          className="md:col-span-2"
          action={
            <button
              type="button"
              onClick={() => onGoTo("resources")}
              className="text-[11px] text-subtle underline-offset-2 hover:underline"
            >
              All
            </button>
          }
        >
          <ul className="flex flex-wrap gap-2">
            {shelf.map((resource) => (
              <li
                key={resource.id}
                className="rounded-full border border-line px-3 py-1 text-xs text-subtle"
              >
                {resource.label}
              </li>
            ))}
          </ul>
        </Panel>
      ) : null}
    </div>
  );
}

function Panel({
  title,
  action,
  className = "",
  children,
}: {
  title: string;
  action?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section
      className={`rounded-2xl border border-line bg-surface/70 p-5 backdrop-blur-[2px] ${className}`}
    >
      <div className="mb-4 flex items-baseline justify-between gap-2">
        <h3 className="text-[10px] font-medium uppercase tracking-[0.18em] text-subtle">
          {title}
        </h3>
        {action}
      </div>
      {children}
    </section>
  );
}

/**
 * Something to write about, when the feed is empty.
 *
 * "No posts in this club yet" tells a student nothing they can act on. These
 * are keyed off the club's own motif, so the Debate Club is asked about topics
 * and the Film Club about screenings.
 */
const PROMPTS: Record<string, string[]> = {
  field: [
    "Who is up for a five-a-side this week?",
    "What formation should we play on Saturday?",
    "Anyone want to organise a kit order?",
  ],
  podium: [
    "What topic should we debate on Tuesday?",
    "Which motion from last term deserves a rematch?",
    "Who wants to run a mock parliamentary round?",
  ],
  filmstrip: [
    "What should we screen this month?",
    "Anyone want to crew the spring short?",
    "Best-lit film you have seen this year — go.",
  ],
  grid: [
    "Post a problem that took you a week.",
    "Who wants to run a proof night?",
    "Which olympiad should we enter this year?",
  ],
  circuit: [
    "What should we build for the science fair?",
    "Anyone got a spare microcontroller?",
    "Which experiment do you want to run first?",
  ],
  leaves: [
    "Where should the next clean-up be?",
    "What should we plant in the campus garden?",
    "Ideas for cutting waste in the canteen?",
  ],
};

const GENERIC = [
  "What should this club do first?",
  "Introduce yourself — why did you join?",
  "What would make this club better?",
];

export function ClubPrompts({ club }: { club: Club }) {
  const prompts = PROMPTS[club.pattern] ?? GENERIC;

  return (
    <div className="rounded-2xl border border-dashed border-line p-6">
      <h3 className="text-[10px] font-medium uppercase tracking-[0.18em] text-subtle">
        Nothing here yet — try one of these
      </h3>
      <ul className="mt-4 space-y-2.5">
        {prompts.map((prompt) => (
          <li
            key={prompt}
            className="rounded-xl border border-line bg-surface/60 px-4 py-2.5 text-sm text-ink/85"
          >
            {prompt}
          </li>
        ))}
      </ul>
      <p className="mt-4 text-xs leading-relaxed text-subtle">
        There are no comments or replies anywhere in ClubConnect. If you want an
        answer rather than a reaction, attach a poll to your post.
      </p>
    </div>
  );
}

