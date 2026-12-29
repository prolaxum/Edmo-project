import { useEffect, useRef, useState } from "react";
import { MessagesSquare, Sparkles, X, ShieldCheck } from "lucide-react";
import { prompts, type Proposal } from "../domain/assistant";
import type { Command, RecordSet } from "../domain/planner";

type Props = {
  s: RecordSet;
  revision: number;
  busy: boolean;
  dirty: boolean;
  apply: (command: Command) => Promise<boolean>;
};
type Turn = { user?: string; response: Proposal; revision: number };

export function Assistant({ s, revision, busy, dirty, apply }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const history = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [messages, setMessages] = useState<Turn[]>([]);
  const [draft, setDraft] = useState("");
  const [thinking, setThinking] = useState(false);
  const [open, setOpen] = useState(false);
  const last = messages.at(-1);
  const proposal = last?.revision === revision ? last.response : undefined;
  const pending = proposal?.command;
  const disabled = busy || thinking;
  useEffect(() => {
    if (open && history.current)
      history.current.scrollTop = history.current.scrollHeight;
  }, [messages, open, thinking]);
  function append(response: Proposal, user?: string) {
    setMessages((prev) => [...prev.slice(-39), { response, user, revision }]);
  }
  async function send(text: string) {
    const user = text.trim();
    if (!user || disabled || dirty) return;
    setThinking(true);
    setDraft("");
    try {
      const r = await fetch("/api/planner", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "interpret",
          text: user,
          revision,
          prior: pending?.action === "brief" ? pending.brief : undefined,
        }),
      });
      const result = (await r.json()) as Proposal & { error?: string };
      if (!r.ok)
        throw Error(result.error || "Could not interpret that request.");
      append(result, user);
    } catch (e) {
      append({ message: (e as Error).message }, user);
    } finally {
      setThinking(false);
    }
  }
  async function confirm() {
    if (!pending || disabled || dirty) return;
    const ok = await apply(pending);
    if (!ok) {
      dialog.current?.close();
      return;
    }
    const messages: Record<string, string> = {
      brief:
        "Plan ready. Check the forecast, edit a budget, or approve the plan.",
      allocate: "Allocation saved. Review your revised forecast.",
      plan: "Plan approved. Review each asset before approving it.",
      approve: "Asset approved. You can review the next draft below.",
      edit: "Draft updated. It needs a fresh approval.",
      regenerate: "New draft ready for review.",
      launch: "Simulation launched. Check the launch summary or audit log.",
      new: "New campaign ready. Describe the event to begin.",
    };
    if (pending.action === "new") setMessages([]);
    append({ message: messages[pending.action] });
  }
  return (
    <>
      <button
        className="assistant-open"
        disabled={busy}
        aria-haspopup="dialog"
        onClick={() => {
          setOpen(true);
          dialog.current?.showModal();
          input.current?.focus();
        }}
      >
        <MessagesSquare />
        Planner chat
      </button>
      <dialog
        className="assistant"
        ref={dialog}
        aria-labelledby="chat-heading"
        onClose={() => setOpen(false)}
      >
        <div className="row chat-title">
          <h2 id="chat-heading">
            <Sparkles />
            Planner chat
          </h2>
          <button
            aria-label="Close chat"
            onClick={() => dialog.current?.close()}
          >
            <X />
          </button>
        </div>
        {dirty ? (
          <div className="chat-body">
            <p>Save or discard the edits in your planner before using chat.</p>
          </div>
        ) : (
          <>
            <div
              ref={history}
              className="chat-body"
              role="log"
              aria-live="polite"
            >
              <small className="notice">
                <ShieldCheck />
                Every change needs your confirmation.
              </small>
              <div className="bubble">
                {s.live
                  ? "Ask what went live or start another campaign."
                  : s.assets.length
                    ? "Ask to approve or regenerate a specific asset. Review one version at a time."
                    : s.brief
                      ? "Try “Set Meta to $500” or “Approve plan”."
                      : "Describe an event with its program, date and budget. You can refine the details before creating a plan."}
              </div>
              {messages.map(({ user, response }, i) => (
                <div key={i}>
                  {user && <div className="bubble sent">{user}</div>}
                  <div className="bubble">
                    {response.message}
                    {response.detail && (
                      <div className="chat-detail">{response.detail}</div>
                    )}
                  </div>
                </div>
              ))}
              {thinking && <small>Checking the plan…</small>}
              {pending && (
                <div className="chat-confirm">
                  <button
                    disabled={disabled}
                    className="primary"
                    onClick={confirm}
                  >
                    {busy ? "Saving…" : proposal?.label}
                  </button>
                  <button
                    disabled={disabled}
                    onClick={() =>
                      append({ message: "Cancelled. Nothing was changed." })
                    }
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
            <div className="chat-controls">
              <div className="suggestions">
                {(!pending
                  ? prompts(s)
                  : pending.action === "brief"
                    ? ["Change goal to 200", "At 5 pm"]
                    : []
                ).map((text) => (
                  <button
                    disabled={disabled}
                    key={text}
                    onClick={() => send(text)}
                  >
                    {text}
                  </button>
                ))}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  send(draft);
                }}
              >
                <input
                  ref={input}
                  aria-label="Message planner"
                  placeholder="Ask about your campaign…"
                  maxLength={500}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                />
                <button
                  className="primary"
                  disabled={!draft.trim() || disabled}
                >
                  Send
                </button>
              </form>
              <small>
                Uses saved campaign data. Chat history clears on reload.
              </small>
            </div>
          </>
        )}
      </dialog>
    </>
  );
}
