"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";

import { Avatar, PersonRow } from "@/components/Avatar";
import { ClubBackdrop } from "@/components/ClubBackdrop";
import { ClassTag } from "@/components/ClassTag";
import { ClubActivity } from "@/components/ClubActivity";
import { ClubArtworkFields } from "@/components/ClubArtworkFields";
import { ClubEvents } from "@/components/ClubEvents";
import { ClubMasthead, ClubTabs } from "@/components/ClubMasthead";
import { ClubOverview, ClubPrompts } from "@/components/ClubOverview";
import { ClubResources } from "@/components/ClubResources";
import { FeedFilters } from "@/components/FeedFilters";
import { InviteTool } from "@/components/InviteTool";
import { PostCard } from "@/components/PostCard";
import { PostComposer } from "@/components/PostComposer";
import { ReviewQueue } from "@/components/ReviewQueue";
import { Badge, Button, Card, EmptyState, Field, TextArea } from "@/components/ui";
import { useActions, useDemo } from "@/demo/store";
import {
  awaitingReview,
  canDelete,
  canSubmitToClub,
  clubBySlug,
  feed,
  isClubMember,
  isClubOfficer,
  membership,
  roster,
  rosterSize,
} from "@/demo/selectors";
import { filterCounts, filterFeed, upcoming } from "@/demo/board";
import type { FeedFilter } from "@/demo/board";
import { CLUB_COLORS, accentFor } from "@/demo/initial";
import { Reveal, Swap } from "@/components/Motion";
import { PersonCard } from "@/components/PersonCard";
import { ConfirmDialog, ProfileDialog } from "@/components/Dialogs";
import type { Club } from "@/demo/types";

const TABS = [
  "overview",
  "discussions",
  "review",
  "events",
  "members",
  "resources",
  "about",
] as const;
type Tab = (typeof TABS)[number];

