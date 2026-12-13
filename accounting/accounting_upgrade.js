// Accounting account subtypes and payment-account helpers.
// Schema lifecycle is managed by migrations/001_initial_schema.sql in PostgreSQL.

export const ACCOUNT_SUBTYPES = {
  asset: ["bank", "current_asset", "fixed_asset", "inventory", "non_current_asset", "prepayment", "receivable"],
  liability: ["current_liability", "payable", "credit_card", "non_current_liability"],
  equity: ["equity", "retained_earnings", "historical_adjustment"],
  income: ["revenue", "other_income"],
  expense: ["direct_cost", "expense", "depreciation", "overhead"],
};

export function ensureAccountingUpgrade() {
  return { tables_created: [], columns_added: [], migrated: true };
}

/** True if this account can be used as a bank / credit-card payment account. */
export function isPaymentAccount(row) {
  if (!row || row.archived_at) return false;
  if (Number(row.enable_payments) === 1) return true;
  const sub = row.subtype || "";
  if (sub === "bank" || sub === "credit_card") return true;
  if (row.code === "2200") return true;
  if (row.type === "asset" && /^(1000|1010|1020)$/.test(row.code)) return true;
  if (row.type === "asset" && !/^(1100|1200|15\d\d)$/.test(row.code) && Number(row.enable_payments) === 1) return true;
  return false;
}
