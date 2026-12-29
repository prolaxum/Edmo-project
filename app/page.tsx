"use client";
import {
  allocationIssue,
  briefIssue,
  easternClock,
  timeIssue,
} from "../domain/validation";
import { ExportPlan } from "./ExportPlan";
import { StudentPreview } from "./StudentPreview";
import { CampaignHistory } from "./CampaignHistory";
import { ChannelChart } from "./ChannelChart";
import { Assistant } from "./Assistant";
import { WinterBackdrop, WinterCampus, WinterToggle } from "./Winter";
import { ThemeToggle } from "./ThemeToggle";
import { useEffect, useRef, useState } from "react";
import {
  Layers,
  Landmark,
  Archive,
  History,
  ChevronDown,
  Check,
  CalendarDays,
  Clock3,
  Users,
  Target,
  Wallet,
  ClipboardList,
  Sparkles,
  ShieldCheck,
  RotateCcw,
  LockKeyhole,
  Radio,
  CheckCircle2,
  X,
  TriangleAlert,
  Mail,
  Globe,
  PenLine,
  FileText,
  MonitorPlay,
  Search,
  BriefcaseBusiness,
  Infinity as MetaIcon,
} from "lucide-react";
import {
  checks,
  limits,
  totals,
  consentText,
  suggestTransfer,
} from "../domain/content";
import type { Brief, Asset, Option } from "../domain/content";
import type { RecordSet } from "../domain/planner";

