// Optional stdio transport for the same accounting tools.
import { createInterface } from "node:readline";
import { openDb } from "./db.js";
import { Ledger } from "./ledger.js";
import { handleRpc } from "./tools.js";
const ledger = new Ledger(openDb());
createInterface({ input: process.stdin }).on("line", (line) => {
  if (!line.trim()) return;
  let msg; try { msg = JSON.parse(line); } catch { return; }
  const out = handleRpc(ledger, msg);
  if (out) process.stdout.write(JSON.stringify(out) + "\n");
});
