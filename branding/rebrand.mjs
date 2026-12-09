// JournalBot rebrand: replaces the user-visible "OpenMausBot" / "MausBot" product name with "JournalBot"
// in the built web app and server. Lowercase identifiers, URLs and file paths (openmausbot, /openmausbot/,
// github.com/milind-soni/OpenMausBot) are left alone so nothing breaks. LICENSE and NOTICE files are never touched.
// Usage: node rebrand.mjs <app root, e.g. /app> ["JournalBot"]
import { readdirSync, readFileSync, writeFileSync, statSync } from "node:fs";
import { join, extname, basename } from "node:path";

const root = process.argv[2] || "/app";
const NAME = process.argv[3] || process.env.JOURNALBOT_NAME || "JournalBot";
const EXT = new Set([".js", ".mjs", ".cjs", ".html", ".webmanifest", ".json", ".css", ".svg"]);
const SKIP_DIRS = new Set(["node_modules", "enterprise", ".git"]);
const SKIP_FILES = /^(LICENSE|NOTICE)/i;

const files = [];
(function walk(dir) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) { if (!SKIP_DIRS.has(e.name)) walk(p); }
    else if (EXT.has(extname(e.name)) && !SKIP_FILES.test(basename(e.name))) files.push(p);
  }
})(root);

// Match OpenMausBot / MausBot not directly attached to a URL, path, domain or identifier character.
const NAME_RE = /(?<![A-Za-z0-9_\/.@-])(OpenMausBot|MausBot)(?![A-Za-z0-9_\/-]|\.[A-Za-z0-9])/g;
// A spaced name followed by a domain-looking tail, e.g. "OpenMausBot .com" never occurs; guard docs links anyway.
let changed = 0, hits = 0;
for (const f of files) {
  const s = readFileSync(f, "utf8");
  let n = 0;
  const out = s.replace(NAME_RE, () => { n++; return NAME; });
  if (n) { writeFileSync(f, out); changed++; hits += n; }
}
console.log(`JournalBot rebrand: ${hits} name(s) replaced in ${changed} file(s) under ${root}`);
