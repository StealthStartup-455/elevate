// Generates the lists in documentation/routes.md and documentation/logs.md
// from the code (#315), so they can't drift from what the app really does.
//
//   npm run docs        rewrite the generated parts
//   npm run docs:check  fail if they are out of date (CI runs this)
//
// Only the text between the "generated" markers is touched. Everything else
// in those files is written by people.

import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";

const root = new URL("..", import.meta.url).pathname;
const src = join(root, "src");
const START = "<!-- generated:start (npm run docs) -->";
const END = "<!-- generated:end -->";

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

const rel = (path: string) => relative(root, path).split(sep).join("/");
const isTest = (path: string) => /\.(test|spec)\.tsx?$/.test(path);
const files = walk(src).filter((f) => /\.tsx?$/.test(f) && !isTest(f)).sort();

// --- Routes ---------------------------------------------------------------

const appDir = join(src, "app");

function urlFor(file: string): string {
  const parts = relative(appDir, file).split(sep).slice(0, -1);
  const segments = parts.filter((p) => !/^\(.*\)$/.test(p));
  return "/" + segments.join("/");
}

function areaFor(url: string): string {
  if (url.startsWith("/desk")) return "Staff (desk)";
  if (url.startsWith("/me")) return "Climber";
  if (url.startsWith("/api")) return "API";
  return "Public";
}

const pages = files
  .filter((f) => f.startsWith(appDir) && f.endsWith(`${sep}page.tsx`))
  .map((f) => ({ url: urlFor(f), file: rel(f) }))
  .sort((a, b) => a.url.localeCompare(b.url));

const handlers = files
  .filter((f) => f.startsWith(appDir) && f.endsWith(`${sep}route.ts`))
  .map((f) => {
    const text = readFileSync(f, "utf8");
    const methods = [...text.matchAll(/export\s+(?:async\s+)?function\s+(GET|POST|PUT|PATCH|DELETE)\b/g)].map((m) => m[1]);
    return { url: urlFor(f), methods: methods.join(", "), file: rel(f) };
  })
  .sort((a, b) => a.url.localeCompare(b.url));

const actionFiles = files
  .filter((f) => /^\s*["']use server["']/.test(readFileSync(f, "utf8")))
  .map((f) => {
    const text = readFileSync(f, "utf8");
    const names = [...text.matchAll(/export\s+async\s+function\s+(\w+)/g)].map((m) => m[1]);
    return { file: rel(f), names };
  });

const routesBlock = [
  `### Pages (${pages.length})`,
  "",
  "| URL | Area | File |",
  "|---|---|---|",
  ...pages.map((p) => `| \`${p.url}\` | ${areaFor(p.url)} | \`${p.file}\` |`),
  "",
  `### Route handlers (${handlers.length})`,
  "",
  "| URL | Methods | File |",
  "|---|---|---|",
  ...handlers.map((h) => `| \`${h.url}\` | ${h.methods} | \`${h.file}\` |`),
  "",
  `### Server actions (${actionFiles.reduce((n, a) => n + a.names.length, 0)}, in ${actionFiles.length} files)`,
  "",
  "| File | Actions |",
  "|---|---|",
  ...actionFiles.map((a) => `| \`${a.file}\` | ${a.names.map((n) => `\`${n}\``).join(", ")} |`),
].join("\n");

// --- Logs -----------------------------------------------------------------

type LogUse = { level: string; files: Set<string> };
const events = new Map<string, LogUse>();
const LEVEL: Record<string, string> = { logEvent: "info", logWarning: "warn", logError: "error", timed: "info" };

for (const f of files) {
  if (rel(f) === "src/lib/log.ts" || rel(f) === "src/lib/timing.ts") continue;
  const text = readFileSync(f, "utf8");
  // The first argument of each call, up to its first comma: covers plain names
  // and ternaries like `on ? "label_added" : "label_removed"`.
  for (const m of text.matchAll(/\b(logEvent|logWarning|logError|timed)\(\s*([^,]+),/g)) {
    for (const name of m[2].matchAll(/["']([a-z][a-z0-9_]*)["']/g)) {
      const use = events.get(name[1]) ?? { level: LEVEL[m[1]], files: new Set() };
      use.files.add(rel(f));
      events.set(name[1], use);
    }
  }
}

const logsBlock = [
  `${events.size} events.`,
  "",
  "| Event | Level | Written in |",
  "|---|---|---|",
  ...[...events.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([name, use]) => `| \`${name}\` | ${use.level} | ${[...use.files].sort().map((f) => `\`${f}\``).join(", ")} |`),
].join("\n");

// --- Write or check ---------------------------------------------------------

const check = process.argv.includes("--check");
let stale = false;

for (const [name, block] of [["routes.md", routesBlock], ["logs.md", logsBlock]] as const) {
  const path = join(root, "documentation", name);
  const text = readFileSync(path, "utf8");
  const start = text.indexOf(START);
  const end = text.indexOf(END);
  if (start < 0 || end < start) throw new Error(`${name}: generated markers are missing`);
  const next = `${text.slice(0, start + START.length)}\n${block}\n${text.slice(end)}`;
  if (next === text) continue;
  if (check) {
    stale = true;
    console.error(`documentation/${name} is out of date. Run npm run docs and commit the result.`);
  } else {
    writeFileSync(path, next);
    console.log(`Updated documentation/${name}`);
  }
}

if (stale) process.exit(1);