export default function ClubPage() {
  const { slug } = useParams<{ slug: string }>();
  const { state, me } = useDemo();
  const { respondToInvite, leaveClub, requestToJoin, answerJoinRequest } = useActions();
  const { loadMorePosts } = useDemo();
  const [tab, setTab] = useState<Tab>("overview");
  const [filter, setFilter] = useState<FeedFilter>("all");
  const [editing, setEditing] = useState(false);
  const [leaving, setLeaving] = useState(false);

  const club = clubBySlug(state, slug);
  if (!club) {
    return (
      <EmptyState>
        No such club.{" "}
        <Link href="/clubs" className="text-brand underline underline-offset-4">
          Back to clubs
        </Link>
      </EmptyState>
    );
  }

  const officer = isClubOfficer(state, club, me);
  const holdsSeat = club.presidentId === me.id || club.vpId === me.id;
  const mine = membership(state, club.id, me.id);
  const posts = feed(state, club.id);
  const people = roster(state, club);
  const size = rosterSize(people);
  const canSubmit = canSubmitToClub(state, club, me);
  const inClub = isClubMember(state, club, me) || officer;
  const waiting = inClub ? awaitingReview(state, club, me) : 0;
  const events = upcoming(state, 99, club.id).length;
  const shelfSize = state.clubResources.filter((r) => r.clubId === club.id).length;
  const shown = filterFeed(posts, filter);
  // Discussions and Resources are for members (enforced by RLS in 0024). If
  // someone leaves while on one of those tabs, fall back to the Overview.
  const membersOnly: Tab[] = ["discussions", "resources", "review"];
  const view: Tab = !inClub && membersOnly.includes(tab) ? "overview" : tab;

  return (
    <>
      {/* The whole page sits on the club's own artwork. */}
      <ClubBackdrop club={club} />

      <Link href="/clubs" className="mb-4 inline-block text-sm text-subtle hover:text-ink">
        ← Clubs
      </Link>

      <ClubMasthead
        club={club}
        people={people}
        roster={[people.president, people.vp, ...people.members].filter(
          (person): person is NonNullable<typeof person> => person !== null,
        )}
        memberCount={size}
        postCount={posts.length}
        action={
          officer ? (
            <Badge tone="brand">
              {/* Admins can act here without holding a seat; say which it is. */}
              {holdsSeat ? "You run this club" : "Admin access"}
            </Badge>
          ) : mine?.status === "accepted" ? (
            <Button variant="secondary" onClick={() => setLeaving(true)}>
              Leave club
            </Button>
          ) : mine?.status === "requested" ? (
            <Button
              variant="secondary"
              onClick={() => leaveClub(club.id)}
              title="Withdraw your request"
            >
              Requested · Withdraw
            </Button>
          ) : !mine ? (
            <Button onClick={() => requestToJoin(club.id)}>Ask to join</Button>
          ) : null
        }
      />

      {mine?.status === "invited" ? (
        <Card className="mt-6">
          <p className="text-sm font-medium">You&apos;ve been invited to {club.name}.</p>
          <div className="mt-3 flex gap-2">
            <Button onClick={() => respondToInvite(club.id, true)}>Accept</Button>
            <Button variant="ghost" onClick={() => respondToInvite(club.id, false)}>
              Decline
            </Button>
          </div>
        </Card>
      ) : null}

      {mine?.status === "requested" ? (
        <p className="mt-6 rounded-xl border border-line bg-surface px-4 py-3 text-sm text-subtle">
          Request sent. {club.name}&apos;s president or vice president will let you in —
          Discussions and Resources open up once they do.
        </p>
      ) : null}

      <ClubTabs
        tabs={[
          { id: "overview", label: "Overview" },
          // Discussions, Review and Resources are members-only, so non-members
          // don't get the tabs — or the counts, which would leak activity.
          ...(inClub
            ? [
                { id: "discussions" as const, label: "Discussions", count: posts.length },
                { id: "review" as const, label: "Review", count: waiting },
              ]
            : []),
          { id: "events", label: "Events", count: events },
          {
            id: "members",
            label: "Members",
            // Officers see the requests waiting on them in the tab's count.
            count: officer && people.requests.length > 0 ? people.requests.length : size,
          },
          ...(inClub ? [{ id: "resources" as const, label: "Resources", count: shelfSize }] : []),
          { id: "about", label: "About" },
        ]}
        active={view}
        accent={accentFor(club)}
        onSelect={setTab}
      />

      <div className="mt-7">
        <Swap swapKey={view}>
        {view === "overview" ? (
          <ClubOverview club={club} onGoTo={setTab} membersView={inClub} />
        ) : null}

        {view === "discussions" ? (
          <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_15rem] lg:items-start lg:gap-8">
            <div className="min-w-0">
              {canSubmit ? (
                <PostComposer
                  clubId={club.id}
                  needsReview={!officer}
                  placeholder={
                    officer ? `Post to ${club.name}…` : `Suggest a post for ${club.name}…`
                  }
                />
              ) : (
                <p className="mb-6 rounded-xl border border-line bg-surface px-4 py-3 text-sm text-subtle">
                  Join {club.name} to write here. Members submit posts for the
                  president and VP to review; officers publish directly.
                </p>
              )}

              {posts.length > 0 ? (
                <FeedFilters
                  active={filter}
                  counts={filterCounts(posts)}
                  onSelect={setFilter}
                />
              ) : null}

              <div className="space-y-4">
                {posts.length === 0 ? (
                  <ClubPrompts club={club} />
                ) : shown.length === 0 ? (
                  <EmptyState title="Nothing under this filter.">
                    Try another one — the club&apos;s posts are all still there.
                  </EmptyState>
                ) : (
                  shown.map((post, index) => (
                    <Reveal key={post.id} index={index}>
                      <PostCard
                        post={post}
                        canDelete={canDelete(me)}
                        canPin={officer}
                      />
                    </Reveal>
                  ))
                )}
              </div>
              {state.hasMorePosts ? (
                <button
                  type="button"
                  onClick={() => void loadMorePosts()}
                  className="mt-6 w-full rounded-lg border border-line px-4 py-3 text-sm font-semibold text-brand hover:bg-surface-hi"
                >
                  Load more posts
                </button>
              ) : null}
            </div>

            <aside className="mt-10 space-y-6 lg:sticky lg:top-8 lg:mt-0">
              <section className="rounded-2xl border border-line bg-surface/70 p-4 backdrop-blur-[2px]">
                <h3 className="mb-3 text-[10px] font-medium uppercase tracking-[0.18em] text-subtle">
                  Recent activity
                </h3>
                <ClubActivity club={club} limit={5} />
              </section>
            </aside>
          </div>
        ) : null}

        {view === "review" ? <ReviewQueue club={club} /> : null}

        {view === "members" ? (
          <div className="space-y-8">
            <section>
              <h2 className="mb-3 text-[11px] font-medium uppercase tracking-[0.18em] text-subtle">
                Officers
              </h2>
              {people.president || people.vp ? (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {people.president ? (
                    <PersonCard
                      person={people.president}
                      seat="President"
                      accent={accentFor(club)}
                      onEdit={people.president.id === me.id ? () => setEditing(true) : undefined}
                    />
                  ) : null}
                  {people.vp ? (
                    <PersonCard
                      person={people.vp}
                      seat="Vice President"
                      accent={accentFor(club)}
                      onEdit={people.vp.id === me.id ? () => setEditing(true) : undefined}
                    />
                  ) : null}
                </div>
              ) : (
                <p className="text-sm text-subtle">
                  No president or VP yet. An admin appoints them in the About tab.
                </p>
              )}
            </section>

            <section>
              <h2 className="mb-3 text-[11px] font-medium uppercase tracking-[0.18em] text-subtle">
                Members ({people.members.length})
              </h2>
              {people.members.length === 0 ? (
                <p className="text-sm text-subtle">No members yet.</p>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {people.members.map((person) => (
                    <PersonCard
                      key={person.id}
                      person={person}
                      accent={accentFor(club)}
                      onEdit={person.id === me.id ? () => setEditing(true) : undefined}
                    />
                  ))}
                </div>
              )}
            </section>

            {officer ? (
              <>
                {people.requests.length > 0 ? (
                  <section>
                    <h2 className="mb-3 text-[11px] font-medium uppercase tracking-[0.18em] text-subtle">
                      Asking to join ({people.requests.length})
                    </h2>
                    <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
                      {people.requests.map((person) => (
                        <li key={person.id} className="flex items-center gap-3 px-4 py-3">
                          <Avatar identity={person} size="sm" />
                          <span className="flex min-w-0 flex-1 items-baseline text-sm font-medium">
                            <span className="truncate">{person.displayName}</span>
                            <ClassTag user={person} />
                          </span>
                          <Button onClick={() => answerJoinRequest(club.id, person.id, true)}>
                            Accept
                          </Button>
                          <Button
                            variant="ghost"
                            onClick={() => answerJoinRequest(club.id, person.id, false)}
                          >
                            Decline
                          </Button>
                        </li>
                      ))}
                    </ul>
                  </section>
                ) : null}

                {people.pending.length > 0 ? (
                  <section>
                    <h2 className="mb-3 text-[11px] font-medium uppercase tracking-[0.18em] text-subtle">
                      Awaiting a reply ({people.pending.length})
                    </h2>
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      {people.pending.map(({ user }) => (
                        <div key={user.id} className="opacity-60">
                          <PersonCard person={user} seat="Invited" accent={accentFor(club)} />
                        </div>
                      ))}
                    </div>
                  </section>
                ) : null}

                <InviteTool club={club} />
              </>
            ) : null}
          </div>
        ) : null}

        {view === "events" ? <ClubEvents club={club} canManage={officer} /> : null}

        {view === "resources" ? (
          <ClubResources club={club} canManage={officer} canRemove={canDelete(me)} />
        ) : null}

        {view === "about" ? (
          <div className="space-y-4">
            {officer ? (
              <ClubEditor club={club} />
            ) : (
              <Card>
                <p className="whitespace-pre-wrap text-[15px] leading-relaxed text-ink/90">
                  {club.description}
                </p>
              </Card>
            )}
            {me.role === "admin" || me.role === "school_admin" ? (
              <>
                <OfficerAssigner club={club} />
                <ClubDanger club={club} />
              </>
            ) : null}
          </div>
        ) : null}
        </Swap>
      </div>

      <ProfileDialog open={editing} person={me} onClose={() => setEditing(false)} />
      <ConfirmDialog
        open={leaving}
        title={`Leave ${club.name}?`}
        body="You'll lose access to its Discussions and Resources. To come back, you'll need to ask to join again."
        confirmLabel="Leave club"
        onConfirm={() => leaveClub(club.id)}
        onClose={() => setLeaving(false)}
      />
    </>
  );
}

