// Optional stdio transport for the same accounting tools (PostgreSQL async).
import { createInterface } from "node:readline";
import { openDb } from "./db.js";
import { Ledger } from "./ledger.js";
import { handleRpc } from "./tools.js";

const ledger = new Ledger(await openDb());
createInterface({ input: process.stdin }).on("line", async (line) => {
  if (!line.trim()) return;
  let msg; try { msg = JSON.parse(line); } catch { return; }
  const out = await handleRpc(ledger, msg);
  if (out) process.stdout.write(JSON.stringify(out) + "\n");
});
