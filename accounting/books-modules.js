// Extended accounting modules composer for JournalBot.
// Composes focused domain modules under accounting/modules/.
import { createCommercialModule } from "./modules/commercial.js";
import { createProjectsModule } from "./modules/projects.js";
import { createFxAndRepeatingModule } from "./modules/fx-and-repeating.js";
import { createTaxModule } from "./modules/tax.js";
import { createReportsModule } from "./modules/reports.js";

export function ensureBooksSchema(_db) {
  // Schema is managed by PostgreSQL migrations (migrations/001_initial_schema.sql).
}

export function createBooksModules(ledger) {
  const db = ledger.db;
  ensureBooksSchema(db);
  const api = {};
  Object.assign(
    api,
    createCommercialModule({ db, ledger, api }),
    createProjectsModule({ db, ledger, api }),
    createFxAndRepeatingModule({ db, ledger, api }),
    createTaxModule({ db, ledger, api }),
    createReportsModule({ db, ledger, api }),
  );
  return api;
}
