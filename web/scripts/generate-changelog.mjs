import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const repositoryRoot = resolve(projectRoot, "..");
const output = resolve(projectRoot, "src/generated/recent-changes.json");

function displayTitle(subject) {
  return subject
    .replace(/^[\p{Extended_Pictographic}\uFE0F\u200D]+\s*/u, "")
    .replace(/^(?:feat|fix|docs|style|refactor|test|chore|perf|ci|revert)(?:\([^)]+\))?!?:\s*/i, "")
    .trim();
}

let changes = [];
try {
  const log = execFileSync("git", ["-C", repositoryRoot, "log", "-4", "--format=%h%x1f%s%x1f%cI%x1e"], { encoding: "utf8" });
  changes = log.split("\x1e").map((entry) => entry.trim()).filter(Boolean).map((entry) => {
    const [hash, subject, committedAt] = entry.split("\x1f");
    return { hash, title: displayTitle(subject), committedAt };
  }).filter((entry) => entry.hash && entry.title && entry.committedAt);
} catch {
  // A source archive without Git history renders the feed without this panel.
}

mkdirSync(dirname(output), { recursive: true });
writeFileSync(output, JSON.stringify(changes, null, 2) + "\n", "utf8");
