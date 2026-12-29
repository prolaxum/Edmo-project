import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { serve } from "../domain/http.ts";
import { checks, recommend, totals } from "../domain/content.ts";
import { initial, transition } from "../domain/planner.ts";

const brief = {
  type: "Webinar",
  program: "Online MBA",
  title: "MBA Q&A",
  audience: "Working professionals",
  date: "2090-01-14",
  time: "18:00",
  goal: 150,
  budget: 4000,
};
const first = await transition(initial(), { action: "brief", brief });
const plan = await transition(first, { action: "plan" });
const search = plan.assets[0];
const launch = { action: "launch", confirm: true };
const approve = (index) => ({ action: "approve", index });
const edit = {
  action: "edit",
  index: 0,
  headline: "Join us",
  description: "Ask questions.",
};
let ready = plan;
for (const i of plan.assets.keys()) ready = await transition(ready, approve(i));

test("Google accepts 30/90 exactly", () =>
  assert.deepEqual(
    checks({
      ...search,
      headline: "a".repeat(30),
      description: "b".repeat(90),
    }),
    [],
  ));
for (const [field, n] of [
  ["headline", 31],
  ["description", 91],
]) {
  test("Google blocks " + field + " at " + n, async () => {
    const s = await transition(plan, { ...edit, [field]: "a".repeat(n) });
    await assert.rejects(transition(s, approve(0)), /Shorten/);
  });
}
for (const phrase of [
  "Guaranteed admission",
  "You’ll land a job",
  "100% placement",
  "We promise a degree",
  "You will be admitted",
]) {
  test("Blocks " + phrase, async () => {
    const s = await transition(plan, { ...edit, description: phrase });
    await assert.rejects(transition(s, approve(0)), /promises/);
  });
}
test("Consent is mandatory on the shared form", async () => {
  const index = plan.assets.length - 1;
  const s = await transition(plan, { ...edit, index, consent: false });
  await assert.rejects(transition(s, approve(index)), /consent/);
});
test("Only funded channels and two shared assets", () => {
  assert.deepEqual(
    plan.assets.map((a) => a.name),
    [
      "Google Search",
      "LinkedIn",
      "Meta",
      "Retargeting",
      "Landing page",
      "Registration form",
    ],
  );
});
test("Estimates floor independently and exclude unchecked channels", () => {
  const options = recommend(brief);
  options[4].budget = 5000;
  const t = totals(options);
  assert.equal(t.spend, 4000);
  assert.equal(t.registrations, 43 + 25 + 40 + 37);
});
for (const budget of [0, 5000]) {
  test("Reject allocation with each channel at " + budget, async () => {
    await assert.rejects(
      transition(first, {
        action: "allocate",
        allocation: first.options.map(() => ({ budget, selected: budget > 0 })),
      }),
      /fund|budget/,
    );
  });
}
test("Server rejects injected cost and approval fields", async () => {
  await assert.rejects(transition(first, { action: "plan", cpr: 1 }));
  await assert.rejects(transition(plan, { ...edit, approved: true }));
});
test("Cannot approve before planning", () =>
  assert.rejects(transition(first, approve(0)), /plan first/));
test("Cannot launch zero assets", () =>
  assert.rejects(transition(first, launch), /plan first/));
test("Confirm flag required", () =>
  assert.rejects(transition(ready, { action: "launch" })));
test("Launch revalidates previously approved content", () => {
  const s = structuredClone(ready);
  s.assets[2].headline = "Guaranteed admission";
  return assert.rejects(transition(s, launch), /valid approval/);
});
for (const change of [edit, { action: "regenerate", index: 0 }]) {
  test(change.action + " revokes only the affected approval", async () => {
    const s = await transition(ready, change);
    assert.equal(s.assets[0].approved, false);
    assert.equal(s.assets[1].approved, true);
    await assert.rejects(transition(s, launch), /valid approval/);
  });
}
test("Launch logs actor and time and is idempotency guarded", async () => {
  const s = await transition(ready, launch);
  assert.ok(s.live);
  assert.match(s.audit[0].user, /@example.edu$/);
  assert.ok(Date.parse(s.audit[0].at));
  assert.match(s.audit[0].action, /Launched/);
  await assert.rejects(transition(s, launch), /locked/);
});

