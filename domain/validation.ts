import { briefSchema, totals } from "./content.ts";
import type { Brief, Option } from "./content.ts";

const eastern = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/New_York",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

export function easternClock(instant: Date) {
  const parts = Object.fromEntries(
    eastern.formatToParts(instant).map((p) => [p.type, p.value]),
  );
  return (
    parts.year +
    "-" +
    parts.month +
    "-" +
    parts.day +
    "T" +
    parts.hour +
    ":" +
    parts.minute
  );
}

// Modern Eastern time is UTC−4 or UTC−5. Round-tripping distinguishes
// nonexistent spring times and repeated fall times without guessing a fold.
export function timeIssue(
  event: Pick<Brief, "date" | "time">,
  now = new Date(),
) {
  const wall = event.date + "T" + event.time;
  const matches = ["-04:00", "-05:00"]
    .map((offset) => new Date(wall + offset))
    .filter((d) => Number.isFinite(d.valueOf()) && easternClock(d) === wall);
  if (matches.length === 0)
    return "Choose a valid Eastern time. The clock skips an hour in spring.";
  if (matches.length > 1)
    return "This hour occurs twice in Eastern time. Choose a time outside the clock change.";
  if (matches[0] <= now)
    return "Choose a future event date and time in Eastern time.";
}

export function briefIssue(b: Brief, now = new Date()) {
  const parsed = briefSchema.safeParse(b);
  if (!parsed.success) {
    const field = parsed.error.issues[0].path[0];
    if (field === "budget" || field === "goal")
      return "Use a whole number from 1 to 1,000,000 for the " + field + ".";
    if (field === "date" || field === "time")
      return "Enter a valid event date and time.";
    return "Enter a " + field + " between 1 and 100 characters.";
  }
  return timeIssue(b, now);
}

export function allocationIssue(options: Option[], cap: number) {
  if (
    options.some(
      (o) => !Number.isInteger(o.budget) || o.budget < 0 || o.budget > 1000000,
    )
  )
    return "Use whole dollar amounts from 0 to 1,000,000.";
  const { selected, spend } = totals(options);
  if (!selected.length || selected.some((o) => !o.budget))
    return "Select at least one channel and fund each selection.";
  if (spend > cap)
    return (
      "Reduce selected spending by $" +
      (spend - cap).toLocaleString("en-US") +
      " to stay within budget."
    );
}
