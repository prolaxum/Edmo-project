import { totals } from "./content.ts";
import type { RecordSet } from "./planner.ts";

export type Campaign = RecordSet & { brief: NonNullable<RecordSet["brief"]> };
export type LaunchSummary = ReturnType<typeof summarize> & { revision: number };
export type HistoryPage = { items: LaunchSummary[]; more: boolean };

function summarize(id: string, s: Campaign) {
  const { spend, registrations, selected } = totals(s.options);
  return {
    id,
    brief: s.brief,
    live: s.live,
    spend,
    registrations,
    channels: selected.length,
  };
}

// Audit entries are newest first. Use the previous launch as the boundary so
// that two unrelated campaigns can share the same event title.
export function snapshot(state: RecordSet) {
  const end = state.audit.findIndex(
    (event, i) => i > 0 && event.action.startsWith("Launched simulation"),
  );
  return { ...state, audit: end < 0 ? state.audit : state.audit.slice(0, end) };
}

const pageSize = 8;
export async function historyPage(
  db: D1Database,
  workspace: string,
  params: URLSearchParams,
): Promise<HistoryPage> {
  const before = Number(params.get("before")) || Number.MAX_SAFE_INTEGER;
  const query = (params.get("q") || "").trim().slice(0, 100);
  const rows = await db
    .prepare(
      `SELECT id,revision,payload FROM launches
   WHERE workspace=? AND revision<? AND instr(lower(title || ' ' || program),lower(?))>0
   ORDER BY revision DESC LIMIT ?`,
    )
    .bind(workspace, before, query, pageSize + 1)
    .all<{ id: string; revision: number; payload: string }>();
  return {
    items: rows.results
      .slice(0, pageSize)
      .map((r) => ({
        ...summarize(r.id, JSON.parse(r.payload)),
        revision: r.revision,
      })),
    more: rows.results.length > pageSize,
  };
}

// Capture exactly once in the same batch as the revision-checked write. Existing
// workspaces that launched before history was added are saved on their next reset.
export function archiveStatement(
  db: D1Database,
  workspace: string,
  token: string,
  currentRevision: number,
  state: RecordSet,
  launchRevision: number,
) {
  const b = state.brief!;
  return db
    .prepare(
      `INSERT INTO launches(id,workspace,revision,title,program,payload)
  SELECT ?,id,?,?,?,? FROM workspaces WHERE id=? AND revision=?
  AND EXISTS (SELECT 1 FROM sessions WHERE token=? AND workspace=? AND role='Marketing')
  ON CONFLICT(workspace,revision) DO NOTHING`,
    )
    .bind(
      crypto.randomUUID(),
      launchRevision,
      b.title,
      b.program,
      JSON.stringify(snapshot(state)),
      workspace,
      currentRevision,
      token,
      workspace,
    );
}
