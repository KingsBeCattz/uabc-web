#!/usr/bin/env node
/**
 * Merge rows created during the wiped-DB window into the restored production DB.
 *
 * Expects env:
 *   INTERIM_BOOKMARK — Time Travel bookmark of the wiped DB (pre-restore tip)
 *   WINDOW_START     — SQLite UTC timestamp lower bound (inclusive), e.g. 2026-12-21 03:31:00
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const dbName = "uabc-app";
const interimBookmark = process.env.INTERIM_BOOKMARK;
const windowStart = process.env.WINDOW_START || "2026-12-21 03:31:00";
if (!interimBookmark) {
  console.error("INTERIM_BOOKMARK is required");
  process.exit(1);
}

const work = mkdtempSync(path.join(tmpdir(), "uabc-d1-merge-"));

function run(args, { json = false, allowFail = false } = {}) {
  try {
    const out = execFileSync("npx", ["wrangler", ...args], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
      env: process.env,
      maxBuffer: 64 * 1024 * 1024,
    });
    if (!json) return out;
    try {
      return JSON.parse(out);
    } catch {
      const start = out.indexOf("[");
      const startObj = out.indexOf("{");
      const i = start === -1 ? startObj : startObj === -1 ? start : Math.min(start, startObj);
      if (i < 0) throw new Error(`Failed to parse wrangler JSON:\n${out.slice(0, 500)}`);
      return JSON.parse(out.slice(i));
    }
  } catch (error) {
    if (allowFail) return { __failed: true, error };
    throw error;
  }
}

function sqlString(value) {
  if (value === null || value === undefined) return "NULL";
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : "NULL";
  if (typeof value === "bigint") return String(value);
  if (typeof value === "boolean") return value ? "1" : "0";
  if (typeof value === "object" && value !== null && value.type === "Buffer" && Array.isArray(value.data)) {
    return `X'${Buffer.from(value.data).toString("hex")}'`;
  }
  if (Buffer.isBuffer(value)) return `X'${value.toString("hex")}'`;
  return `'${String(value).replaceAll("'", "''")}'`;
}

function normalizeRow(table, row) {
  const next = { ...row };
  if (Object.prototype.hasOwnProperty.call(next, "body") && String(next.body ?? "").length === 0) {
    next.body = " ";
  }
  // Drop marketplace item FK if the listed item may not exist in the restored DB.
  if (table === "direct_messages" && next.item_id) {
    // keep item_id; one-by-one apply will retry without it on FK failure
  }
  return next;
}

function rowsFromExecute(payload) {
  if (payload?.__failed) return [];
  if (Array.isArray(payload)) {
    for (const item of payload) {
      if (item?.results) return item.results;
      if (Array.isArray(item?.result)) {
        for (const block of item.result) {
          if (Array.isArray(block?.results)) return block.results;
        }
      }
    }
  }
  if (payload?.results) return payload.results;
  return [];
}

function fetchRows(command) {
  const payload = run(["d1", "execute", dbName, "--remote", "--json", "--command", command], { json: true });
  return rowsFromExecute(payload);
}

function insertSql(table, row) {
  const normalized = normalizeRow(table, row);
  const columns = Object.keys(normalized);
  const values = columns.map((column) => sqlString(normalized[column]));
  return `INSERT OR IGNORE INTO ${table} (${columns.join(", ")}) VALUES (${values.join(", ")});`;
}

function sortComments(rows) {
  const byId = new Map(rows.map((row) => [row.id, row]));
  const visiting = new Set();
  const done = new Set();
  const ordered = [];
  function visit(row) {
    if (!row || done.has(row.id)) return;
    if (visiting.has(row.id)) return;
    visiting.add(row.id);
    if (row.parent_id && byId.has(row.parent_id)) visit(byId.get(row.parent_id));
    visiting.delete(row.id);
    done.add(row.id);
    ordered.push(row);
  }
  for (const row of rows) visit(row);
  return ordered;
}

const timedTables = [
  "users",
  "feed_posts",
  "feed_comments",
  "feed_likes",
  "feed_comment_likes",
  "feed_mentions",
  "feed_reports",
  "media_attachments",
  "direct_messages",
  "marketplace_items",
  "reviews",
  "saved_plans",
  "support_tickets",
  "support_ticket_messages",
  "wall_posts",
  "friendships",
  "xp_awards",
];

console.log(`Work dir: ${work}`);
console.log("Capturing current bookmark…");
let currentBookmark = "";
try {
  const infoBefore = run(["d1", "time-travel", "info", dbName, "--json"], { json: true });
  currentBookmark =
    infoBefore?.bookmark ||
    infoBefore?.currentBookmark ||
    infoBefore?.result?.bookmark ||
    infoBefore?.[0]?.bookmark ||
    "";
} catch {
  currentBookmark = "";
}
if (!currentBookmark) {
  const text = run(["d1", "time-travel", "info", dbName]);
  const match = text.match(/bookmark(?: is)?[:\s']+([0-9a-f-]{20,})/i) || text.match(/--bookmark=([0-9a-f-]+)/i);
  currentBookmark = match?.[1] || "";
  if (!currentBookmark) {
    console.error("Could not read current bookmark from:\n", text.slice(0, 800));
    process.exit(1);
  }
}
writeFileSync(path.join(work, "current-bookmark.txt"), currentBookmark);
console.log(`Current bookmark: ${currentBookmark}`);

console.log(`Restoring interim wiped window bookmark ${interimBookmark}…`);
run(["d1", "time-travel", "restore", dbName, `--bookmark=${interimBookmark}`]);

const interimCounts = {};
/** @type {{ table: string, sql: string, row: Record<string, unknown> }[]} */
const jobs = [];

