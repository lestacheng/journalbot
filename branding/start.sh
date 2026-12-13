#!/bin/sh
# JournalBot container start: seeds the accounting skill and tool connection, starts the accounting
# service and the sign-in gateway, then runs the OpenMausBot server (passed as arguments).
set -e
DATA="${OMB_DATA_DIR:-/data/.openmausbot}"
export JOURNALBOT_DB="${JOURNALBOT_DB:-/data/journalbot/accounting.db}"
export JOURNALBOT_USERS_DB="${JOURNALBOT_USERS_DB:-/data/journalbot/users.db}"
export JOURNALBOT_INITIAL_PASSWORD_FILE="${JOURNALBOT_INITIAL_PASSWORD_FILE:-/data/journalbot/initial-admin-password.txt}"
export JOURNALBOT_GATEWAY_PORT="${JOURNALBOT_GATEWAY_PORT:-8820}"
export JOURNALBOT_OMB_UPSTREAM="${JOURNALBOT_OMB_UPSTREAM:-127.0.0.1:8799}"
export JOURNALBOT_BOOKS_UPSTREAM="${JOURNALBOT_BOOKS_UPSTREAM:-127.0.0.1:8810}"
export JOURNALBOT_WHATSAPP_DIR="${JOURNALBOT_WHATSAPP_DIR:-/data/journalbot/whatsapp}"
mkdir -p "$DATA/skills" "$(dirname "$JOURNALBOT_DB")" "$(dirname "$JOURNALBOT_USERS_DB")" "$JOURNALBOT_WHATSAPP_DIR"

# 1. Accounting skill for the bots. Copied when missing, and refreshed when the bundled
# version is newer, unless the copied files were edited by hand (then they are kept).
mkdir -p "$DATA/skills/journalbot-accounting"
node -e '
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const src = "/journalbot/skills/journalbot-accounting", dst = process.argv[1];
// sha256 of skill files shipped by earlier JournalBot builds (safe to replace).
const SHIPPED = new Set([
  "6d8338e3f96a8c9b243e1ad89fe7b9eaecffe005935255a24be4b9c2b1f53fa9",
  "5c3ddeb024b29ec79e5fdbb343a9f49c88430024e8d9b994e56b0facfbeeb177",
]);
const hash = (b) => crypto.createHash("sha256").update(b).digest("hex");
for (const f of ["SKILL.md", "manifest.json"]) {
  const from = fs.readFileSync(path.join(src, f));
  const to = path.join(dst, f);
  if (!fs.existsSync(to)) { fs.writeFileSync(to, from); continue; }
  const cur = fs.readFileSync(to);
  if (hash(cur) === hash(from)) continue;
  if (SHIPPED.has(hash(cur))) { fs.writeFileSync(to, from); console.log("JournalBot: updated accounting skill file " + f); }
  else console.log("JournalBot: kept your edited accounting skill file " + f);
}' "$DATA/skills/journalbot-accounting" || echo "JournalBot: could not refresh the accounting skill."

# 2. Connect the accounting tools (MCP) in config.json, without touching other settings.
node -e '
const fs = require("fs"); const file = process.argv[1];
let cfg = {}; try { cfg = JSON.parse(fs.readFileSync(file, "utf8")); } catch {}
cfg.mcpServers = cfg.mcpServers || {};
// Server names must be 1-32 lowercase letters, numbers, underscores or hyphens.
const NAME = "journalbot-accounting";
let changed = false;
if (cfg.mcpServers["JournalBot accounting"]) { delete cfg.mcpServers["JournalBot accounting"]; changed = true; }
if (!cfg.mcpServers[NAME]) {
  cfg.mcpServers[NAME] = { type: "http", url: "http://127.0.0.1:8810/books/mcp" };
  changed = true;
}
if (changed) fs.writeFileSync(file, JSON.stringify(cfg, null, 2));' "$DATA/config.json" || echo "JournalBot: could not add the accounting tools to config.json; add it in Plugins > MCP servers."

# Lightweight supervisor loop so a crashed helper service restarts automatically.
supervise() {
  name="$1"; shift
  while true; do
    "$@" || echo "JournalBot: $name exited ($?), restarting in 2s..." >&2
    sleep 2
  done
}

# 3. Accounting service (Books page and tools at /books/). Bots call MCP on :8810 directly.
supervise "accounting" node /journalbot/accounting/server.js &

# 4. Sign-in gateway (username/password). Caddy sends browser traffic here.
supervise "auth" node /journalbot/auth/server.js &

# 5. WhatsApp bridge (private linked-device session). Safe if not linked yet.
supervise "whatsapp" node /journalbot/whatsapp/server.js &

exec "$@"
