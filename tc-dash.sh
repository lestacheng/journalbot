#!/bin/sh
AB=agent-browser
$AB storage local set journalbot-books-language tc
$AB reload
$AB wait 2500
$AB eval 'JSON.stringify({lang: document.documentElement.lang, rail: [...document.querySelectorAll("#tabs .label")].map(e=>e.textContent), lower: [...document.querySelectorAll(".dashboard-lower h2")].map(h=>h.textContent), chips: [...document.querySelectorAll(".status-chip")].map(c=>c.textContent), top: [...document.querySelectorAll(".toolbar-controls [data-i18n]")].map(e=>e.textContent)})'
$AB errors
$AB screenshot /tmp/dash-tc.png
$AB click '#profileToggle'
$AB click '[data-books-panel="settings"]'
$AB wait 800
$AB screenshot /tmp/dash-tc-settings.png
$AB click '#booksDialogClose'
$AB click '#profileToggle'
$AB click '[data-books-panel="notifications"]'
$AB wait 1500
$AB eval 'document.getElementById("booksDialogBody").innerText'
$AB screenshot /tmp/dash-tc-notif.png
