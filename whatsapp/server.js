// JournalBot WhatsApp bridge entrypoint.
// Starts even when WhatsApp is not linked; never takes down the rest of JournalBot.
import { openWhatsappStore } from "./store.js";
import { createOmbClient } from "./omb-client.js";
import { createBridge } from "./bridge.js";
import { startControlServer } from "./control.js";
import { join } from "node:path";

const DATA_DIR = process.env.JOURNALBOT_WHATSAPP_DIR || "/data/journalbot/whatsapp";
const SESSION_DIR = process.env.JOURNALBOT_WHATSAPP_SESSION_DIR || join(DATA_DIR, "session");

async function main() {
  const store = openWhatsappStore(DATA_DIR);
  const omb = createOmbClient();
  const bridge = createBridge({ store, omb, sessionDir: SESSION_DIR });
  await startControlServer({ bridge, store });
  bridge.start();
  console.log("JournalBot WhatsApp bridge started (waiting for link if needed).");
}

main().catch((e) => {
  // Last resort: log and keep the process alive so start.sh's background job
  // does not look like a crash loop of the whole stack. Auth + OMB continue.
  console.error("JournalBot WhatsApp: failed to start (chat and books still work):", e?.message || e);
  setInterval(() => {}, 1 << 30);
});
