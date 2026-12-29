import { ExportPlan } from "./ExportPlan";
import { useEffect, useRef, useState } from "react";
import { Archive, CalendarDays, Search, X, ChevronRight } from "lucide-react";
import { consentText, totals } from "../domain/content";
import type { Campaign, HistoryPage, LaunchSummary } from "../domain/history";

async function read<T>(
  params: URLSearchParams,
  signal?: AbortSignal,
): Promise<T> {
  const response = await fetch("/api/planner?" + params, {
    cache: "no-store",
    signal,
  });
  if (!response.ok)
    throw Error(
      "Couldn't open campaign history. Try again or reload the page.",
    );
  return (await response.json()) as T;
}
const usd = (n: number) => "$" + n.toLocaleString("en-US");
const stamp = (s: string) =>
  new Date(s).toLocaleString("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  });

export function CampaignHistory({ close }: { close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [q, setQ] = useState("");
  const [items, setItems] = useState<LaunchSummary[]>([]);
  const [page, setPage] = useState<number>();
  const [more, setMore] = useState(false);
  const [pending, setPending] = useState(true);
  const [detail, setDetail] = useState<Campaign>();
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    setPending(true);
    setError("");
    const params = new URLSearchParams({ history: "1", q });
    if (page) params.set("before", String(page));
    const timer = setTimeout(
      async () => {
        try {
          const reply = await read<HistoryPage>(params, controller.signal);
          if (!controller.signal.aborted) {
            setItems((prev) =>
              page ? [...prev, ...reply.items] : reply.items,
            );
            setMore(reply.more);
          }
        } catch (e) {
          if (!controller.signal.aborted) setError((e as Error).message);
        } finally {
          if (!controller.signal.aborted) setPending(false);
        }
      },
      q ? 180 : 0,
    );
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [q, page, retry]);
  async function inspect(id: string) {
    setPending(true);
    setError("");
    try {
      setDetail(await read<Campaign>(new URLSearchParams({ launch: id })));
      ref.current?.scrollTo(0, 0);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setPending(false);
    }
  }
  return (
    <dialog
      aria-label="Campaign history"
      className="card campaign-history"
      ref={ref}
      onCancel={close}
    >
      <div className="row">
        <h2>
          <Archive />
          Campaign history
        </h2>
        <button onClick={close} aria-label="Close history">
          <X />
        </button>
      </div>
      {detail ? (
        <>
          <div className="row history-tools">
            <button onClick={() => setDetail(undefined)}>All campaigns</button>
            <span className="tag">Live · simulated</span>
          </div>
          <Snapshot s={detail} />
        </>
      ) : (
        <>
          <p>
            Review past launches in this workspace. Saved plans stay locked.
          </p>
          <label className="archive-search">
            <Search />
            <input
              type="search"
              placeholder="Search by event or program"
              aria-label="Search campaigns"
              value={q}
              onChange={(e) => {
                setPage(undefined);
                setItems([]);
                setQ(e.target.value);
              }}
            />
          </label>
          {error ? (
            <div className="warn" role="alert">
              {error}
              <button
                onClick={() => {
                  setPage(undefined);
                  setRetry((n) => n + 1);
                }}
              >
                Retry
              </button>
            </div>
          ) : (
            <>
              {items.map((r) => (
                <button
                  disabled={pending}
                  className="history-row"
                  key={r.id}
                  onClick={() => inspect(r.id)}
                >
                  <span>
                    <strong>{r.brief.title}</strong>
                    <small>
                      {r.brief.program} · {r.brief.type}
                    </small>
                    <small>Launched {stamp(r.live!)}</small>
                  </span>
                  <span>
                    <strong>{usd(r.spend)}</strong>
                    <small>
                      {r.registrations} of {r.brief.goal} est.
                    </small>
                  </span>
                  <ChevronRight />
                </button>
              ))}
              {pending ? (
                <p role="status">Loading campaigns…</p>
              ) : !items.length ? (
                <div className="empty-history">
                  <Archive />
                  <h3>{q ? "No matching launches" : "No launches yet"}</h3>
                  <p>
                    {q
                      ? "Try another title or program."
                      : "Your first simulated launch will appear here."}
                  </p>
                </div>
              ) : (
                more && (
                  <button
                    className="wide"
                    onClick={() => setPage(items.at(-1)?.revision)}
                  >
                    Show older launches
                  </button>
                )
              )}
            </>
          )}
        </>
      )}
    </dialog>
  );
}

function Snapshot({ s }: { s: Campaign }) {
  const b = s.brief;
  const { selected, spend, registrations } = totals(s.options);
  return (
    <>
      <h2>{b.title}</h2>
      <p>
        {b.type} · {b.program} · {b.audience}
      </p>
      <p>
        <CalendarDays />
        {b.date} at {b.time} ET
      </p>
      <div className="summary-box">
        <div className="row">
          <strong>{usd(spend)} planned</strong>
          <strong>
            {registrations} of {b.goal} est.
          </strong>
        </div>
        {selected.map((o) => (
          <div className="row" key={o.name}>
            <span>{o.name}</span>
            <span>
              {usd(o.budget)} · {Math.floor(o.budget / o.cpr)} est.
            </span>
          </div>
        ))}
      </div>
      <ExportPlan s={s} />
      <h3>Approved assets</h3>
      {s.assets.map((a) => (
        <details key={a.name}>
          <summary>
            {a.name} · v{a.version}
          </summary>
          <strong>{a.headline}</strong>
          <p>{a.description}</p>
          {a.consent && <small>{consentText}</small>}
        </details>
      ))}
      <details>
        <summary>Activity · {s.audit.length} entries</summary>
        {s.audit.map((event, i) => (
          <p key={i}>
            {event.action}
            <br />
            <small>
              {event.user} · {stamp(event.at)}
            </small>
          </p>
        ))}
      </details>
    </>
  );
}
