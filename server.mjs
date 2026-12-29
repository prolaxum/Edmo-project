import { createServer } from "node:http";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, mkdirSync } from "node:fs";
import { serve } from "./domain/http.ts";

const directory = process.env.DATA_DIR || "./data";
mkdirSync(directory, { recursive: true });
const sqlite = new DatabaseSync(directory + "/planner.sqlite");
sqlite.exec("PRAGMA journal_mode=WAL");
function transaction(fn) {
  sqlite.exec("BEGIN IMMEDIATE");
  try {
    const value = fn();
    sqlite.exec("COMMIT");
    return value;
  } catch (err) {
    sqlite.exec("ROLLBACK");
    throw err;
  }
}
const migrations = ["0000_rich_skaar.sql", "0001_campaign_history.sql"];
transaction(() => {
  const applied = sqlite.prepare("PRAGMA user_version").get().user_version;
  if (applied > migrations.length)
    throw Error("This database requires a newer planner.");
  for (const file of migrations.slice(applied))
    sqlite.exec(readFileSync("drizzle/" + file, "utf8"));
  sqlite.exec("PRAGMA user_version=" + migrations.length);
});
// Expose the subset of the D1 interface used by the shared request handler.
const DB = {
  prepare(sql) {
    return {
      bind(...args) {
        const statement = sqlite.prepare(sql);
        return {
          first: () => statement.get(...args),
          all: () => ({ results: statement.all(...args) }),
          run: () => ({ meta: statement.run(...args) }),
        };
      },
    };
  },
  batch(queries) {
    return transaction(() => queries.map((q) => q.run()));
  },
};
const files = new Map(
  [
    ["/", ["text/html; charset=utf-8", "public/index.html"]],
    ["/app.js", ["text/javascript", "dist/app.js"]],
    ["/app.css", ["text/css", "dist/app.css"]],
    ["/campus.svg", ["image/svg+xml", "public/campus.svg"]],
  ].map(([path, [type, file]]) => [path, { type, bytes: readFileSync(file) }]),
);
const port = Number(process.env.PORT || 3000);
createServer(async (req, res) => {
  try {
    const scheme =
      req.headers["x-forwarded-proto"] === "https" ? "https" : "http";
    const url = new URL(req.url, scheme + "://localhost");
    const asset = files.get(url.pathname);
    if (asset && req.method === "GET") {
      res.writeHead(200, { "Content-Type": asset.type });
      return res.end(asset.bytes);
    }
    if (url.pathname !== "/api/planner") {
      res.writeHead(404);
      return res.end();
    }
    if (!["GET", "POST"].includes(req.method)) {
      res.writeHead(405);
      return res.end();
    }
    let size = 0;
    const chunks = [];
    for await (const chunk of req) {
      size += chunk.length;
      if (size > 65536) {
        res.writeHead(413);
        return res.end();
      }
      chunks.push(chunk);
    }
    const request = new Request(url, {
      method: req.method,
      headers: req.headers,
      body: req.method === "POST" ? Buffer.concat(chunks) : undefined,
    });
    const response = await serve(request, {
      DB,
      OPENAI_API_KEY: process.env.OPENAI_API_KEY,
    });
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(await response.text());
  } catch {
    res.writeHead(500);
    res.end("Server error");
  }
}).listen(port, "0.0.0.0", () =>
  console.log("Planner ready at http://localhost:" + port),
);
