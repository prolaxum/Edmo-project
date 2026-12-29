import { allocationIssue, timeIssue } from "./validation.ts";
import { z } from "zod";
import {
  briefSchema,
  dollars,
  recommend,
  totals,
  checks,
  templates,
} from "./content.ts";
import type { Brief, Asset, Option, Generator } from "./content.ts";

export class RuleError extends Error {
  status: number;
  constructor(message: string, status = 422) {
    super(message);
    this.status = status;
  }
}
export function authorize(role: string) {
  if (role !== "Marketing")
    throw new RuleError("Marketing access required.", 403);
}
const index = z.number().int().min(0).max(6);
const allocation = z
  .array(z.object({ selected: z.boolean(), budget: dollars }).strict())
  .length(5);
const command = z.discriminatedUnion("action", [
  z.object({ action: z.literal("restartExpired") }).strict(),
  z.object({ action: z.literal("brief"), brief: briefSchema }).strict(),
  z.object({ action: z.literal("allocate"), allocation }).strict(),
  z.object({ action: z.literal("plan") }).strict(),
  z
    .object({
      action: z.literal("edit"),
      index,
      headline: z.string().max(1000),
      description: z.string().max(2000),
      consent: z.boolean().optional(),
    })
    .strict(),
  z.object({ action: z.literal("regenerate"), index }).strict(),
  z.object({ action: z.literal("approve"), index }).strict(),
  z.object({ action: z.literal("launch"), confirm: z.literal(true) }).strict(),
  z.object({ action: z.literal("new") }).strict(),
]);
export type Command = z.infer<typeof command>;
export type RecordSet = {
  brief?: Brief;
  options: Option[];
  assets: Asset[];
  live?: string;
  audit: { user: string; at: string; action: string; title: string }[];
};
export const initial = (): RecordSet => ({
  options: [],
  assets: [],
  audit: [],
});
export const actor = "maya@example.edu";

export async function transition(
  previous: RecordSet,
  input: unknown,
  generator: Generator = templates,
) {
  const c = command.parse(input);
  const s = structuredClone(previous);
  function log(action: string) {
    s.audit.unshift({
      user: actor,
      at: new Date().toISOString(),
      action,
      title: s.brief?.title || "",
    });
  }
  if (c.action === "new") {
    if (!s.live) throw new RuleError("Finish this campaign first.");
    return { ...initial(), audit: s.audit };
  }
  if (s.live) throw new RuleError("A launched campaign is locked.");
  if (c.action === "brief") {
    if (s.assets.length) throw new RuleError("Plan already approved.");
    const problem = timeIssue(c.brief);
    if (problem) throw new RuleError(problem);
    logBrief(s, c.brief, log);
    return s;
  }
  const b = s.brief;
  if (!b) throw new RuleError("Save an event brief first.");
  const timing = timeIssue(b);
  if (c.action === "restartExpired") {
    if (!timing) throw new RuleError("The event is still upcoming.");
    log("Reopened expired event for rescheduling · approvals cleared");
    return { ...initial(), brief: b, options: recommend(b), audit: s.audit };
  }
  if (timing) throw new RuleError(timing);
  if (c.action === "allocate" || c.action === "plan") {
    if (s.assets.length) throw new RuleError("Plan already approved.");
    if (c.action === "allocate") {
      s.options.forEach((o, i) => Object.assign(o, c.allocation[i]));
      const problem = allocationIssue(s.options, b.budget);
      if (problem) throw new RuleError(problem);
      log(
        "Edited selection and budgets · " +
          s.options
            .map((o) => o.name + " " + (o.selected ? "$" + o.budget : "off"))
            .join(", "),
      );
    } else {
      const problem = allocationIssue(s.options, b.budget);
      if (problem) throw new RuleError(problem);
      const { selected } = totals(s.options);
      const names = [
        ...selected.map((o) => o.name),
        "Landing page",
        "Registration form",
      ];
      s.assets = await Promise.all(
        names.map(async (name) => ({
          ...(await generator.draft(b, name, 1)),
          name,
          version: 1,
          approved: false,
        })),
      );
      log(
        "Approved plan · " +
          selected.map((o) => o.name + " $" + o.budget).join(", "),
      );
    }
    return s;
  }
  if (!s.assets.length) throw new RuleError("Approve the plan first.");
  if (c.action === "launch") {
    if (!s.assets.every((a) => a.approved && !checks(a).length))
      throw new RuleError("All assets need valid approval.");
    s.live = new Date().toISOString();
    log("Launched simulation · " + s.assets.map((a) => a.name).join(", "));
    return s;
  }
  const a = s.assets[c.index];
  if (!a) throw new RuleError("Asset not found.");
  if (c.action === "approve") {
    const errors = checks(a);
    if (errors.length) throw new RuleError(errors.join(" "));
    if (a.approved) throw new RuleError("Already approved.");
    a.approved = true;
    log("Approved " + a.name + " v" + a.version);
  } else {
    a.approved = false;
    a.version++;
    if (c.action === "regenerate") {
      const copy = await generator.draft(b, a.name, a.version);
      Object.assign(a, copy);
      log("Regenerated " + a.name + " v" + a.version);
    } else {
      a.headline = c.headline;
      a.description = c.description;
      if (a.name === "Registration form") a.consent = c.consent === true;
      log("Edited " + a.name + " v" + a.version);
    }
  }
  return s;
}
function logBrief(s: RecordSet, brief: Brief, log: (action: string) => void) {
  const editing = !!s.brief;
  s.brief = brief;
  s.options = recommend(brief);
  log(editing ? "Edited event brief" : "Created event brief");
}
