import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const repositoryRoot = resolve(projectRoot, "..");
const output = resolve(projectRoot, "src/generated/recent-changes.json");
const legacyReporters = {
  "8877790": { handle: "momo.io", userId: "3b02a109-40ae-40e9-849f-ac3bb9156b53" },
  "f0cec2a": { handle: "raudel", userId: "e9619ef2-6e00-402b-93e2-d264a79a2271" },
};

function displayTitle(subject) {
  return subject
    .replace(/^[\p{Extended_Pictographic}\uFE0F\u200D]+\s*/u, "")
    .replace(/^(?:feat|fix|docs|style|refactor|test|chore|perf|ci|revert)(?:\([^)]+\))?!?:\s*/i, "")
    .trim();
}

let changes = [];
try {
  const log = execFileSync("git", ["-C", repositoryRoot, "log", "-40", "--format=%h%x1f%s%x1f%cI%x1f%B%x1e"], { encoding: "utf8" });
  changes = log.split("\x1e").map((entry) => entry.trim()).filter(Boolean).map((entry) => {
    const [hash, subject, committedAt, body = ""] = entry.split("\x1f");
    const handle = body.match(/^Reported-by:\s*@([\w.-]+)\s*$/im)?.[1];
    const userId = body.match(/^Reporter-User-Id:\s*([\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12})\s*$/im)?.[1];
    const reporter = handle && userId ? { handle, userId } : legacyReporters[hash] ?? null;
    return { hash, title: displayTitle(subject), committedAt, reporter, hidden: /^Changelog:\s*skip\s*$/im.test(body) };
  }).filter((entry) => entry.hash && entry.title && entry.committedAt && !entry.hidden && entry.hash !== "fd3205b")
    .slice(0, 4).map(({ hidden, ...entry }) => entry);
} catch {
  // A source archive without Git history renders the feed without this panel.
}

mkdirSync(dirname(output), { recursive: true });
writeFileSync(output, JSON.stringify(changes, null, 2) + "\n", "utf8");
