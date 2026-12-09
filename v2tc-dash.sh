#!/bin/sh
AB=agent-browser
$AB set viewport 1440 900
$AB storage local set journalbot-books-language tc
$AB open http://127.0.0.1:8810/books/
$AB wait 2500
$AB screenshot /tmp/v2-tc.png
$AB click '#profileToggle'
$AB click '[data-books-panel="settings"]'
$AB wait 800
$AB screenshot /tmp/v2-tc-settings.png
$AB click '#booksDialogClose'
$AB click '#profileToggle'
$AB click '[data-books-panel="notifications"]'
$AB wait 1500
$AB screenshot /tmp/v2-tc-notif.png
$AB click '#booksDialogClose'
for tb in clients invoices bills journal ledger coa pl bs tb ar ap bank; do
  $AB eval "selectTab('$tb')"
  $AB wait 1200
  $AB eval "JSON.stringify({tab:'$tb', subnav:[...document.querySelectorAll('.rail-subnav button')].map(b=>b.textContent), text: document.getElementById('main').innerText.slice(0,220).replace(/\n+/g,' | ')})"
done
$AB errors