const usd = (n: number) => "$" + n.toLocaleString("en-US");
const dateLabel = (s: string) =>
  s
    ? new Date(s + "T12:00").toLocaleDateString("en-US", {
        weekday: "short",
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "Date pending";
const sample = (): Brief => ({
  title: "Online MBA Information Session",
  type: "Webinar",
  program: "Online MBA",
  date: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
  time: "18:00",
  audience: "Working professionals",
  goal: 150,
  budget: 4000,
});
const steps = ["Event brief", "Channel plan", "Review assets", "Launch"];
type Result = { state: RecordSet; revision: number };
async function api(body?: object, path = "") {
  const response = await fetch(
    "/api/planner" + path,
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : { cache: "no-store" },
  );
  if (response.status === 401 && !body && path)
    return { role: "" } as Result & { role: string };
  const data = (await response.json()) as Result & {
    role: string;
    error: string;
  };
  if (!response.ok) throw Error(data.error);
  return data;
}
function stage(s: RecordSet) {
  return s.live ? 3 : s.assets.length ? 2 : s.brief ? 1 : 0;
}

export default function Planner() {
  const [result, setResult] = useState<Result>();
  const [role, setRole] = useState("");
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [menu, setMenu] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [panelKey, bumpPanel] = useState(0);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [audit, setAudit] = useState(false);
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    async function boot() {
      let identity = await api(undefined, "?identity=1");
      if (!identity.role) {
        await api({ action: "start" });
        identity = await api(undefined, "?identity=1");
      }
      setRole(identity.role);
      if (identity.role === "Marketing") {
        const r = await api();
        setResult(r);
        setStep(stage(r.state));
      }
    }
    boot().catch((e) => setError(e.message));
  }, []);
  function go(i: number) {
    setDirty(false);
    setError("");
    setStep(i);
    window.scrollTo(0, 0);
  }
  async function run(command: object, next?: number) {
    setBusy(true);
    setError("");
    try {
      const r = await api({ revision: result?.revision, command });
      setResult(r);
      if (next !== undefined) go(next);
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  }
  const advisor = role === "Admissions";
  async function swap() {
    try {
      await api({ action: advisor ? "restore" : "advisor" });
      location.reload();
    } catch (e) {
      setError((e as Error).message);
    }
  }
  const s = result?.state;
  return (
    <>
      <WinterBackdrop />
      <header>
        <nav>
          <strong className="logo">
            <Layers /> EDMO <span>360</span>
          </strong>
          <span className="school">
            <Landmark /> Connected University
          </span>
          <div className="grow" />
          <div className="appearance">
            <WinterToggle />
            <ThemeToggle />
          </div>
          {s && (
            <button
              className="quiet"
              aria-label="Campaign history"
              title="Campaign history"
              onClick={() => {
                setMenu(false);
                setHistoryOpen(true);
              }}
            >
              <Archive />
              Campaigns
            </button>
          )}
          {s && (
            <button
              aria-label="Audit log"
              className="quiet"
              onClick={() => setAudit(true)}
            >
              <History /> Audit log
            </button>
          )}
          {role && (
            <button
              className="person"
              onClick={() => setMenu(!menu)}
              aria-expanded={menu}
            >
              <b>{advisor ? "JL" : "MC"}</b>
              <span>
                {advisor ? "Jordan Lee" : "Maya Chen"}
                <small>{role}</small>
              </span>
              <ChevronDown />
            </button>
          )}
          {menu && (
            <div className="popover card">
              <small>Demo role</small>
              <button onClick={swap}>
                {advisor ? "Return to Marketing" : "View as Admissions advisor"}
              </button>
            </div>
          )}
        </nav>
      </header>
      <main>
        {error && (
          <div role="alert" className="warn">
            {error} <button onClick={() => location.reload()}>Reload</button>
          </div>
        )}
        {advisor ? (
          <section className="card center">
            <LockKeyhole />
            <h1>Marketing access required</h1>
            <p>Admissions advisors cannot view or change campaigns.</p>
            <button onClick={swap}>Return to Marketing</button>
          </section>
        ) : !s ? (
          !error && "Opening workspace…"
        ) : (
          <>
            <div className="row heading">
              <h1>Campaign planner</h1>
              <div className="heading-tools">
                <span className="badge">
                  <Radio />
                  Simulation
                </span>
                <Assistant
                  s={s}
                  revision={result!.revision}
                  busy={busy}
                  dirty={dirty}
                  apply={async (command) => {
                    const next =
                      command.action === "brief" ||
                      command.action === "allocate"
                        ? 1
                        : command.action === "launch"
                          ? 3
                          : command.action === "new"
                            ? 0
                            : 2;
                    const ok = await run(command, next);
                    if (ok) bumpPanel((n) => n + 1);
                    return ok;
                  }}
                />
              </div>
            </div>
            <ol>
              {steps.map((name, i) => (
                <li
                  key={name}
                  aria-current={step === i ? "step" : undefined}
                  className={
                    i < step || s.live ? "done" : step === i ? "current" : ""
                  }
                >
                  <b>{i < step || s.live ? <Check /> : i + 1}</b>
                  <span>{name}</span>
                </li>
              ))}
            </ol>
            {s.brief && step > 0 && !s.live && timeIssue(s.brief) && (
              <div className="warn">
                This event needs a new date. Reopening the brief resets its
                channel mix and clears drafts and approvals.
                <button
                  disabled={busy}
                  onClick={() => run({ action: "restartExpired" }, 0)}
                >
                  Reopen and reset plan
                </button>
              </div>
            )}
            <fieldset key={panelKey} disabled={busy}>
              {step === 0 && (
                <EventForm saved={s.brief} run={run} cancel={() => go(1)} />
              )}
              {step === 1 && (
                <Channels
                  setDirty={setDirty}
                  s={s}
                  run={run}
                  back={() => go(0)}
                />
              )}
              {step === 2 && (
                <Review
                  setDirty={setDirty}
                  s={s}
                  run={run}
                  next={() => go(3)}
                />
              )}
              {step === 3 && <Launch s={s} run={run} back={() => go(2)} />}
            </fieldset>
            {busy && (
              <div className="toast" role="status">
                Saving changes…
              </div>
            )}
            {historyOpen && (
              <CampaignHistory close={() => setHistoryOpen(false)} />
            )}
            {audit && (
              <Modal close={() => setAudit(false)} title="Audit log">
                {!s.audit.length && <p>No saved activity yet.</p>}
                {s.audit.map((entry, i) => (
                  <article key={i}>
                    <strong>{entry.action}</strong>
                    <p>{entry.title}</p>
                    <small>
                      {entry.user} · {new Date(entry.at).toLocaleString()}
                    </small>
                  </article>
                ))}
              </Modal>
            )}
          </>
        )}
      </main>
    </>
  );
}
type Run = (command: object, next?: number) => Promise<boolean>;
type Panel = { s: RecordSet; run: Run };
function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog className="card" ref={ref} onCancel={close}>
      <div className="row">
        <h2>{title}</h2>
        <button aria-label="Close" onClick={close}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
function EventForm({
  saved,
  run,
  cancel,
}: {
  saved?: Brief;
  run: Run;
  cancel: () => void;
}) {
  const [b, set] = useState(saved || sample);
  const [issue, setIssue] = useState("");
  const input = (key: keyof Brief) => ({
    required: true,
    value: b[key] || "",
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      set({
        ...b,
        [key]:
          typeof b[key] === "number" ? Number(e.target.value) : e.target.value,
      }),
  });
  return (
    <div className="split">
      <form
        className="card"
        onSubmit={(e) => {
          e.preventDefault();
          const problem = briefIssue(b);
          if (problem) {
            setIssue(problem);
            return;
          }
          run({ action: "brief", brief: b }, 1);
        }}
      >
        <h2>
          <ClipboardList /> Event brief
        </h2>
        <p>Tell us about your event to get channel recommendations.</p>
        <div className="fields">
          <label>
            Event type
            <select {...input("type")}>
              {[
                "Webinar",
                "Open house",
                "Campus tour",
                "Information session",
                "Workshop",
              ].map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
          <label>
            Program
            <input maxLength={100} {...input("program")} />
          </label>
          <label className="full">
            Event title
            <input maxLength={100} {...input("title")} />
          </label>
          <label>
            Event date
            <input
              type="date"
              min={easternClock(new Date()).slice(0, 10)}
              {...input("date")}
            />
          </label>
          <label>
            Start time (ET)
            <input type="time" {...input("time")} />
          </label>
          <label className="full">
            Target audience
            <input maxLength={100} {...input("audience")} />
          </label>
          <label>
            Registration goal
            <input type="number" min="1" max="1000000" {...input("goal")} />
          </label>
          <label>
            Paid budget (USD)
            <span className="currency">
              $
              <input type="number" min="1" max="1000000" {...input("budget")} />
            </span>
          </label>
        </div>
        {issue && briefIssue(b) && (
          <div role="alert" className="warn">
            {briefIssue(b)}
          </div>
        )}
        <div className="actions">
          {saved ? (
            <button type="button" onClick={cancel}>
              Cancel
            </button>
          ) : (
            <button
              type="button"
              onClick={() =>
                set({
                  ...sample(),
                  title: "",
                  program: "",
                  audience: "",
                  budget: 0,
                  goal: 0,
                  date: "",
                  time: "",
                })
              }
            >
              Clear form
            </button>
          )}
          <button className="primary">
            <Sparkles /> {saved ? "Rebuild plan" : "Generate plan"}
          </button>
        </div>
      </form>
      <aside>
        <div className="card ticket">
          <div className="art">
            <img src="/campus.svg" alt="" />
            <WinterCampus />
            <strong>Event preview</strong>
          </div>
          <section>
            <span className="tag">{b.type}</span>
            <h2>{b.title || "Untitled event"}</h2>
            <p>
              <CalendarDays />
              {dateLabel(b.date)}
            </p>
            <p>
              <Clock3 />
              {b.time
                ? new Date("2000-01-01T" + b.time).toLocaleTimeString("en-US", {
                    hour: "numeric",
                    minute: "2-digit",
                  }) + " ET"
                : "Time pending"}
            </p>
            <p>
              <Users />
              {b.audience || "Audience pending"}
            </p>
            <div className="metrics">
              <div>
                <small>
                  <Target /> Goal
                </small>
                <strong>{b.goal || 0}</strong> registrations
              </div>
              <div>
                <small>
                  <Wallet /> Paid budget
                </small>
                <strong>{usd(b.budget)}</strong> USD
              </div>
            </div>
          </section>
        </div>
        <p className="note">
          <ShieldCheck />
          You’ll review and approve every asset before simulated launch.
        </p>
      </aside>
    </div>
  );
}
const icons = [Search, BriefcaseBusiness, MetaIcon, Target, MonitorPlay];
function Summary({ options, b }: { options: Option[]; b: Brief }) {
  const { spend, registrations } = totals(options);
  return (
    <div className="card summary">
      <h2>Plan forecast</h2>
      <p>{b.title}</p>
      <article>
        Estimated registrations
        <h2>
          {registrations} <small>of {b.goal} goal</small>
        </h2>
        <progress
          aria-label="Estimated registrations against goal"
          value={registrations}
          max={b.goal}
        />
        <small>
          {registrations >= b.goal
            ? "Goal reached"
            : b.goal - registrations + " short of goal"}
        </small>
      </article>
      <article>
        Selected spend
        <h2>
          {usd(spend)} <small>of {usd(b.budget)}</small>
        </h2>
        {spend > b.budget && (
          <div className="warn">{usd(spend - b.budget)} over budget</div>
        )}
      </article>
      <ChannelChart options={options} />
      <small>
        Estimates use fictional costs. Each channel rounds down to whole
        registrations.
      </small>
    </div>
  );
}
function Channels({
  s,
  run,
  back,
  setDirty,
}: Panel & { back: () => void; setDirty: (value: boolean) => void }) {
  const [options, set] = useState(s.options);
  const problem = allocationIssue(options, s.brief!.budget);
  const tip = !problem ? suggestTransfer(options, s.brief!.goal) : undefined;
  const dirty = JSON.stringify(options) !== JSON.stringify(s.options);
  useEffect(() => setDirty(dirty), [dirty, setDirty]);
  function change(index: number, patch: Partial<Option>) {
    set(options.map((o, i) => (index === i ? { ...o, ...patch } : o)));
  }
  return (
    <div className="split">
      <div>
        <div className="row">
          <h2>Recommended channels</h2>
          <button disabled={dirty} onClick={back}>
            <PenLine /> Edit brief
          </button>
        </div>
        <p>
          Choose channels and adjust budgets. Approving locks the plan and
          creates drafts.
        </p>
        {options.map((o, i) => {
          const Icon = icons[i];
          return (
            <div
              key={o.name}
              className={"card option " + (o.selected ? "chosen" : "")}
            >
              <label className="line">
                <input
                  type="checkbox"
                  checked={o.selected}
                  onChange={() => change(i, { selected: !o.selected })}
                />
                <Icon />
                {o.name}
              </label>
              <p>
                <Users />
                {o.audience}
              </p>
              <p>{o.reason}</p>
              <div className="row">
                <label>
                  Budget ($)
                  <input
                    aria-label={o.name + " budget"}
                    type="number"
                    min="0"
                    max="1000000"
                    value={o.budget || ""}
                    placeholder="0"
                    onChange={(e) =>
                      change(i, { budget: Number(e.target.value) })
                    }
                  />
                </label>
                <small>÷ {usd(o.cpr)} per reg.</small>
                <strong>{Math.floor(o.budget / o.cpr)} est.</strong>
              </div>
            </div>
          );
        })}
      </div>
      <aside>
        <Summary options={options} b={s.brief!} />
        {tip && (
          <div className="tip">
            <strong>Reach the goal at the same spend</strong>
            <p>
              Move {usd(tip.amount)} from {tip.from.name} to {tip.to.name} for
              an estimated {tip.forecast} registrations.
            </p>
            <button
              onClick={() =>
                set(
                  options.map((o) => ({
                    ...o,
                    budget:
                      o.budget +
                      (o === tip.from
                        ? -tip.amount
                        : o === tip.to
                          ? tip.amount
                          : 0),
                  })),
                )
              }
            >
              Try this split
            </button>
          </div>
        )}
        {dirty ? (
          <button
            className="primary wide"
            disabled={!!problem}
            onClick={() =>
              run({
                action: "allocate",
                allocation: options.map(({ budget, selected }) => ({
                  budget,
                  selected,
                })),
              })
            }
          >
            Save allocation
          </button>
        ) : (
          <button
            className="primary wide"
            disabled={!!problem}
            onClick={() => run({ action: "plan" }, 2)}
          >
            <Check />
            Approve plan & draft
          </button>
        )}
        {dirty && (
          <button className="wide" onClick={() => set(s.options)}>
            Discard allocation edits
          </button>
        )}
        <ExportPlan s={s} dirty={dirty} />
        {problem && (
          <p role="alert" className="warn">
            {problem}
          </p>
        )}
      </aside>
    </div>
  );
}
function Review({
  s,
  run,
  next,
  setDirty,
}: Panel & { next: () => void; setDirty: (value: boolean) => void }) {
  const [i, set] = useState(0);
  const [draft, setDraft] = useState<Asset>();
  const a = draft || s.assets[i];
  const errors = checks(a);
  const count = s.assets.filter((o) => o.approved).length;
  const form = a.name === "Registration form";
  const dirty = !!draft;
  useEffect(() => setDirty(dirty), [dirty, setDirty]);
  return (
    <div className="split reverse">
      <div className="card">
        <h2>Campaign assets</h2>
        <p>
          {count} of {s.assets.length} approved
        </p>
        {s.assets.map((o, j) => (
          <button
            key={o.name}
            className={"asset " + (j === i ? "active" : "")}
            disabled={dirty}
            onClick={() => set(j)}
          >
            {o.approved ? (
              <CheckCircle2 />
            ) : checks(o).length ? (
              <TriangleAlert />
            ) : (
              <FileText />
            )}
            {o.name}
            <small>
              {o.approved ? "Approved" : checks(o).length ? "Fix" : "Draft"}
            </small>
          </button>
        ))}
        <button
          disabled={dirty || count !== s.assets.length}
          onClick={next}
          className="primary wide"
        >
          Review launch
        </button>
        <ExportPlan s={s} dirty={dirty} />
      </div>
      <section className="card">
        <div className="row">
          <h2>
            {form ? <Mail /> : <Globe />}
            {a.name}
          </h2>
          <small>Version {a.version}</small>
        </div>
        <p>{s.brief?.title}</p>
        {(["headline", "description"] as const).map((key, k) => (
          <label className="editor" key={key}>
            <span className="row">
              {k ? "Description" : "Headline"}
              <small>
                {[...a[key]].length} / {limits[a.name][k]}
              </small>
            </span>
            <textarea
              rows={k ? 4 : 2}
              maxLength={k ? 2000 : 1000}
              value={a[key]}
              onChange={(e) => setDraft({ ...a, [key]: e.target.value })}
            />
          </label>
        ))}
        {form && (
          <label className="line">
            <input
              type="checkbox"
              checked={a.consent}
              onChange={() => setDraft({ ...a, consent: !a.consent })}
            />
            Include email consent field
          </label>
        )}
        {errors.map((x) => (
          <div className="warn" key={x}>
            {x}
          </div>
        ))}
        {!errors.length && (
          <p className="pass">
            <ShieldCheck />
            All copy checks passed
          </p>
        )}
        {form || a.name === "Landing page" ? (
          <StudentPreview
            key={
              a.name +
              "-" +
              a.version +
              "-" +
              String(dirty) +
              "-" +
              String(a.consent)
            }
            asset={a}
            form={
              form ? a : s.assets.find((x) => x.name === "Registration form")!
            }
            brief={s.brief!}
          />
        ) : (
          <article>
            <small>Student preview</small>
            <h3>{a.headline}</h3>
            <p>{a.description}</p>
          </article>
        )}
        <div className="actions">
          {dirty ? (
            <>
              <button onClick={() => setDraft(undefined)}>Discard</button>
              <button
                className="primary"
                onClick={async () => {
                  if (
                    await run({
                      action: "edit",
                      index: i,
                      headline: a.headline,
                      description: a.description,
                      consent: a.consent,
                    })
                  )
                    setDraft(undefined);
                }}
              >
                Save changes
              </button>
            </>
          ) : (
            <>
              <button onClick={() => run({ action: "regenerate", index: i })}>
                <RotateCcw />
                Regenerate
              </button>
              <button
                className="primary"
                disabled={!!errors.length || a.approved}
                onClick={async () => {
                  if (await run({ action: "approve", index: i })) {
                    const j = s.assets.findIndex(
                      (o, k) => !o.approved && i !== k,
                    );
                    if (j >= 0) set(j);
                  }
                }}
              >
                <Check />
                {a.approved ? "Approved" : "Approve asset"}
              </button>
            </>
          )}
        </div>
        <small>Editing or regenerating clears approval for this asset.</small>
      </section>
    </div>
  );
}
function Launch({ s, run, back }: Panel & { back: () => void }) {
  const [confirm, setConfirm] = useState(false);
  return (
    <div className="split">
      <section className="card">
        <h2>
          <CheckCircle2 />
          {s.live ? "Simulation launched" : "Ready to launch"}
        </h2>
        <p>
          {s.live
            ? new Date(s.live).toLocaleString()
            : "Check the final assets and budget."}{" "}
          No ads will run or money will be spent.
        </p>
        {s.assets.map((a) => (
          <article key={a.name}>
            <div className="row">
              <strong>{a.name}</strong>
              <span className="tag">
                {s.live ? "Live · simulated" : "Approved"}
              </span>
            </div>
            <h3>{a.headline}</h3>
            <p>{a.description}</p>
            {a.consent && <small>Name · Email · {consentText}</small>}
          </article>
        ))}
      </section>
      <aside>
        <Summary b={s.brief!} options={s.options} />
        {s.live ? (
          <button
            className="primary wide"
            onClick={() => run({ action: "new" }, 0)}
          >
            Start a new campaign
          </button>
        ) : (
          <>
            <button className="primary wide" onClick={() => setConfirm(true)}>
              Launch simulation
            </button>
            <button className="wide" onClick={back}>
              Back to assets
            </button>
          </>
        )}
        <ExportPlan s={s} />
      </aside>
      {confirm && (
        <Modal
          title="Confirm simulated launch?"
          close={() => setConfirm(false)}
        >
          <p>
            Publish {s.assets.length} assets in simulation for {s.brief?.title}{" "}
            with {usd(totals(s.options).spend)} planned spend. This locks the
            campaign.
          </p>
          <div className="actions">
            <button onClick={() => setConfirm(false)}>Cancel</button>
            <button
              className="primary"
              onClick={() => {
                setConfirm(false);
                run({ action: "launch", confirm: true }, 3);
              }}
            >
              Confirm launch
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