/** President/VP customization: description, colour and the club's two pictures. */
function ClubEditor({ club }: { club: Club }) {
  const { updateClub } = useActions();
  const [description, setDescription] = useState(club.description);
  const saved = description === club.description;

  return (
    <Card className="space-y-5">
      <Field label="Description" hint="Shown on the club card and this page.">
        <TextArea rows={4} value={description} onChange={(e) => setDescription(e.target.value)} />
      </Field>

      <div>
        <span className="mb-2 block text-sm font-medium">Theme colour</span>
        <div className="flex flex-wrap gap-2">
          {CLUB_COLORS.map((color) => (
            <button
              key={color}
              type="button"
              aria-label={`Use ${color}`}
              onClick={() => updateClub(club.id, { themeColor: color })}
              className={`h-9 w-9 rounded-full ring-offset-2 ring-offset-[var(--color-surface)] transition ${
                club.themeColor === color ? "ring-2 ring-ink" : "ring-1 ring-line"
              }`}
              style={{ background: color }}
            />
          ))}
        </div>
      </div>

      <div>
        <span className="mb-2 block text-sm font-semibold">Artwork</span>
        <ClubArtworkFields club={club} />
      </div>

      <div className="flex justify-end">
        <Button
          disabled={saved}
          onClick={() => updateClub(club.id, { description: description.trim() })}
        >
          {saved ? "Saved" : "Save changes"}
        </Button>
      </div>
    </Card>
  );
}

