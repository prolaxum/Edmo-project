import {
  checks,
  consentText,
  suggestTransfer,
  totals,
  type Brief,
  type Option,
} from "./content.ts";
import type { Command, RecordSet } from "./planner.ts";
import { allocationIssue, timeIssue } from "./validation.ts";
import { parseBrief, extractBrief } from "./brief-parser.ts";

export type Proposal = {
  message: string;
  detail?: string;
  label?: string;
  command?: Command;
};
const dollars = (n: number) => "$" + n.toLocaleString("en-US");
const mix = (options: Option[]) => {
  const { selected, registrations, spend } = totals(options);
  return [
    ...selected.map(
      (o) =>
        o.name +
        " · " +
        dollars(o.budget) +
        " · " +
        Math.floor(o.budget / o.cpr) +
        " est.",
    ),
    dollars(spend) + " total · " + registrations + " estimated registrations",
  ].join("\n");
};
export function prompts(s: RecordSet) {
  if (s.live) return ["What went live?", "New campaign"];
  if (!s.brief)
    return [
      "Plan a webinar for the Online MBA on Jan 14 with $4,000",
      "Plan a campus tour for Biology tomorrow at 4 pm with $2,000",
    ];
  if (!s.assets.length)
    return ["Show forecast", "Optimize budget", "Approve plan"];
  const pending = s.assets.find((a) => !a.approved);
  return pending
    ? ["Approve " + pending.name, "Regenerate " + pending.name, "Status"]
    : ["Launch campaign", "Status"];
}

function allocation(options: Option[], b: Brief): Proposal {
  const issue = allocationIssue(options, b.budget);
  if (issue) return { message: issue };
  return {
    message: "Review the new allocation.",
    detail: mix(options),
    label: "Save allocation",
    command: {
      action: "allocate",
      allocation: options.map(({ selected, budget }) => ({ selected, budget })),
    },
  };
}
function findName<T extends { name: string }>(items: T[], text: string) {
  const names = items.filter(
    (item) =>
      text.includes(item.name.toLowerCase()) ||
      (item.name === "Google Search" && /\bgoogle\b/.test(text)) ||
      (item.name === "Registration form" && /\bform\b/.test(text)) ||
      (item.name === "Landing page" && /\blanding\b/.test(text)),
  );
  return names.length === 1 ? items.indexOf(names[0]) : -1;
}