for (const table of timedTables) {
  const sql = `SELECT * FROM ${table} WHERE created_at >= '${windowStart}'`;
  let rows = [];
  try {
    rows = fetchRows(sql);
  } catch (error) {
    console.warn(`Timed query failed for ${table}, trying full select:`, error.message || error);
    try {
      rows = fetchRows(`SELECT * FROM ${table}`);
    } catch (inner) {
      console.warn(`Skipping ${table}:`, inner.message || inner);
      continue;
    }
  }
  if (table === "feed_comments") rows = sortComments(rows);
  interimCounts[table] = rows.length;
  for (const row of rows) jobs.push({ table, sql: insertSql(table, row), row });
}

try {
  const photos = fetchRows(
    `SELECT p.* FROM marketplace_photos p
     INNER JOIN marketplace_items i ON i.id = p.item_id
     WHERE i.created_at >= '${windowStart}'`,
  );
  interimCounts.marketplace_photos = photos.length;
  for (const row of photos) jobs.push({ table: "marketplace_photos", sql: insertSql("marketplace_photos", row), row });
} catch (error) {
  console.warn("Skipping marketplace_photos:", error.message || error);
}

writeFileSync(path.join(work, "interim-counts.json"), JSON.stringify(interimCounts, null, 2));
writeFileSync(path.join(work, "merge.sql"), jobs.map((job) => job.sql).join("\n") + (jobs.length ? "\n" : ""));
console.log("Interim window row counts:", interimCounts);
console.log(`Generated ${jobs.length} INSERT OR IGNORE statements`);

console.log(`Restoring back to current bookmark ${currentBookmark}…`);
run(["d1", "time-travel", "restore", dbName, `--bookmark=${currentBookmark}`]);

if (!jobs.length) {
  console.log("Nothing new in the wiped window to merge.");
  process.exit(0);
}

console.log("Applying merge into restored DB one statement at a time…");
const summary = { applied: 0, skipped: 0, errors: [] };

function applyOne(sql) {
  const result = run(["d1", "execute", dbName, "--remote", "--yes", "--command", sql], { allowFail: true });
  if (result?.__failed) {
    const message = String(result.error?.stderr || result.error?.message || result.error || "");
    return { ok: false, message };
  }
  return { ok: true, message: "" };
}

for (const job of jobs) {
  let attempt = applyOne(job.sql);
  if (!attempt.ok && job.table === "direct_messages" && job.row.item_id) {
    const withoutItem = { ...job.row, item_id: null };
    attempt = applyOne(insertSql(job.table, withoutItem));
  }
  if (attempt.ok) {
    summary.applied += 1;
    console.log(`OK ${job.table}`);
  } else {
    summary.skipped += 1;
    summary.errors.push({ table: job.table, message: attempt.message.slice(0, 240) });
    console.warn(`SKIP ${job.table}: ${attempt.message.slice(0, 180)}`);
  }
}

writeFileSync(path.join(work, "merge-summary.json"), JSON.stringify(summary, null, 2));
console.log("Merge summary:", summary);

const after = {};
for (const table of ["feed_posts", "feed_comments", "media_attachments", "users", "direct_messages"]) {
  try {
    const rows = fetchRows(`SELECT COUNT(*) AS c FROM ${table}`);
    after[table] = rows[0]?.c ?? rows[0]?.["COUNT(*)"] ?? null;
  } catch {
    after[table] = null;
  }
}
console.log("Post-merge counts:", after);
if (summary.applied === 0 && summary.skipped > 0) {
  console.error("No rows were merged.");
  process.exit(1);
}
console.log("Merge complete.");
