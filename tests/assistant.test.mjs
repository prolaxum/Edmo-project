import test from "node:test";
import assert from "node:assert/strict";
import { parseBrief, extractBrief } from "../domain/brief-parser.ts";
import { propose, prompts } from "../domain/assistant.ts";
import { initial, transition } from "../domain/planner.ts";
import { forecastRows, totals, checks } from "../domain/content.ts";
import { timeIssue, easternClock } from "../domain/validation.ts";

const now = new Date("2026-12-29T22:00:00Z");
const example = "Plan a webinar for the Online MBA on Jan 14 with $4,000";
const brief = {
  ...parseBrief(example, undefined, now).brief,
  date: "2090-01-14",
};
const first = await transition(initial(), { action: "brief", brief });
const plan = await transition(first, { action: "plan" });

test("The assignment prompt infers the next January and discloses defaults", () => {
  const r = parseBrief(example, undefined, now);
  assert.deepEqual(r.brief, {
    title: "Online MBA Webinar",
    type: "Webinar",
    program: "Online MBA",
    date: "2027-01-14",
    time: "18:00",
    budget: 4000,
    goal: 150,
    audience: "Prospective students",
  });
  assert.match(r.message, /missing/);
});
test("Refining a draft preserves the program, date and budget", async () => {
  const result = await propose(initial(), "Change goal to 200 at 5 pm", brief);
  assert.deepEqual(result.command.brief, {
    ...brief,
    goal: 200,
    time: "17:00",
  });
});
test("Tomorrow follows Eastern date even when UTC has crossed midnight", () => {
  const instant = new Date("2027-01-01T02:00:00Z");
  const b = parseBrief(
    "Plan a campus tour for Biology tomorrow at 4 pm with $2,000",
    undefined,
    instant,
  ).brief;
  assert.equal(b.date, "2027-01-01");
  assert.equal(b.time, "16:00");
  assert.equal(b.program, "Biology");
});
test("Incomplete briefs ask for details instead of proposing a write", async () => {
  assert.equal((await propose(initial(), "Plan a webinar")).command, undefined);
});
test("AI extraction cannot return an actionable approval", async (t) => {
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({
      choices: [
        {
          message: { content: JSON.stringify({ ...brief, action: "approve" }) },
        },
      ],
    }),
  );
  await assert.rejects(extractBrief("test-placeholder", "Plan an event"));
});
test("Offline parsing handles a real date and a decimal thousands abbreviation", () => {
  const b = parseBrief(
    "Plan a workshop for Nursing on 2029-04-23 at 10:30 am with $2.5k targeting nurses",
    undefined,
    now,
  ).brief;
  assert.equal(b.budget, 2500);
  assert.equal(b.time, "10:30");
  assert.equal(b.audience, "nurses");
});
test("Overdue events are rejected when saving and when confirming a stale launch", async () => {
  const expired = { ...brief, date: "2001-01-01" };
  await assert.rejects(
    transition(initial(), { action: "brief", brief: expired }),
    /future/,
  );
  const stale = {
    ...plan,
    brief: expired,
    assets: plan.assets.map((a) => ({ ...a, approved: true })),
  };
  await assert.rejects(
    transition(stale, { action: "launch", confirm: true }),
    /future/,
  );
  const reset = await transition(stale, { action: "restartExpired" });
  assert.equal(reset.assets.length, 0);
  assert.match(reset.audit[0].action, /expired/);
  await assert.rejects(
    transition(plan, { action: "restartExpired" }),
    /upcoming/,
  );
});
test("Eastern spring gap, fall overlap and same-minute start are rejected", () => {
  assert.match(timeIssue({ date: "2027-03-14", time: "02:30" }, now), /spring/);
  assert.match(timeIssue({ date: "2027-11-07", time: "01:30" }, now), /twice/);
  assert.equal(
    timeIssue({ date: "2027-03-14", time: "03:00" }, now),
    undefined,
  );
  assert.equal(easternClock(now), "2026-12-29T17:00");
  assert.match(timeIssue({ date: "2026-12-29", time: "17:00" }, now), /future/);
});
test("Negative, fractional and excessive budgets cannot reach saved state", async () => {
  for (const budget of [-1, 0, 0.5, 1_000_001]) {
    await assert.rejects(
      transition(initial(), { action: "brief", brief: { ...brief, budget } }),
    );
  }
  for (const text of [
    "Set Meta to -$10",
    "Set Meta to $1.50",
    "Set Meta to $5000",
  ]) {
    assert.equal((await propose(first, text)).command, undefined);
  }
});
test("Channel chart and forecast agree after a deselection and adjustment", async () => {
  const changed = await transition(
    first,
    (await propose(first, "Remove LinkedIn")).command,
  );
  const updated = await transition(
    changed,
    (await propose(changed, "Set Meta to $600")).command,
  );
  const rows = forecastRows(updated.options);
  assert.equal(rows.length, 3);
  assert.equal(rows.find((r) => r.name === "Meta").registrations, 30);
  assert.equal(
    rows.reduce((sum, r) => sum + r.registrations, 0),
    totals(updated.options).registrations,
  );
  assert.equal(
    rows.reduce((sum, r) => sum + r.budget, 0),
    totals(updated.options).spend,
  );
});
test("Chat optimization only changes the plan after confirmation", async () => {
  const before = structuredClone(first);
  const response = await propose(first, "Optimize budget");
  assert.deepEqual(first, before);
  const saved = await transition(first, response.command);
  assert.equal(totals(saved.options).spend, 4000);
  assert.equal(totals(saved.options).registrations, 150);
});
test("Ambiguous or bulk approval and early launch yield no command", async () => {
  for (const text of [
    "Approve all",
    "Approve Google and Meta",
    "Launch campaign",
    "Status",
  ]) {
    assert.equal((await propose(plan, text)).command, undefined);
  }
});
test("An invalid edit cannot be approved via chat and regeneration is audited", async () => {
  const edit = await propose(
    plan,
    "Set Google headline to Guaranteed admission",
  );
  const edited = await transition(plan, edit.command);
  assert.ok(checks(edited.assets[0]).length);
  assert.equal((await propose(edited, "Approve Google")).command, undefined);
  const undo = await propose(edited, "Regenerate Google");
  const updated = await transition(edited, undo.command);
  assert.equal(updated.assets[0].approved, false);
  assert.match(updated.audit[0].action, /Regenerated Google/);
});
test("One proposal per approval and explicit launch confirm drive the entire flow", async () => {
  let state = first;
  const preview = await propose(state, "Approve plan");
  assert.equal(state.assets.length, 0);
  assert.match(preview.label, /Confirm/);
  state = await transition(state, preview.command);
  for (const asset of state.assets) {
    const response = await propose(state, prompts(state)[0]);
    assert.equal(response.label, "Confirm asset approval");
    assert.ok(response.detail.includes(asset.headline));
    assert.equal(asset.approved, false);
    state = await transition(state, response.command);
  }
  const launch = await propose(state, "Launch campaign");
  assert.equal(state.live, undefined);
  assert.equal(launch.label, "Confirm launch");
  const live = await transition(state, launch.command);
  assert.match(
    (await propose(live, "What went live?")).detail,
    /Registration form/,
  );
  assert.equal(
    live.audit.filter((a) => a.action.startsWith("Approved")).length,
    7,
  );
});