/**
 * Deleting a club takes its whole feed, roster, calendar and shelf with it, so
 * it sits behind a type-to-confirm and behind the school admin role — the same
 * people who can create one. The database enforces the same rule; this is only
 * the door.
 */
function ClubDanger({ club }: { club: Club }) {
  const { deleteClub } = useActions();
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);

  return (
    <Card className="space-y-3 border-down/40">
      <div>
        <p className="text-sm font-semibold text-down">Delete this club</p>
        <p className="mt-1 text-xs leading-relaxed text-subtle">
          Removes {club.name} for everyone, with every post, poll, reaction, membership,
          event and resource that belongs to it. This cannot be undone.
        </p>
      </div>
      <div>
        <Button variant="danger" size="sm" onClick={() => setConfirming(true)}>
          Delete {club.name}
        </Button>
      </div>

      <ConfirmDialog
        open={confirming}
        title={`Delete ${club.name}?`}
        body="Every post, poll vote, reaction, membership, event and resource belonging to this club is deleted for everyone. There is no undo."
        confirmLabel="Delete club"
        typeToConfirm="DELETE"
        onConfirm={() => {
          deleteClub(club.id);
          router.push("/clubs");
        }}
        onClose={() => setConfirming(false)}
      />
    </Card>
  );
}

/**
 * Admin only. The clubs ship with vacant seats, so there has to be a way to
 * hand one to a student — that is what makes them an officer.
 */
function OfficerAssigner({ club }: { club: Club }) {
  const { state } = useDemo();
  const { setClubOfficers } = useActions();
  const [presidentId, setPresidentId] = useState(club.presidentId ?? "");
  const [vpId, setVpId] = useState(club.vpId ?? "");

  const dirty = presidentId !== (club.presidentId ?? "") || vpId !== (club.vpId ?? "");
  const select =
    "w-full rounded-xl border border-line bg-canvas px-3 py-2.5 text-sm text-ink focus:border-brand focus:outline-none";

  return (
    <Card className="space-y-4">
      <div>
        <p className="text-sm font-semibold">Officers</p>
        <p className="mt-1 text-xs text-subtle">
          Admin only. Whoever holds a seat can post to this club and invite members.
        </p>
      </div>

      {state.users.length === 0 ? (
        <p className="text-sm text-subtle">Add some accounts first.</p>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="President">
              <select
                value={presidentId}
                onChange={(e) => setPresidentId(e.target.value)}
                className={select}
              >
                <option value="">- vacant -</option>
                {state.users.map((user) => (
                  <option key={user.id} value={user.id}>
                    {user.displayName}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Vice President">
              <select value={vpId} onChange={(e) => setVpId(e.target.value)} className={select}>
                <option value="">- vacant -</option>
                {state.users
                  .filter((user) => user.id !== presidentId)
                  .map((user) => (
                    <option key={user.id} value={user.id}>
                      {user.displayName}
                    </option>
                  ))}
              </select>
            </Field>
          </div>

          <div className="flex justify-end">
            <Button
              disabled={!dirty}
              onClick={() => setClubOfficers(club.id, presidentId || null, vpId || null)}
            >
              {dirty ? "Save officers" : "Saved"}
            </Button>
          </div>
        </>
      )}
    </Card>
  );
}
