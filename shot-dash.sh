#!/bin/sh
AB=agent-browser
$AB set viewport 1440 900
$AB open http://127.0.0.1:8810/books/
$AB wait 2500
$AB eval 'JSON.stringify({from: document.getElementById("from").value, to: document.getElementById("to").value, lang: document.documentElement.lang, cards: [...document.querySelectorAll(".metric-card")].map(c=>c.className), lower: [...document.querySelectorAll(".dashboard-lower h2")].map(h=>h.textContent), chips: [...document.querySelectorAll(".status-chip")].map(c=>c.textContent), dots: [...document.querySelectorAll(".activity-dot")].map(c=>c.textContent.trim())})'
echo "--- errors"
$AB errors
$AB screenshot /tmp/dash-en.png
