import { historyPage, archiveStatement } from "./history.ts";
import { propose } from "./assistant.ts";
import { briefSchema } from "./content.ts";
import { z, ZodError } from "zod";
import { authorize, initial, transition, RuleError } from "./planner.ts";
import { provider, templates } from "./content.ts";

type Environment = { DB?: D1Database; OPENAI_API_KEY?: string };
const reply = (value: unknown, status = 200, cookie?: string) =>
  Response.json(value, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      ...(cookie ? { "Set-Cookie": cookie } : {}),
    },
  });
type Session = { workspace: string; role: string };
type Row = { payload: string; revision: number };

async function handle(req: Request, env: Environment) {
  const db = env.DB!;
  const token =
    req.headers.get("cookie")?.match(/(?:^|; *)edmo=([\w-]+)/)?.[1] || "";
  const session = await db
    .prepare("SELECT workspace,role FROM sessions WHERE token=? AND expires>?")
    .bind(token, Date.now())
    .first<Session>();
  const write = req.method === "POST";
  if (write && req.headers.get("content-type") !== "application/json")
    return reply({ error: "Expected JSON" }, 415);
  const body = write ? ((await req.json()) as any) : {};
  // Demo login creates an isolated sandbox. Never accept a workspace ID in the request.
  if (write && body?.action === "start" && !session) {
    const id = crypto.randomUUID();
    const key = crypto.randomUUID();
    await db.batch([
      db
        .prepare("INSERT INTO workspaces VALUES (?,0,?)")
        .bind(id, JSON.stringify(initial())),
      db
        .prepare("INSERT INTO sessions VALUES (?,?,?,?)")
        .bind(key, id, "Marketing", Date.now() + 604800000),
    ]);
    return reply(
      { started: true },
      200,
      "edmo=" +
        key +
        "; Path=/; HttpOnly; SameSite=Strict; Max-Age=604800" +
        (req.url.startsWith("https:") ? "; Secure" : ""),
    );
  }
  if (!session) return reply({ error: "Session required." }, 401);
  if (!write && new URL(req.url).searchParams.has("identity"))
    return reply({ role: session.role });
  // The demo owner can suspend their own access. Restoring it requires the separate owner cookie.
  if (write && body?.action === "restore") {
    const owner =
      req.headers.get("cookie")?.match(/(?:^|; *)owner=([\w-]+)/)?.[1] || "";
    const proof = await db
      .prepare(
        "SELECT workspace FROM sessions WHERE token=? AND role='Owner' AND expires>?",
      )
      .bind(owner, Date.now())
      .first<Session>();
    if (session.role !== "Admissions" || proof?.workspace !== session.workspace)
      return reply({ error: "Owner required." }, 403);
    await db.batch([
      db
        .prepare("UPDATE sessions SET role='Marketing' WHERE token=?")
        .bind(token),
      db.prepare("DELETE FROM sessions WHERE token=?").bind(owner),
    ]);
    return reply(
      { ok: true },
      200,
      "owner=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0",
    );
  }
  authorize(session.role);
  if (write && body?.action === "advisor") {
    const proof = crypto.randomUUID();
    await db.batch([
      db
        .prepare("UPDATE sessions SET role='Admissions' WHERE token=?")
        .bind(token),
      db
        .prepare("INSERT INTO sessions VALUES (?,?,?,?)")
        .bind(proof, session.workspace, "Owner", Date.now() + 604800000),
    ]);
    return reply(
      { ok: true },
      200,
      "owner=" +
        proof +
        "; Path=/; HttpOnly; SameSite=Strict; Max-Age=604800" +
        (req.url.startsWith("https:") ? "; Secure" : ""),
    );
  }
  const params = new URL(req.url).searchParams;
  if (!write && params.has("history"))
    return reply(await historyPage(db, session.workspace, params));
  if (!write && params.has("launch")) {
    const entry = await db
      .prepare("SELECT payload FROM launches WHERE workspace=? AND id=?")
      .bind(session.workspace, params.get("launch"))
      .first<{ payload: string }>();
    if (!entry) throw new RuleError("Campaign not found.", 404);
    return reply(JSON.parse(entry.payload));
  }
  const row = await db
    .prepare("SELECT payload,revision FROM workspaces WHERE id=?")
    .bind(session.workspace)
    .first<Row>();
  if (!row) throw new RuleError("Workspace unavailable", 404);
  const state = JSON.parse(row.payload);
  if (!write) return reply({ state, revision: row.revision });
  const conflict = () =>
    reply({ error: "Workspace changed. Reload before continuing." }, 409);
  if (body?.revision !== row.revision) return conflict();
  const key = (env as { OPENAI_API_KEY?: string }).OPENAI_API_KEY;
  // Interpreting a message is read-only. Confirmation uses the same versioned
  // command route as a click in the main planner.
  if (body.action === "interpret") {
    const input = z
      .object({
        action: z.literal("interpret"),
        revision: z.number().int(),
        text: z.string().trim().min(1).max(500),
        prior: briefSchema.optional(),
      })
      .strict()
      .parse(body);
    return reply(await propose(state, input.text, input.prior, key));
  }
  const next = await transition(
    state,
    body.command,
    key ? provider(key) : templates,
  );
  const update = db
    .prepare(
      "UPDATE workspaces SET payload=?,revision=revision+1 WHERE id=? AND revision=? AND EXISTS (SELECT 1 FROM sessions WHERE token=? AND role='Marketing')",
    )
    .bind(JSON.stringify(next), session.workspace, row.revision, token);
  const launched = next.live || state.live;
  const saved = launched
    ? (
        await db.batch([
          archiveStatement(
            db,
            session.workspace,
            token,
            row.revision,
            next.live ? next : state,
            next.live ? row.revision + 1 : row.revision,
          ),
          update,
        ])
      )[1]
    : await update.run();
  return saved.meta.changes
    ? reply({ state: next, revision: row.revision + 1 })
    : conflict();
}
export async function serve(req: Request, env: Environment) {
  try {
    return await handle(req, env);
  } catch (e) {
    if (e instanceof RuleError) return reply({ error: e.message }, e.status);
    if (e instanceof ZodError || e instanceof SyntaxError)
      return reply({ error: "Invalid request. Check fields and limits." }, 400);
    return reply(
      {
        error:
          "Could not complete request. Retry or check server configuration.",
      },
      500,
    );
  }
}
