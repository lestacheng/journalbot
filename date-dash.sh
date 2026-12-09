#!/bin/sh
AB=agent-browser
$AB eval 'document.getElementById("from").setAttribute("lang","zh-HK"); document.getElementById("to").setAttribute("lang","zh-HK"); "ok"'
$AB screenshot /tmp/dash-date-zhhk.png
$AB eval 'document.getElementById("from").setAttribute("lang","en-GB"); document.getElementById("to").setAttribute("lang","en-GB"); "ok"'
$AB screenshot /tmp/dash-date-engb.png