// Exercise the actual HTTP handler and migration using an in-memory SQLite D1 adapter.
function workspace() {
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync("drizzle/0000_rich_skaar.sql", "utf8"));
  const DB = {
    prepare(sql) {
      return {
        bind(...args) {
          const stmt = db.prepare(sql);
          return {
            first: () => stmt.get(...args),
            run: () => ({ meta: stmt.run(...args) }),
          };
        },
      };
    },
    batch(queries) {
      return queries.map((q) => q.run());
    },
  };
  return (cookie = "", body, query = "") =>
    serve(
      new Request("https://example.edu/api/planner" + query, {
        headers: {
          cookie,
          "Content-Type": "application/json",
          "x-role": "Marketing",
        },
        ...(body ? { method: "POST", body: JSON.stringify(body) } : {}),
      }),
      { DB },
    );
}
const cookie = (r) => r.headers.get("set-cookie").split(";")[0];
test("Anonymous read denied", async () =>
  assert.equal((await workspace()()).status, 401));
test("Admissions cannot read, write or self-promote with the advisor token", async () => {
  const call = workspace();
  const session = cookie(await call("", { action: "start" }));
  const owner = cookie(await call(session, { action: "advisor" }));
  for (const body of [
    undefined,
    { revision: 0, command: { action: "brief", brief } },
    { action: "restore" },
    { action: "start" },
  ]) {
    assert.equal((await call(session, body)).status, 403);
  }
  assert.equal(
    (await call(session + "; " + owner, { action: "restore" })).status,
    200,
  );
});
test("Marketing persists edits, rejects stale writes and isolates sessions", async () => {
  const call = workspace();
  const one = cookie(await call("", { action: "start" })),
    two = cookie(await call("", { action: "start" }));
  const command = { revision: 0, command: { action: "brief", brief } };
  assert.equal((await call(one, command)).status, 200);
  assert.equal((await call(one, command)).status, 409);
  assert.deepEqual((await (await call(one)).json()).state.brief, brief);
  assert.equal((await (await call(two)).json()).state.brief, undefined);
});

import { suggestTransfer } from "../domain/content.ts";
test("Budget suggestion closes the default gap without extra spend", () => {
  const options = recommend(brief);
  const tip = suggestTransfer(options, 150);
  assert.ok(tip);
  tip.from.budget -= tip.amount;
  tip.to.budget += tip.amount;
  assert.equal(totals(options).spend, 4000);
  assert.equal(totals(options).registrations, tip.forecast);
  assert.ok(tip.forecast >= 150);
  assert.equal(suggestTransfer(options, 150), undefined);
});

test("Chat previews cannot change revisions, bypass access or overwrite a newer brief", async () => {
  const call = workspace();
  const session = cookie(await call("", { action: "start" }));
  const preview = {
    action: "interpret",
    text: "Plan a webinar for the Online MBA on 2090-01-14 with $4,000",
    revision: 0,
  };
  const { command } = await (await call(session, preview)).json();
  assert.equal(command.action, "brief");
  assert.deepEqual(await (await call(session)).json(), {
    state: initial(),
    revision: 0,
  });
  assert.equal(
    (await call(session, { ...preview, text: "x".repeat(501) })).status,
    400,
  );
  assert.equal((await call(session, { revision: 0, command })).status, 200);
  assert.equal((await call(session, preview)).status, 409);
  const approval = await (
    await call(session, { ...preview, revision: 1, text: "Approve plan" })
  ).json();
  assert.equal(approval.command.action, "plan");
  assert.equal(
    (await call(session, { revision: 1, command: { action: "brief", brief } }))
      .status,
    200,
  );
  assert.equal(
    (await call(session, { revision: 1, command: approval.command })).status,
    409,
  );
  await call(session, { action: "advisor" });
  assert.equal((await call(session, { ...preview, revision: 2 })).status, 403);
});
