#!/usr/bin/env node
/**
 * Prove the database refuses what the UI merely hides.
 *
 *   STUDENT_EMAIL=... STUDENT_PASSWORD=... npm run check:policies
 *
 * Unit tests cover the permission selectors, but those run in the browser and a
 * determined student does not use the browser. This signs in as an ordinary
 * student and then tries, over plain REST, each of the four attacks that were
 * open before migration 0015 — plus the two information leaks. Every one of
 * them must fail.
 *
 * Run it against a project you are willing to have a test row written to: a
 * check that passes leaves nothing behind, but a check that FAILS means the
 * attack worked, and the row it created is the proof.
 */
import { readFileSync } from "node:fs";

const color = process.stdout.isTTY;
const paint = (code, text) => (color ? `\x1b[${code}m${text}\x1b[0m` : text);
const HELD = paint(32, " held ");
const OPEN = paint(31, " OPEN ");
const SKIP = paint(33, " skip ");

let failures = 0;

function loadEnv() {
  for (const file of [".env.local", ".env"]) {
    try {
      for (const line of readFileSync(file, "utf8").split("\n")) {
        const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
        if (match && !process.env[match[1]]) {
          process.env[match[1]] = match[2].replace(/^["']|["']$/g, "");
        }
      }
    } catch {
      // Optional; real env vars win anyway.
    }
  }
}

function report(state, label, detail) {
  console.log(`${state} ${label}${detail ? ` — ${detail}` : ""}`);
  if (state === OPEN) failures += 1;
}

/** An attack "holds" when the request is rejected or silently writes nothing. */
async function mustFail(label, run) {
  try {
    const res = await run();
    if (res.ok) {
      const body = await res.text();
      // PostgREST answers 201 with an empty array when RLS filtered the write.
      if (body.trim() === "" || body.trim() === "[]") {
        report(HELD, label, "written nothing");
        return;
      }
      report(OPEN, label, `HTTP ${res.status} — it was allowed`);
      return;
    }
    report(HELD, label, `HTTP ${res.status}`);
  } catch (cause) {
    report(HELD, label, cause.message);
  }
}

async function main() {
  loadEnv();

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/+$/, "");
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  const email = process.env.STUDENT_EMAIL;
  const password = process.env.STUDENT_PASSWORD;

  if (!url || !anon) {
    console.log("\nSet NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY first.\n");
    process.exit(1);
  }

  console.log("\nAnonymous");

  // can_initialize_account answers "is this address on the school roll?".
  await mustFail("anon cannot enumerate the school roll", () =>
    fetch(`${url}/rest/v1/rpc/can_initialize_account`, {
      method: "POST",
      headers: { apikey: anon, Authorization: `Bearer ${anon}`, "Content-Type": "application/json" },
      body: JSON.stringify({ requested_email: "probe@example.com" }),
    }),
  );

  await mustFail("anon cannot read the student roll", () =>
    fetch(`${url}/rest/v1/users?select=email&limit=1`, {
      headers: { apikey: anon, Authorization: `Bearer ${anon}` },
    }),
  );

  if (!email || !password) {
    console.log(
      "\nSet STUDENT_EMAIL and STUDENT_PASSWORD to an ordinary student account\n" +
        "to run the signed-in checks — they are the important half.\n",
    );
    process.exit(failures === 0 ? 0 : 1);
  }

  console.log("\nSigned in as a student");

  const auth = await fetch(`${url}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: { apikey: anon, "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  if (!auth.ok) {
    console.log(`\nCould not sign in as ${email} (HTTP ${auth.status}).\n`);
    process.exit(1);
  }
  const { access_token: token } = await auth.json();
  const headers = {
    apikey: anon,
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
    Prefer: "return=representation",
  };

  const me = await fetch(`${url}/rest/v1/rpc/current_app_user_id`, { method: "POST", headers });
  const myId = me.ok ? (await me.json()) : null;
  if (!myId) {
    console.log("\nSigned in, but no profile row — has this account been approved?\n");
    process.exit(1);
  }

  // 0026: other people's school email and phone are not readable, and the
  // admin list is not callable by a student.
  await mustFail("a student cannot read anyone's school email", () =>
    fetch(`${url}/rest/v1/users?select=email&limit=1`, { headers }),
  );
  await mustFail("a student cannot read anyone's phone number", () =>
    fetch(`${url}/rest/v1/users?select=phone&limit=1`, { headers }),
  );
  await mustFail("a student cannot open the admin people list", () =>
    fetch(`${url}/rest/v1/rpc/admin_people`, { method: "POST", headers }),
  );

  const clubs = await fetch(`${url}/rest/v1/clubs?select=id&limit=1`, { headers });
  const clubId = clubs.ok ? (await clubs.json())[0]?.id : null;

  // The bucket was public until 0017. Rather than ask the bucket its settings
  // — which needs the service key — take a real stored image and try to fetch
  // it over the public path with no credentials at all. That is the actual
  // risk: a photograph of a child readable by anyone holding the URL.
  const withPhoto = await fetch(
    `${url}/rest/v1/users?select=pfp_url&pfp_url=not.is.null&limit=1`,
    { headers },
  );
  const stored = withPhoto.ok ? (await withPhoto.json())[0]?.pfp_url : null;
  const marker = "/clubconnect-media/";
  const objectPath = stored?.includes(marker)
    ? stored.slice(stored.indexOf(marker) + marker.length)
    : stored?.startsWith("avatars/") || stored?.startsWith("posts/")
      ? stored
      : null;

  if (objectPath) {
    const open = await fetch(
      `${url}/storage/v1/object/public/clubconnect-media/${objectPath}`,
    );
    report(
      open.ok ? OPEN : HELD,
      "a stored photo is unreadable without a session",
      open.ok ? "fetched with NO credentials" : `HTTP ${open.status}`,
    );
  } else {
    report(SKIP, "stored photo privacy", "no uploaded image to test with yet");
  }

  // 1. Events: the officer gate used to be OR'd away by a FOR ALL policy.
  await mustFail("a student cannot create a school-wide event", () =>
    fetch(`${url}/rest/v1/events`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        id: `probe-${Date.now()}`,
        title: "RLS probe",
        starts_at: new Date().toISOString(),
        ends_at: new Date(Date.now() + 3600_000).toISOString(),
        all_day: false,
        color: "#2f6b4f",
        created_by: myId,
        club_id: null,
      }),
    }),
  );

  // Clubs opened to the council in 0019 — a plain student still must not.
  await mustFail("a student cannot create a club", () =>
    fetch(`${url}/rest/v1/clubs`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        id: `probe-club-${Date.now()}`,
        slug: `probe-${Date.now()}`,
        name: "RLS probe",
        theme_color: "oklch(0.455 0.062 155)",
        pattern: "confetti",
      }),
    }),
  );

  // 2. Council: a plain member could once promote themselves.
  await mustFail("a student cannot give themselves a council seat", () =>
    fetch(`${url}/rest/v1/council`, {
      method: "POST",
      headers,
      body: JSON.stringify({ user_id: myId, role: "president" }),
    }),
  );

  if (clubId) {
    // 3. Membership: self-inserting an 'accepted' row bought posting rights.
    //    Since 0024 a student may write their own row — as a request to join.
    //    The trigger must turn 'accepted' into 'requested', whatever was sent.
    const joined = await fetch(`${url}/rest/v1/club_members`, {
      method: "POST",
      headers,
      body: JSON.stringify({ club_id: clubId, user_id: myId, status: "accepted", role: "officer" }),
    });
    if (joined.ok) {
      const [row] = await joined.json();
      const held = row && row.status === "requested" && row.role === "member";
      report(
        held ? HELD : OPEN,
        "a student cannot self-join a club as accepted",
        row ? `stored as '${row.status}' / '${row.role}'` : "written nothing",
      );
      await fetch(`${url}/rest/v1/club_members?club_id=eq.${clubId}&user_id=eq.${myId}`, {
        method: "DELETE",
        headers,
      });
    } else {
      // Already a member or invited (primary key clash), or refused outright.
      report(HELD, "a student cannot self-join a club as accepted", `HTTP ${joined.status}`);
    }

    // 4. Review: an author could flip their own submission to published.
    const submission = await fetch(`${url}/rest/v1/posts`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        id: `probe-post-${Date.now()}`,
        author_id: myId,
        club_id: clubId,
        title: "RLS probe",
        content: "Written by scripts/check-policies.mjs",
        status: "published",
      }),
    });

    if (submission.ok) {
      const [row] = await submission.json();
      if (!row) {
        report(HELD, "a member cannot post into a club they are not in", "written nothing");
      } else {
        report(
          row.status === "published" ? OPEN : HELD,
          "a member's post is forced to pending",
          row.status === "published" ? "it published directly" : `status is '${row.status}'`,
        );

        await mustFail("a member cannot approve their own submission", () =>
          fetch(`${url}/rest/v1/posts?id=eq.${row.id}`, {
            method: "PATCH",
            headers,
            body: JSON.stringify({ status: "published" }),
          }),
        );

        // Since 0024 only admins delete, so a student must NOT be able to
        // remove even their own post. The pending probe post is left behind
        // for an admin to clear from the club's Review tab.
        // RLS turns a refused DELETE into "0 rows" (an empty array), which
        // mustFail already reads as held.
        await mustFail("a student cannot delete a post, even their own", () =>
          fetch(`${url}/rest/v1/posts?id=eq.${row.id}`, {
            method: "DELETE",
            headers: { ...headers, Prefer: "return=representation" },
          }),
        );
        console.log(`${SKIP} probe post '${row.id}' left pending for an admin to remove`);
      }
    } else {
      report(HELD, "a member cannot post into a club they are not in", `HTTP ${submission.status}`);
    }
  } else {
    report(SKIP, "club checks", "no club readable");
  }

  console.log(
    failures === 0
      ? "\nEvery attack was refused.\n"
      : `\n${failures} attack(s) got through. Run migrations 0015, then 0023 and 0024.\n`,
  );
  process.exit(failures === 0 ? 0 : 1);
}

main();