export async function propose(
  s: RecordSet,
  text: string,
  prior?: Brief,
  key?: string,
): Promise<Proposal> {
  const q = text
    .trim()
    .toLowerCase()
    .replace(/[.!?]+$/, "");
  const b = s.brief;
  if (s.live) {
    if (/^(?:start a |start )?new campaign$/.test(q))
      return {
        message:
          "Start a new campaign? This launch will stay in Campaigns with its audit history.",
        label: "Start new campaign",
        command: { action: "new" },
      };
    return {
      message: "Live in simulation · " + b?.title,
      detail: s.assets.map((a) => a.name + " · v" + a.version).join("\n"),
    };
  }
  if (
    b &&
    /^(?:show |what is (?:the )?)?(?:status|forecast|plan|summary)$/.test(q)
  ) {
    return {
      message: b.title + " · Goal " + b.goal,
      detail:
        mix(s.options) +
        (s.assets.length
          ? "\n" +
            s.assets.filter((a) => a.approved).length +
            " of " +
            s.assets.length +
            " approved"
          : ""),
    };
  }
  if (b && !s.assets.length) {
    if (/^(?:please )?(?:approve (?:the )?plan|generate drafts)$/.test(q)) {
      const issue = allocationIssue(s.options, b.budget) || timeIssue(b);
      if (issue) return { message: issue };
      return {
        message:
          "Approving locks this allocation and generates drafts for " +
          b.title +
          ".",
        detail: mix(s.options),
        label: "Confirm plan approval",
        command: { action: "plan" },
      };
    }
    if (/^(?:optimize|optimise|rebalance|close the gap)/.test(q)) {
      const tip = suggestTransfer(s.options, b.goal);
      if (!tip)
        return {
          message:
            totals(s.options).registrations >= b.goal
              ? "Your forecast already meets the goal."
              : "No single transfer within the 25% limit meets the goal. Try editing the channel mix.",
        };
      return allocation(
        s.options.map((o) => ({
          ...o,
          budget:
            o.budget +
            (o === tip.from ? -tip.amount : o === tip.to ? tip.amount : 0),
        })),
        b,
      );
    }
    const i = findName(s.options, q);
    if (
      i >= 0 &&
      /^(?:select|add|remove|exclude|set|allocate|disable|enable)\b/.test(q)
    ) {
      const amount = q.match(/(?:^|\s)\$?(\d{1,3}(?:,\d{3})+|\d+)$/)?.[1];
      if (/[0-9]/.test(q) && !amount)
        return {
          message:
            "Use whole, nonnegative dollars, for example “Set Meta to $500”.",
        };
      const off = /^(?:remove|exclude|disable)/.test(q);
      if (!amount && !off && !/^(?:enable|select|add)/.test(q))
        return { message: "Try “Set Meta to $500”." };
      return allocation(
        s.options.map((o, j) =>
          j !== i
            ? o
            : {
                ...o,
                selected: !off,
                budget: amount ? Number(amount.replaceAll(",", "")) : o.budget,
              },
        ),
        b,
      );
    }
  }
  if (!s.assets.length) {
    if (
      !/\b(?:plan|webinar|open house|campus tour|information session|workshop|budget|goal|audience|reschedule|targeting|at|program|change)\b|\$\d/.test(
        q,
      )
    )
      return {
        message:
          "Try one of the suggestions or describe an event with its date and budget.",
      };
    let result = parseBrief(text, prior ?? b);
    if (!result.brief && key) {
      try {
        result = await extractBrief(key, text, prior ?? b);
      } catch {
        /* Keep the offline guidance. */
      }
    }
    const next = result.brief;
    if (!next) return { message: result.message };
    if (b && !prior && JSON.stringify(next) === JSON.stringify(b))
      return {
        message:
          "Those details match the saved brief. Try “Show forecast” or “Approve plan”.",
      };
    return {
      message: result.message + (b ? " Rebuilding resets channel edits." : ""),
      detail: [
        next.title,
        next.type + " · " + next.program,
        next.date + " at " + next.time + " ET",
        next.audience,
        dollars(next.budget) + " · " + next.goal + " registrations",
      ].join("\n"),
      label: b ? "Rebuild plan" : "Generate plan",
      command: { action: "brief", brief: next },
    };
  }
  if (
    /^(?:please )?(?:launch|launch campaign|launch simulation|go live|launch the campaign)$/.test(
      q,
    )
  ) {
    const blocked = s.assets.filter((a) => !a.approved || checks(a).length);
    if (blocked.length)
      return {
        message: "Review these assets first.",
        detail: blocked.map((a) => a.name).join("\n"),
      };
    return {
      message:
        "Confirm simulated launch for " +
        b!.title +
        "? The campaign will lock. No money is spent.",
      detail: mix(s.options) + "\nLanding page and registration form included.",
      label: "Confirm launch",
      command: { action: "launch", confirm: true },
    };
  }
  const i = findName(s.assets, q);
  if (i < 0)
    return {
      message:
        "Name one asset at a time, such as “Approve Google Search”. You can also ask for status or launch.",
    };
  const a = s.assets[i];
  const copy =
    a.headline + "\n" + a.description + (a.consent ? "\n☐ " + consentText : "");
  if (/^(?:please )?approve\b/.test(q)) {
    if (a.approved) return { message: a.name + " is already approved." };
    const errors = checks(a);
    if (errors.length) return { message: errors.join(" ") };
    return {
      message: "Approve " + a.name + " v" + a.version + "?",
      detail: copy,
      label: "Confirm asset approval",
      command: { action: "approve", index: i },
    };
  }
  if (/^regenerate\b/.test(q))
    return {
      message: "Replace " + a.name + " and clear any previous approval?",
      detail: copy,
      label: "Regenerate draft",
      command: { action: "regenerate", index: i },
    };
  const edit = text.match(
    /^(?:change|set|edit) .+? (headline|description) (?:to |: ?)(.+)$/i,
  );
  if (edit) {
    const command: Command = {
      action: "edit",
      index: i,
      headline: a.headline,
      description: a.description,
      consent: a.consent,
    };
    if (edit[1].toLowerCase() === "headline") command.headline = edit[2];
    else command.description = edit[2];
    return {
      message: "Save changes to " + a.name + "? This clears approval.",
      detail: command.headline + "\n" + command.description,
      label: "Save draft",
      command,
    };
  }
  return {
    message:
      a.name + " · v" + a.version + (a.approved ? " · Approved" : " · Draft"),
    detail: copy,
  };
}
