import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
import assert from "node:assert/strict";
const dir = mkdtempSync(join(tmpdir(), "edmo-"));
const port = 32189;
let child, token;
async function start() {
  child = spawn(process.execPath, ["server.mjs"], {
    env: {
      ...process.env,
      PORT: String(port),
      DATA_DIR: dir,
      OPENAI_API_KEY: "",
    },
    stdio: ["ignore", "pipe", "inherit"],
  });
  await once(child.stdout, "data", { signal: AbortSignal.timeout(8000) });
}
async function stop() {
  if (child && child.exitCode === null && !child.killed) {
    child.kill();
    await once(child, "exit");
  }
}
async function call(body) {
  const r = await fetch("http://localhost:" + port + "/api/planner", {
    headers: { "Content-Type": "application/json", cookie: token || "" },
    ...(body ? { method: "POST", body: JSON.stringify(body) } : {}),
  });
  assert.equal(r.status, 200);
  if (!token) token = r.headers.get("set-cookie").split(";")[0];
  return r.json();
}
try {
  await start();
  await call({ action: "start" });
  let revision = 0;
  const send = (command) => call({ revision: revision++, command });
  await send({
    action: "brief",
    brief: {
      type: "Webinar",
      program: "Online MBA",
      title: "MBA Q&A",
      audience: "Professionals",
      date: "2090-01-14",
      time: "18:00",
      goal: 150,
      budget: 4000,
    },
  });
  const plan = await send({ action: "plan" });
  for (const index of plan.state.assets.keys())
    await send({ action: "approve", index });
  const live = await send({ action: "launch", confirm: true });
  assert.ok(live.state.live);
  await stop();
  await start();
  assert.deepEqual(await call(), live);
  console.log("Passed: HTTP launch and SQLite persistence after restart");
} finally {
  await stop();
  rmSync(dir, { recursive: true, force: true });
}
