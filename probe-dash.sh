#!/bin/sh
for t in list_clients list_bank_accounts list_journal_entries list_invoices list_bills receivables_ageing payables_ageing balance_sheet profit_and_loss; do
  echo "=== $t"
  curl -s "http://127.0.0.1:8810/books/api/$t?client=1&limit=3"
  echo
done
echo "=== served"
ls -la /journalbot/accounting/public
sha256sum /journalbot/accounting/public/index.html
curl -s http://127.0.0.1:8810/books/ | sha256sum
curl -s -o /dev/null -w "change-password %{http_code}\n" http://127.0.0.1:8810/change-password
