// Rich interactive SVG Charts for Business Overview (zero external CDN deps, iOS card styling, bilingual zh-HK / EN)
(function () {
  const esc = (s) => String(s ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
  const isTc = () => typeof language === "undefined" || language !== "en";
  const L = (tc, en) => (isTc() ? tc : en);

  function fmtShort(n) {
    const v = Number(n || 0);
    const abs = Math.abs(v);
    const sign = v < 0 ? "-" : "";
    if (abs >= 1e6) return sign + (abs / 1e6).toFixed(1) + "M";
    if (abs >= 1e3) return sign + (abs / 1e3).toFixed(abs >= 1e4 ? 0 : 1) + "k";
    return sign + abs.toFixed(0);
  }
  function fmtFull(cur, n) {
    const v = Number(n || 0);
    const s = Math.abs(v).toLocaleString("en-HK", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return (v < 0 ? "-" : "") + (cur ? cur + " " : "") + s;
  }

  function ensureOverviewChartStyles() {
    if (document.getElementById("jb-overview-chart-styles")) return;
    const s = document.createElement("style");
    s.id = "jb-overview-chart-styles";
    s.textContent = `
      .ov-grid-2 { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:16px; margin-bottom:16px; }
      .ov-grid-3 { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:16px; margin-bottom:16px; }
      @media(max-width:960px){ .ov-grid-2, .ov-grid-3 { grid-template-columns:1fr; } }
      .ov-chart-card { background:var(--card); border-radius:18px; box-shadow:0 1px 0 rgba(0,0,0,.04), 0 8px 24px rgba(29,36,51,.04); padding:18px 20px; display:flex; flex-direction:column; gap:12px; }
      .ov-chart-head { display:flex; justify-content:space-between; align-items:flex-start; gap:10px; flex-wrap:wrap; }
      .ov-chart-head h3 { margin:0; font-size:15px; font-weight:700; color:var(--ink); }
      .ov-chart-sub { margin:2px 0 0; font-size:12px; color:var(--muted); }
      .ov-legend { display:flex; gap:12px; flex-wrap:wrap; align-items:center; font-size:12px; color:var(--muted); }
      .ov-legend-item { display:inline-flex; align-items:center; gap:5px; }
      .ov-dot { width:9px; height:9px; border-radius:50%; display:inline-block; flex-shrink:0; }
      .ov-svg-wrap { position:relative; width:100%; overflow:visible; }
      .ov-svg-wrap svg { display:block; width:100%; height:auto; overflow:visible; }
      .ov-bar-rect { transition:opacity .15s ease; cursor:pointer; }
      .ov-bar-rect:hover { opacity:.82; }
      .ov-donut-wrap { display:grid; grid-template-columns:168px minmax(0,1fr); gap:18px; align-items:center; }
      @media(max-width:520px){ .ov-donut-wrap { grid-template-columns:1fr; justify-items:center; } }
      .ov-breakdown { display:flex; flex-direction:column; gap:10px; width:100%; }
      .ov-bk-row { display:flex; flex-direction:column; gap:4px; }
      .ov-bk-top { display:flex; justify-content:space-between; gap:8px; font-size:13px; }
      .ov-bk-top strong { font-variant-numeric:tabular-nums; white-space:nowrap; }
      .ov-bk-track { height:8px; border-radius:999px; background:color-mix(in srgb,var(--ink) 7%,transparent); overflow:hidden; }
      .ov-bk-fill { height:100%; border-radius:999px; transition:width .35s ease; }
      .ov-empty-chart { display:flex; flex-direction:column; align-items:center; justify-content:center; min-height:175px; border:1px dashed var(--line); border-radius:14px; padding:18px; text-align:center; color:var(--muted); font-size:13px; gap:6px; background:color-mix(in srgb,var(--ink) 1.5%,var(--card)); }
      .ov-empty-chart strong { color:var(--ink); font-size:14px; }
      .ov-mini-list { display:flex; flex-direction:column; gap:8px; }
      .ov-mini-item { display:flex; justify-content:space-between; align-items:center; gap:10px; padding:8px 10px; border-radius:10px; background:color-mix(in srgb,var(--ink) 2.5%,var(--card)); font-size:13px; }
      .ov-mini-item strong { font-variant-numeric:tabular-nums; white-space:nowrap; }
      .ov-widget-list { display:flex; flex-direction:column; gap:6px; margin-bottom:16px; }
      .ov-widget-row { display:flex !important; flex-direction:row !important; align-items:center !important; gap:12px !important; padding:10px 14px; border:1px solid var(--line); border-radius:12px; background:var(--card); cursor:pointer; font-size:14px; font-weight:500; color:var(--ink); transition:border-color .15s, background .15s; }
      .ov-widget-row:hover { border-color:var(--accent); background:color-mix(in srgb,var(--accent) 4%,var(--card)); }
      .ov-widget-row input[type="checkbox"] { width:17px !important; height:17px !important; margin:0 !important; flex:0 0 auto; accent-color:var(--accent); cursor:pointer; }
      .ov-edit-btn { display:inline-flex !important; align-items:center; gap:6px; }
      .ov-edit-btn svg { width:14px; height:14px; flex:0 0 auto; }
      .ov-chat-toggle-row { display:flex !important; align-items:center !important; justify-content:space-between !important; gap:12px; padding:12px 14px; margin-bottom:12px; border:1px solid color-mix(in srgb,var(--accent) 35%,var(--line)); border-radius:12px; background:color-mix(in srgb,var(--accent) 6%,var(--card)); cursor:pointer; }
      .ov-chat-toggle-row strong { display:block; font-size:14px; color:var(--ink); }
      .ov-chat-toggle-row small { display:block; font-size:12px; color:var(--muted); margin-top:2px; }
      .ov-switch { position:relative; width:42px; height:24px; flex:0 0 auto; }
      .ov-switch input { opacity:0; width:0; height:0; position:absolute; }
      .ov-switch-track { position:absolute; inset:0; border-radius:999px; background:#cbd5e1; transition:background .18s ease; }
      .ov-switch-track::after { content:""; position:absolute; top:3px; left:3px; width:18px; height:18px; border-radius:50%; background:#fff; box-shadow:0 1px 3px rgba(0,0,0,.22); transition:transform .18s ease; }
      .ov-switch input:checked + .ov-switch-track { background:var(--accent,#0b72b9); }
      .ov-switch input:checked + .ov-switch-track::after { transform:translateX(18px); }
      .ov-chat-home { min-height:calc(100vh - 150px); display:flex; flex-direction:column; align-items:center; justify-content:center; padding:16px 20px 48px; }
      .ov-chat-hero { text-align:center; margin-bottom:24px; max-width:680px; }
      .ov-chat-logo { width:52px; height:52px; border-radius:16px; background:var(--accent,#0b72b9); color:#fff; display:inline-flex; align-items:center; justify-content:center; font-size:20px; font-weight:800; letter-spacing:-.03em; margin-bottom:14px; box-shadow:0 10px 24px color-mix(in srgb,var(--accent,#0b72b9) 28%,transparent); }
      .ov-chat-hero h1 { margin:0; font-size:32px; font-weight:700; letter-spacing:-.03em; color:var(--ink); }
      .ov-chat-hero p { margin:8px 0 0; font-size:14px; color:var(--muted); }
      .ov-chat-mode-bar { width:min(720px,100%); display:flex; justify-content:flex-start; align-items:center; gap:8px; margin-bottom:10px; }
      .ov-concierge-btn { display:inline-flex; align-items:center; gap:6px; border:1px solid var(--line); background:var(--card,#fff); color:var(--ink); border-radius:999px; padding:7px 14px; font:inherit; font-size:13px; font-weight:600; cursor:pointer; box-shadow:0 2px 8px rgba(15,23,42,.05); transition:border-color .15s, background .15s, color .15s; }
      .ov-concierge-btn:hover { border-color:var(--accent,#0b72b9); color:var(--accent,#0b72b9); }
      .ov-concierge-btn.active { background:var(--accent,#0b72b9); color:#fff; border-color:var(--accent,#0b72b9); }
      .ov-composer { width:min(720px,100%); background:var(--card,#fff); border:1px solid var(--line); border-radius:22px; padding:14px 16px 12px; box-shadow:0 12px 36px rgba(15,23,42,.08); transition:border-color .15s, box-shadow .15s; }
      .ov-composer:focus-within { border-color:var(--accent,#0b72b9); box-shadow:0 12px 36px rgba(15,23,42,.1), 0 0 0 3px color-mix(in srgb,var(--accent,#0b72b9) 14%,transparent); }
      .ov-composer textarea { width:100%; min-height:52px; max-height:200px; border:0; outline:0; resize:none; background:transparent; color:var(--ink); font:inherit; font-size:15px; line-height:1.5; padding:0; box-sizing:border-box; }
      .ov-composer-foot { display:flex; justify-content:space-between; align-items:center; gap:10px; margin-top:10px; padding-top:8px; border-top:1px solid color-mix(in srgb,var(--line) 65%,transparent); }
      .ov-composer-meta { display:inline-flex; align-items:center; gap:8px; font-size:12px; color:var(--muted); }
      .ov-send-btn { width:36px; height:36px; border-radius:50%; border:0; background:var(--accent,#0b72b9); color:#fff; display:inline-flex; align-items:center; justify-content:center; cursor:pointer; transition:opacity .15s, transform .1s; flex:0 0 auto; }
      .ov-send-btn:hover:not(:disabled) { opacity:.9; }
      .ov-send-btn:active:not(:disabled) { transform:scale(.95); }
      .ov-send-btn:disabled { opacity:.45; cursor:default; }
      .ov-send-btn svg { width:18px; height:18px; }
      .ov-prompts { display:flex; flex-wrap:wrap; justify-content:center; gap:8px; margin-top:16px; max-width:720px; }
      .ov-prompts[hidden], .ov-composer[hidden], #ovAuditConcierge[hidden] { display:none !important; }
      .ov-prompt-chip { border:1px solid var(--line); background:var(--card,#fff); color:var(--ink); border-radius:999px; padding:7px 14px; font:inherit; font-size:13px; cursor:pointer; transition:border-color .15s, background .15s; }
      .ov-prompt-chip:hover { border-color:var(--accent,#0b72b9); background:color-mix(in srgb,var(--accent,#0b72b9) 5%,var(--card)); }
      .ov-tooltip { position:fixed; z-index:2000; pointer-events:none; background:#111827; color:#fff; padding:7px 10px; border-radius:8px; font-size:12px; line-height:1.45; box-shadow:0 8px 20px rgba(0,0,0,.22); opacity:0; transition:opacity .12s ease; white-space:nowrap; }
      .ov-tooltip.on { opacity:1; }
    `;
    document.head.appendChild(s);
  }

  function wireTooltips(root) {
    let tip = document.getElementById("jbOvTooltip");
    if (!tip) {
      tip = document.createElement("div");
      tip.id = "jbOvTooltip";
      tip.className = "ov-tooltip";
      document.body.appendChild(tip);
    }
    root.querySelectorAll("[data-ov-tip]").forEach((el) => {
      el.addEventListener("mouseenter", (ev) => {
        tip.innerHTML = el.getAttribute("data-ov-tip") || "";
        tip.classList.add("on");
        tip.style.left = Math.min(window.innerWidth - 220, ev.clientX + 12) + "px";
        tip.style.top = Math.max(12, ev.clientY - 38) + "px";
      });
      el.addEventListener("mousemove", (ev) => {
        tip.style.left = Math.min(window.innerWidth - 220, ev.clientX + 12) + "px";
        tip.style.top = Math.max(12, ev.clientY - 38) + "px";
      });
      el.addEventListener("mouseleave", () => tip.classList.remove("on"));
    });
  }

  // 1. Monthly Cash Flow Grouped Bar + Net Line SVG Chart
  function buildCashFlowSvg(series, cur) {
    const items = (series || []).slice(-8);
    const hasData = items.some((m) => Math.abs(Number(m.cash_in || 0)) > 0.005 || Math.abs(Number(m.cash_out || 0)) > 0.005);
    if (!items.length || !hasData) {
      return `<div class="ov-empty-chart">
        <strong>${esc(L("暫未有現金流記錄", "No cash movements in this period yet"))}</strong>
        <span>${esc(L("匯入銀行對帳單或記錄收付款後，將自動繪製每月現金流入／流出圖表。", "Import a bank statement PDF or record payments to see monthly cash flow trends."))}</span>
      </div>`;
    }
    const W = 520, H = 210, padL = 48, padR = 14, padT = 16, padB = 30;
    const plotW = W - padL - padR, plotH = H - padT - padB;
    const maxVal = Math.max(1, ...items.flatMap((m) => [Math.abs(Number(m.cash_in || 0)), Math.abs(Number(m.cash_out || 0))]));
    const yScale = (v) => padT + plotH - (Math.max(0, v) / maxVal) * plotH;

    const gridTicks = [0, 0.25, 0.5, 0.75, 1];
    const gridLines = gridTicks.map((t) => {
      const y = (padT + plotH * (1 - t)).toFixed(1);
      const val = maxVal * t;
      return `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="currentColor" stroke-opacity="0.09" stroke-dasharray="${t === 0 ? "" : "3,3"}"/>
        <text x="${padL - 8}" y="${Number(y) + 4}" text-anchor="end" font-size="10.5" fill="#6b7280">${esc(fmtShort(val))}</text>`;
    }).join("");

    const slotW = plotW / items.length;
    const barW = Math.min(22, Math.max(8, slotW * 0.28));
    const netPts = [];
    const bars = items.map((m, i) => {
      const cx = padL + slotW * i + slotW / 2;
      const cin = Math.max(0, Number(m.cash_in || 0));
      const cout = Math.max(0, Number(m.cash_out || 0));
      const net = cin - cout;
      const hIn = (cin / maxVal) * plotH;
      const hOut = (cout / maxVal) * plotH;
      const yIn = padT + plotH - hIn;
      const yOut = padT + plotH - hOut;
      const lbl = String(m.month || m.label || `#${i + 1}`).slice(-7);
      const tipHtml = esc(`<strong>${lbl}</strong><br>${L("流入", "Cash In")}: ${fmtFull(cur, cin)}<br>${L("流出", "Cash Out")}: ${fmtFull(cur, cout)}<br>${L("淨現金流", "Net")}: ${fmtFull(cur, net)}`);
      netPts.push(`${cx.toFixed(1)},${yScale(Math.max(0, net)).toFixed(1)}`);
      return `
        <g data-ov-tip="${tipHtml}">
          <rect class="ov-bar-rect" x="${(cx - barW - 2).toFixed(1)}" y="${yIn.toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(2, hIn).toFixed(1)}" rx="4" fill="#10b981"/>
          <rect class="ov-bar-rect" x="${(cx + 2).toFixed(1)}" y="${yOut.toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(2, hOut).toFixed(1)}" rx="4" fill="#f59e0b"/>
          <text x="${cx.toFixed(1)}" y="${H - 8}" text-anchor="middle" font-size="10.5" fill="#6b7280">${esc(lbl)}</text>
        </g>`;
    }).join("");

    const netLine = items.length > 1
      ? `<polyline fill="none" stroke="#2563eb" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" points="${netPts.join(" ")}" opacity="0.85"/>`
      : "";

    return `<div class="ov-svg-wrap"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(L("每月現金流圖表", "Monthly cash flow chart"))}">${gridLines}${bars}${netLine}</svg></div>`;
  }

  // 2. Profit & Loss Donut Ring + Top Breakdown Bars
  function buildPnlDonut(pl, cur) {
    const inc = Math.max(0, Number(pl.total_income || 0));
    const exp = Math.max(0, Number(pl.total_expenses || 0));
    const net = Number(pl.net_profit ?? (inc - exp));
    const total = inc + exp;
    const margin = inc > 0 ? Math.round((net / inc) * 1000) / 10 : 0;

    const R = 58, C = 2 * Math.PI * R;
    const incLen = total > 0 ? (inc / total) * C : 0;
    const expLen = total > 0 ? (exp / total) * C : 0;

    const donutSvg = `
      <svg viewBox="0 0 156 156" width="156" height="156" role="img" aria-label="${esc(L("收入與支出比例", "Income vs Expenses donut"))}">
        <circle cx="78" cy="78" r="${R}" fill="none" stroke="#e5e7eb" stroke-width="18"/>
        ${total > 0 ? `
          <circle cx="78" cy="78" r="${R}" fill="none" stroke="#10b981" stroke-width="18"
            stroke-dasharray="${incLen.toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 78 78)"
            data-ov-tip="${esc(L("總收入", "Total Income") + ": " + fmtFull(cur, inc))}"/>
          <circle cx="78" cy="78" r="${R}" fill="none" stroke="#f97316" stroke-width="18"
            stroke-dasharray="${expLen.toFixed(1)} ${C.toFixed(1)}" stroke-dashoffset="${(-incLen).toFixed(1)}" transform="rotate(-90 78 78)"
            data-ov-tip="${esc(L("總支出", "Total Expenses") + ": " + fmtFull(cur, exp))}"/>
        ` : ""}
        <text x="78" y="72" text-anchor="middle" font-size="11" fill="#6b7280">${esc(L("利潤率", "Margin"))}</text>
        <text x="78" y="92" text-anchor="middle" font-size="18" font-weight="700" fill="${net >= 0 ? "#065f46" : "#b91c1c"}">${total > 0 ? margin + "%" : "—"}</text>
      </svg>`;

    const maxBar = Math.max(inc, exp, Math.abs(net), 1);
    const rows = [
      { label: L("總收入", "Total Income"), val: inc, color: "#10b981" },
      { label: L("總支出", "Total Expenses"), val: exp, color: "#f97316" },
      { label: L("淨利潤 / (虧損)", "Net Profit / (Loss)"), val: net, color: net >= 0 ? "#2563eb" : "#ef4444" },
    ];
    const barsHtml = `<div class="ov-breakdown">` + rows.map((r) => `
      <div class="ov-bk-row">
        <div class="ov-bk-top"><span>${esc(r.label)}</span><strong style="color:${r.val < 0 ? "#b91c1c" : "inherit"}">${esc(fmtFull(cur, r.val))}</strong></div>
        <div class="ov-bk-track"><div class="ov-bk-fill" style="width:${Math.min(100, (Math.abs(r.val) / maxBar) * 100).toFixed(1)}%;background:${r.color}"></div></div>
      </div>`).join("") + `</div>`;

    return `<div class="ov-donut-wrap">${donutSvg}${barsHtml}</div>`;
  }

  // 3. Receivables vs Payables Ageing Grouped Bar Chart
  function buildAgeingSvg(ar, ap, cur) {
    const keys = [
      ["current", L("未到期", "Current")],
      ["1_30", "1–30d"],
      ["31_60", "31–60d"],
      ["61_90", "61–90d"],
      ["90_plus", "90d+"],
    ];
    const arT = ar?.totals || {};
    const apT = ap?.totals || {};
    const data = keys.map(([k, lbl]) => ({
      lbl,
      arVal: Math.max(0, Number(arT[k] || arT["days_" + k] || 0)),
      apVal: Math.max(0, Number(apT[k] || apT["days_" + k] || 0)),
    }));
    const totalAr = Math.max(0, Number(arT.total || 0));
    const totalAp = Math.max(0, Number(apT.total || 0));
    const bucketSum = data.reduce((s, d) => s + d.arVal + d.apVal, 0);
    // Fallback to single Current bar if API only returned totals.total
    if (bucketSum === 0 && (totalAr > 0 || totalAp > 0)) {
      data[0].arVal = totalAr;
      data[0].apVal = totalAp;
    }
    const maxVal = Math.max(1, ...data.flatMap((d) => [d.arVal, d.apVal]));
    if (totalAr === 0 && totalAp === 0 && bucketSum === 0) {
      return `<div class="ov-empty-chart">
        <strong>${esc(L("沒有未清應收或應付賬款", "No open receivables or payables"))}</strong>
        <span>${esc(L("開立銷售發票或錄入採購賬單後，將自動顯示賬齡分佈。", "Issue invoices or enter bills to track AR/AP ageing buckets here."))}</span>
      </div>`;
    }
    const W = 520, H = 195, padL = 48, padR = 14, padT = 16, padB = 30;
    const plotW = W - padL - padR, plotH = H - padT - padB;
    const grid = [0, 0.5, 1].map((t) => {
      const y = (padT + plotH * (1 - t)).toFixed(1);
      return `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="currentColor" stroke-opacity="0.09" stroke-dasharray="${t === 0 ? "" : "3,3"}"/>
        <text x="${padL - 8}" y="${Number(y) + 4}" text-anchor="end" font-size="10.5" fill="#6b7280">${esc(fmtShort(maxVal * t))}</text>`;
    }).join("");
    const slotW = plotW / data.length;
    const bw = Math.min(24, slotW * 0.3);
    const cols = data.map((d, i) => {
      const cx = padL + slotW * i + slotW / 2;
      const hAr = (d.arVal / maxVal) * plotH;
      const hAp = (d.apVal / maxVal) * plotH;
      const tip = esc(`<strong>${d.lbl}</strong><br>${L("應收賬款 (AR)", "Receivables")}: ${fmtFull(cur, d.arVal)}<br>${L("應付賬款 (AP)", "Payables")}: ${fmtFull(cur, d.apVal)}`);
      return `<g data-ov-tip="${tip}">
        <rect class="ov-bar-rect" x="${(cx - bw - 2).toFixed(1)}" y="${(padT + plotH - hAr).toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(2, hAr).toFixed(1)}" rx="4" fill="#2563eb"/>
        <rect class="ov-bar-rect" x="${(cx + 2).toFixed(1)}" y="${(padT + plotH - hAp).toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(2, hAp).toFixed(1)}" rx="4" fill="#ef4444"/>
        <text x="${cx.toFixed(1)}" y="${H - 8}" text-anchor="middle" font-size="10.5" fill="#6b7280">${esc(d.lbl)}</text>
      </g>`;
    }).join("");
    return `<div class="ov-svg-wrap"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(L("應收與應付賬齡圖表", "AR and AP ageing chart"))}">${grid}${cols}</svg></div>`;
  }

  // 4. Bank & Cash Balances Proportion Bars
  function buildBankBars(banks, cur) {
    if (!banks?.length) {
      return `<div class="ov-empty-chart">
        <strong>${esc(L("尚未連結銀行結餘", "No bank balances yet"))}</strong>
        <span>${esc(L("於「會計 → 銀行對賬」匯入 PDF 對帳單即可追蹤結餘。", "Import a PDF statement under Accounting → Bank reconciliation."))}</span>
      </div>`;
    }
    const items = banks.map((b) => ({
      name: `${b.code} ${b.name}`,
      bal: Number(b.recon?.balance_per_books || 0),
    }));
    const maxAbs = Math.max(1, ...items.map((x) => Math.abs(x.bal)));
    return `<div class="ov-breakdown">` + items.map((x) => `
      <div class="ov-bk-row">
        <div class="ov-bk-top"><span>${esc(x.name)}</span><strong style="color:${x.bal < 0 ? "#b91c1c" : "inherit"}">${esc(fmtFull(cur, x.bal))}</strong></div>
        <div class="ov-bk-track"><div class="ov-bk-fill" style="width:${Math.min(100, (Math.abs(x.bal) / maxAbs) * 100).toFixed(1)}%;background:${x.bal < 0 ? "#ef4444" : "#0ea5e9"}"></div></div>
      </div>`).join("") + `</div>`;
  }

  const EDIT_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 1 1 3 3L7 19l-4 1 1-4Z"/></svg>';
  const SEND_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5"/><path d="m5 12 7-7 7 7"/></svg>';

  function renderOverviewChatHome({ main, client, currency, onEditHomepage }) {
    const clientObj = (typeof clientList !== "undefined" ? clientList : []).find((c) => String(c.id) === String(client));
    const clientName = clientObj?.name || L("當前客戶", "Active client");
    const hr = (typeof hkHour === "function") ? hkHour() : new Date().getHours();
    const greeting = hr < 12 ? L("早安，有甚麼可以幫到你？", "Good morning, how can I help?")
      : hr < 18 ? L("午安，有甚麼可以幫到你？", "Good afternoon, how can I help?")
        : L("晚上好，有甚麼可以幫到你？", "Good evening, how can I help?");
    const suggestions = isTc()
      ? ["總結本年度損益表及主要開支", "檢查未對賬的銀行月結單項目", "列出待覆核的 AI 文件分析", "協助核對 BIR51 利得稅計算"]
      : ["Summarize Profit & Loss for this period", "Check unreconciled bank statement lines", "List pending AI document reviews", "Review BIR51 Profits Tax computation"];

    main.innerHTML = `
      <div class="ios-sales ios-accounting">
        <div class="ov-chat-home">
          <div class="ov-chat-hero">
            <h1>${esc(greeting)}</h1>
          </div>
          <div class="ov-chat-mode-bar">
            <button type="button" class="ov-concierge-btn" id="ovConciergeToggleBtn">🤖 ${esc(L("AI 審計管家", "AI Audit Concierge"))}</button>
          </div>
          <form class="ov-composer" id="ovChatComposerForm">
            <textarea id="ovChatInput" rows="2" placeholder="${esc(L("輸入訊息開始對話…", "Message JournalBot…"))}"></textarea>
            <div class="ov-composer-foot" style="justify-content:flex-end;border-top:0;padding-top:4px;margin-top:4px">
              <button type="submit" class="ov-send-btn" id="ovChatSendBtn" aria-label="${esc(L("發送", "Send"))}">${SEND_ICON}</button>
            </div>
          </form>
          <div class="ov-prompts" id="ovChatPrompts">
            ${suggestions.map((q) => `<button type="button" class="ov-prompt-chip" data-ov-prompt="${esc(q)}">${esc(q)}</button>`).join("")}
          </div>
          <div id="ovAuditConcierge" style="width:min(720px,100%);" hidden></div>
        </div>
      </div>`;

    const input = document.getElementById("ovChatInput");
    const sendBtn = document.getElementById("ovChatSendBtn");
    const form = document.getElementById("ovChatComposerForm");

    const autoGrow = () => {
      if (!input) return;
      input.style.height = "auto";
      input.style.height = Math.min(200, Math.max(52, input.scrollHeight)) + "px";
    };
    input?.addEventListener("input", autoGrow);
    input?.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter" && !ev.shiftKey && !ev.isComposing) {
        ev.preventDefault();
        form?.requestSubmit();
      }
    });
    main.querySelectorAll("[data-ov-prompt]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (!input) return;
        input.value = btn.dataset.ovPrompt || "";
        autoGrow();
        input.focus();
      });
    });

    const conEl = document.getElementById("ovAuditConcierge");
    const promptsEl = document.getElementById("ovChatPrompts");
    const conToggleBtn = document.getElementById("ovConciergeToggleBtn");
    let conciergeOpen = false;
    let conciergeMounted = false;

    const setConciergeOpen = (open) => {
      conciergeOpen = open;
      if (form) form.hidden = open;
      if (promptsEl) promptsEl.hidden = open;
      if (conEl) conEl.hidden = !open;
      if (conToggleBtn) {
        conToggleBtn.classList.toggle("active", open);
        conToggleBtn.textContent = open
          ? L("← 返回對話輸入框", "← Back to Chat Input")
          : "🤖 " + L("AI 審計管家", "AI Audit Concierge");
      }
      if (open && !conciergeMounted && conEl && typeof window.jbMountAuditConcierge === "function") {
        conciergeMounted = true;
        window.jbMountAuditConcierge({
          container: conEl,
          client,
          onAskAi: (promptText) => {
            if (!input || !form) return;
            input.value = promptText;
            autoGrow();
            form.requestSubmit();
          },
        });
      }
    };

    conToggleBtn?.addEventListener("click", () => setConciergeOpen(!conciergeOpen));

    form?.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const raw = String(input?.value || "").trim();
      if (!raw) return;
      if (sendBtn) sendBtn.disabled = true;
      try {
        const readJson = async (r) => { const d = await r.json().catch(() => ({})); if (!r.ok) throw Error(d.error || r.statusText); return d; };
        const fleet = await fetch("/api/bots?messages=0").then(readJson);
        const bots = fleet.bots || [];
        const bot = bots.find((b) => /journalbot/i.test(String(b.name || ""))) || bots[0];
        if (!bot?.id) throw Error(L("請先在對話頁面建立 JournalBot。", "Open Chat and create a JournalBot first."));
        const title = raw.slice(0, 60);
        const created = await fetch("/api/bots/" + encodeURIComponent(bot.id) + "/tasks", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ title, select: true }),
        }).then(readJson);
        const threadId = created.task?.threadId;
        if (!threadId) throw Error(L("無法建立新對話。", "Could not create a new conversation."));
        await fetch("/api/bots/" + encodeURIComponent(bot.id) + "/tasks/" + encodeURIComponent(threadId), {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: "{}",
        }).catch(() => {});
        await fetch("/api/bots/" + encodeURIComponent(bot.id) + "/messages", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ text: raw, threadId, sendId: "home-" + crypto.randomUUID() }),
        }).then(readJson);
        const frame = document.getElementById("chatFrame");
        if (frame) {
          let revealed = false;
          const revealFrame = () => {
            if (revealed) return;
            revealed = true;
            frame.style.transition = "opacity .16s ease";
            frame.style.opacity = "1";
          };
          const safetyTimer = setTimeout(revealFrame, 2800);
          const selectNewThreadInFrame = () => {
            let tries = 0;
            const timer = setInterval(() => {
              tries++;
              try {
                const doc = frame.contentDocument;
                if (doc) {
                  const botRow = doc.querySelector(`[data-sidebar-bot-row="${CSS.escape(bot.id)}"]`);
                  if (botRow) {
                    botRow.click();
                    clearInterval(timer);
                    let subTries = 0;
                    let menuOpened = false;
                    const subTimer = setInterval(() => {
                      subTries++;
                      try {
                        const direct = doc.querySelector(`[data-sidebar-activity-row="${CSS.escape(threadId)}"]`);
                        if (direct) {
                          direct.click();
                          clearInterval(subTimer);
                          clearTimeout(safetyTimer);
                          setTimeout(revealFrame, 120);
                          return;
                        }
                        const matchRow = [...doc.querySelectorAll('[role="treeitem"], [role="menuitem"], [role="option"], [role="listbox"] button, [role="menu"] button, [data-radix-popper-content-wrapper] button, [role="dialog"] button')].find((el) => {
                          if (el.closest("aside") && el.getAttribute("role") !== "treeitem") return false;
                          const txt = (el.textContent || "").trim();
                          const aria = (el.getAttribute("aria-label") || "").trim();
                          return (txt && txt.includes(title)) || (aria && aria.includes(title));
                        });
                        if (matchRow) {
                          matchRow.click();
                          clearInterval(subTimer);
                          clearTimeout(safetyTimer);
                          setTimeout(revealFrame, 140);
                          return;
                        }
                        if (!menuOpened && subTries >= 2) {
                          const headerBtn =
                            doc.querySelector('main button[aria-label*="threads" i]') ||
                            doc.querySelector('header button[aria-label*="threads" i]') ||
                            [...doc.querySelectorAll('main button, header button')].find((b) => {
                              const txt = (b.textContent || "").trim();
                              return txt.includes(bot.name || "JournalBot") && (b.getAttribute("aria-haspopup") || txt.includes("•") || txt.includes("Main"));
                            });
                          if (headerBtn) { headerBtn.click(); menuOpened = true; }
                        }
                      } catch {}
                      if (subTries >= 28) { clearInterval(subTimer); revealFrame(); }
                    }, 120);
                    return;
                  }
                }
              } catch {}
              if (tries >= 30) { clearInterval(timer); revealFrame(); }
            }, 120);
          };
          frame.style.transition = "none";
          frame.style.opacity = "0";
          frame.onload = selectNewThreadInFrame;
          frame.src = "about:blank";
          setTimeout(() => { frame.src = "/"; }, 30);
        }
        if (typeof selectTab === "function") selectTab("chat");
      } catch (e) {
        if (typeof showNotice === "function") showNotice(e.message || String(e), false);
        if (sendBtn) sendBtn.disabled = false;
      }
    });
  }

  function renderRichOverview({
    main, client, asOf, currency, pl, ar, ap, banks, cash,
    invAwait, invOver, billAwait, billOver, paidRecent, expenses, tasks, visible, onEditHomepage,
  }) {
    ensureOverviewChartStyles();
    if (typeof window.jbAcctEnsureStyles === "function") window.jbAcctEnsureStyles();
    if (localStorage.getItem("jb_overview_chat_mode") === "1") {
      return renderOverviewChatHome({ main, client, currency, onEditHomepage });
    }

    const totalBank = (banks || []).reduce((s, b) => s + Number(b.recon?.balance_per_books || 0), 0);
    const inc = Number(pl.total_income || 0);
    const exp = Number(pl.total_expenses || 0);
    const net = Number(pl.net_profit ?? (inc - exp));
    const margin = inc > 0 ? ` · ${L("利潤率", "Margin")} ${(net / inc * 100).toFixed(1)}%` : "";

    const hr = (typeof hkHour === "function") ? hkHour() : new Date().getHours();
    const rawUser = (document.querySelector("#profileToggle .profile-name")?.textContent || "").trim();
    const userName = rawUser && !/^(account|帳戶)$/i.test(rawUser) ? rawUser : "";
    const greetWord = hr < 12
      ? L("早安", "Good morning")
      : hr < 18
        ? L("午安", "Good afternoon")
        : L("晚上好", "Good evening");
    const greetingTitle = userName ? `${greetWord}, ${userName}` : greetWord;

    const fmtStatVal = (val) => {
      const n = Number(val || 0);
      const abs = Math.abs(n).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      const sign = n < 0 ? "-" : "";
      return `<span class="ov-stat-cur">${esc(currency || "HKD")}</span>${sign}${abs}`;
    };

    const kpis = `
      <div class="ov-hero-header">
        <div class="ov-hero-greet">
          <h1>${esc(greetingTitle)}</h1>
        </div>
        <div class="ov-hero-stats">
          <button type="button" class="ov-hero-stat" data-jump="pl">
            <span class="ov-hero-stat-val">${fmtStatVal(inc)}</span>
            <span class="ov-hero-stat-lbl">${esc(L("總收入", "Total Income"))}</span>
          </button>
          <button type="button" class="ov-hero-stat" data-jump="pl">
            <span class="ov-hero-stat-val">${fmtStatVal(exp)}</span>
            <span class="ov-hero-stat-lbl">${esc(L("總支出", "Total Expenses"))}</span>
          </button>
          <button type="button" class="ov-hero-stat${net < 0 ? " is-neg" : ""}" data-jump="pl">
            <span class="ov-hero-stat-val">${fmtStatVal(net)}</span>
            <span class="ov-hero-stat-lbl">${esc(L("淨利潤 / (虧損)", "Net Profit / (Loss)"))}</span>
          </button>
          <button type="button" class="ov-hero-stat" data-jump="bank">
            <span class="ov-hero-stat-val">${fmtStatVal(totalBank)}</span>
            <span class="ov-hero-stat-lbl">${esc(L("銀行及現金結餘", "Bank & Cash Balance"))}</span>
          </button>
        </div>
      </div>`;

    const chartCards = [];
    if (visible.has("cash_in_out")) {
      chartCards.push(`
        <section class="ov-chart-card">
          <div class="ov-chart-head">
            <div>
              <h3>${esc(L("每月現金流入與流出", "Cash In & Out"))}</h3>
              <p class="ov-chart-sub">${esc(L("流入：", "In: ") + fmtFull(currency, cash.totals?.cash_in || 0) + " · " + L("流出：", "Out: ") + fmtFull(currency, cash.totals?.cash_out || 0))}</p>
            </div>
            <div class="ov-legend">
              <span class="ov-legend-item"><i class="ov-dot" style="background:#10b981"></i>${esc(L("現金流入", "Cash In"))}</span>
              <span class="ov-legend-item"><i class="ov-dot" style="background:#f59e0b"></i>${esc(L("現金流出", "Cash Out"))}</span>
              <span class="ov-legend-item"><i class="ov-dot" style="background:#2563eb"></i>${esc(L("淨額", "Net"))}</span>
            </div>
          </div>
          ${buildCashFlowSvg(cash.series || [], currency)}
        </section>`);
    }
    if (visible.has("profit_loss")) {
      chartCards.push(`
        <section class="ov-chart-card">
          <div class="ov-chart-head">
            <div>
              <h3>${esc(L("損益結構與利潤率", "Profit & Loss Breakdown"))}</h3>
              <p class="ov-chart-sub">${esc(L("截至 ", "As at ") + asOf)}</p>
            </div>
            <button type="button" class="btn small" data-jump="pl">${esc(L("損益表", "P&L Report"))}</button>
          </div>
          ${buildPnlDonut(pl, currency)}
        </section>`);
    }
    if (visible.has("invoices_owed") || visible.has("bills_to_pay")) {
      chartCards.push(`
        <section class="ov-chart-card">
          <div class="ov-chart-head">
            <div>
              <h3>${esc(L("應收與應付賬齡分佈", "Receivables & Payables Ageing"))}</h3>
              <p class="ov-chart-sub">${esc(L("應收 ", "AR ") + invAwait.length + L(" 筆 (逾期 ", " (") + invOver.length + L(") · 應付 ", " overdue) · AP ") + billAwait.length + L(" 筆 (逾期 ", " (") + billOver.length + L(")", " overdue)"))}</p>
            </div>
            <div class="ov-legend">
              <span class="ov-legend-item"><i class="ov-dot" style="background:#2563eb"></i>${esc(L("應收 (AR)", "Receivables"))}</span>
              <span class="ov-legend-item"><i class="ov-dot" style="background:#ef4444"></i>${esc(L("應付 (AP)", "Payables"))}</span>
            </div>
          </div>
          ${buildAgeingSvg(ar, ap, currency)}
        </section>`);
    }
    if (visible.has("bank")) {
      chartCards.push(`
        <section class="ov-chart-card">
          <div class="ov-chart-head">
            <div>
              <h3>${esc(L("銀行及現金賬戶結餘", "Bank & Cash Accounts"))}</h3>
              <p class="ov-chart-sub">${esc(L("賬面結餘 · 截至 ", "Book balance · As at ") + asOf)}</p>
            </div>
            <button type="button" class="btn small" data-jump="bank">${esc(L("銀行對賬", "Reconcile"))}</button>
          </div>
          ${buildBankBars(banks, currency)}
        </section>`);
    }

    const lowerCards = [];
    if (visible.has("tasks")) {
      lowerCards.push(`
        <section class="ov-chart-card">
          <div class="ov-chart-head"><h3>${esc(L("待辦事項", "Tasks"))}</h3></div>
          ${tasks.length
            ? `<div class="ov-mini-list">${tasks.map((tk) => `<div class="ov-mini-item"><span>${esc(tk)}</span><span class="ios-badge draft">${esc(L("待處理", "Open"))}</span></div>`).join("")}</div>`
            : `<p class="muted" style="margin:0;font-size:13px">${esc(L("目前所有項目已處理完畢。", "You are all caught up."))}</p>`}
        </section>`);
    }
    if (visible.has("recent_payments")) {
      lowerCards.push(`
        <section class="ov-chart-card">
          <div class="ov-chart-head"><h3>${esc(L("最近發票收款", "Recent Invoice Payments"))}</h3><button type="button" class="btn small" data-jump="invoices">${esc(L("發票", "Invoices"))}</button></div>
          ${paidRecent.length
            ? `<div class="ov-mini-list">${paidRecent.slice(0, 5).map((d) => `<div class="ov-mini-item"><span>${esc(d.number)} · ${esc(d.customer || "")}</span><strong>${esc(fmtFull(currency, d.paid))}</strong></div>`).join("")}</div>`
            : `<p class="muted" style="margin:0;font-size:13px">${esc(L("尚未有收款記錄。", "No payments recorded yet."))}</p>`}
        </section>`);
    }
    if (visible.has("expenses_review")) {
      lowerCards.push(`
        <section class="ov-chart-card">
          <div class="ov-chart-head"><h3>${esc(L("待覆核報銷", "Expenses to Review"))}</h3><button type="button" class="btn small" data-jump="expenses">${esc(L("管理報銷", "Manage"))}</button></div>
          ${expenses.length
            ? `<div class="ov-mini-list">${expenses.slice(0, 5).map((e) => `<div class="ov-mini-item"><span>${esc(e.description || e.date)}</span><strong>${esc(fmtFull(currency, e.amount))}</strong></div>`).join("")}</div>`
            : `<p class="muted" style="margin:0;font-size:13px">${esc(L("沒有待覆核報銷項目。", "No expenses awaiting review."))}</p>`}
        </section>`);
    }

    const homeBody = `
      ${kpis}
      ${chartCards.length ? `<div class="ov-grid-2">${chartCards.join("")}</div>` : ""}
      ${lowerCards.length ? `<div class="ov-grid-3">${lowerCards.join("")}</div>` : ""}`;

    main.innerHTML = `<div class="ios-sales ios-accounting">${
      window.jbPdShell
        ? window.jbPdShell.render({
            parent: L("會計", "Accounting"),
            title: L("主頁", "Home"),
            bodyHtml: homeBody,
          })
        : `<div class="ios-title-row"><div><h1>${esc(L("主頁", "Home"))}</h1></div></div>${homeBody}`
    }</div>`;
    if (window.jbPdShell) window.jbPdShell.wire(() => { if (typeof render === "function") render(); });

    wireTooltips(main);
  }

  function renderEmptyChatHome(main) {
    if (!main) return;
    ensureOverviewChartStyles();
    const hr = (typeof hkHour === "function") ? hkHour() : new Date().getHours();
    const greeting = hr < 12 ? L("早安，有甚麼可以幫到你？", "Good morning, how can I help?")
      : hr < 18 ? L("午安，有甚麼可以幫到你？", "Good afternoon, how can I help?")
        : L("晚上好，有甚麼可以幫到你？", "Good evening, how can I help?");
    const suggestions = isTc()
      ? ["我想建立新公司並開始準備審計報告", "幫我從商業登記證 (BR) 建立新客戶", "開始 5 步審計文件收集流程"]
      : ["Set up a new company and start audit prep", "Create a client from BR / CI / NAR1", "Start the 5-step audit workflow"];

    main.innerHTML = `
      <div class="ios-sales ios-accounting">
        <div class="ov-chat-home">
          <div class="ov-chat-hero">
            <h1>${esc(greeting)}</h1>
          </div>
          <div class="ov-chat-mode-bar">
            <button type="button" class="ov-concierge-btn" id="ovEmptyConciergeBtn">🤖 ${esc(L("AI 審計管家", "AI Audit Concierge"))}</button>
          </div>
          <div id="ovEmptyFeed" style="width:min(720px,100%);display:flex;flex-direction:column;gap:10px;margin-bottom:12px;" hidden></div>
          <form class="ov-composer" id="ovEmptyComposerForm">
            <textarea id="ovEmptyChatInput" rows="2" placeholder="${esc(L("輸入訊息開始對話（例如：幫我建立新客戶並開始審計）…", "Message JournalBot (e.g. Set up a new company and start audit)…"))}"></textarea>
            <div class="ov-composer-foot" style="justify-content:flex-end;border-top:0;padding-top:4px;margin-top:4px">
              <button type="submit" class="ov-send-btn" id="ovEmptySendBtn" aria-label="${esc(L("發送", "Send"))}">${SEND_ICON}</button>
            </div>
          </form>
          <div class="ov-prompts" id="ovEmptyPrompts">
            ${suggestions.map((q) => `<button type="button" class="ov-prompt-chip" data-ov-empty-prompt="${esc(q)}">${esc(q)}</button>`).join("")}
          </div>
        </div>
      </div>`;

    const feed = main.querySelector("#ovEmptyFeed");
    const input = main.querySelector("#ovEmptyChatInput");
    const form = main.querySelector("#ovEmptyComposerForm");
    const promptsEl = main.querySelector("#ovEmptyPrompts");
    const conBtn = main.querySelector("#ovEmptyConciergeBtn");

    const appendBubble = (role, html) => {
      feed.hidden = false;
      const turn = document.createElement("div");
      turn.style.cssText = `display:flex;justify-content:${role === "user" ? "flex-end" : "flex-start"};`;
      const bg = role === "user" ? "#636973" : "#f1f2f4";
      const fg = role === "user" ? "#ffffff" : "#1f2329";
      const rad = role === "user" ? "18px 18px 6px 18px" : "18px 18px 18px 6px";
      turn.innerHTML = `<div style="max-width:86%;padding:12px 16px;border-radius:${rad};background:${bg};color:${fg};font-size:13.5px;line-height:1.55;text-align:left;">${html}</div>`;
      feed.appendChild(turn);
      return turn;
    };

    const handleCompanyDocUpload = async (files, triggerEl) => {
      const file = (files && files[0]) || null;
      if (!file) return;
      if (triggerEl) triggerEl.style.pointerEvents = "none";
      appendBubble("user", esc(L(`📎 已上載公司文件：${file.name}`, `📎 Uploaded company document: ${file.name}`)));
      const aiWait = appendBubble("ai", `⏳ ${esc(L("正在讀取公司名稱及註冊資料，並自動建立會計客戶…", "Reading company name & registration details and creating client…"))}`);
      try {
        const r = await fetch("/books/clients/auto-create-from-doc?name=" + encodeURIComponent(file.name), {
          method: "POST",
          headers: { "content-type": file.type || "application/octet-stream" },
          body: file,
        });
        const d = await r.json();
        if (!r.ok || !d.client) throw new Error(d.error || "Could not create client from document");
        const c = d.client;
        const extra = [
          d.extracted?.br_number ? `BR: ${d.extracted.br_number}` : "",
          d.extracted?.cr_number ? `CR: ${d.extracted.cr_number}` : "",
        ].filter(Boolean).join(" · ");
        aiWait.firstElementChild.innerHTML = `
          <div>✅ ${esc(L(
            `已自動識別公司「${c.name}」並成功建立會計客戶${extra ? `（${extra}）` : ""}！文件已歸檔至「${d.file?.folder_name || "01_法定公司文件"}」。`,
            `Identified "${c.name}" and created your accounting client${extra ? ` (${extra})` : ""}! Document filed in "${d.file?.folder_name || "01_Statutory"}".`
          ))}</div>
          <div style="margin-top:8px;font-size:12.5px;color:#475569">${esc(L("正在為您切換至新客戶並啟動 5 步 AI 審計管家…", "Switching to your new client and opening the 5-step AI Audit Concierge…"))}</div>
        `;
        localStorage.setItem("jb_overview_chat_mode", "1");
        if (typeof loadClients === "function") await loadClients();
        const sel = document.getElementById("client");
        if (sel) sel.value = String(c.id);
        if (typeof rememberClient === "function") rememberClient(String(c.id));
        if (typeof showNotice === "function") showNotice(L(`✅ 已自動建立客戶：${c.name}`, `✅ Created client: ${c.name}`), true);
        setTimeout(() => {
          if (typeof render === "function") render();
        }, 900);
      } catch (e) {
        if (triggerEl) triggerEl.style.pointerEvents = "";
        aiWait.firstElementChild.innerHTML = `<span class="bad">${esc(e.message || String(e))}</span>`;
      }
    };

    const showUploadCompanyPrompt = (userText) => {
      if (userText) appendBubble("user", esc(userText));
      if (promptsEl) promptsEl.hidden = true;
      const boxId = "jbAutoClientDrop_" + Date.now();
      const inputId = "jbAutoClientInput_" + Date.now();
      const turn = appendBubble("ai", `
        <div>${esc(L(
          "您好！系統目前尚未建立任何會計客戶 😊 請先上載貴公司的法定文件（商業登記證 BR、公司註冊證書 CI、周年申報表 NAR1 或上年度審計報告），支援 PDF 或手機相片（JPG/PNG）。上載後我會自動識別公司名稱並即時建立客戶！",
          "Hi! No accounting client is set up yet 😊 Please upload your company document (BR, CI, NAR1, or prior audited FS — PDF or mobile photo JPG/PNG). I'll automatically extract the company name and create the client for you!"
        ))}</div>
        <div id="${boxId}" style="margin-top:10px;border:2px dashed #cbd5e1;border-radius:14px;padding:18px 14px;text-align:center;background:#fff;cursor:pointer;">
          <div style="font-size:22px;margin-bottom:4px">🏢</div>
          <div style="font-weight:700;font-size:13px;margin-bottom:4px">${esc(L("拖放公司文件到此處（BR / CI / NAR1 / 審計報告）", "Drop company document here (BR / CI / NAR1 / FS)"))}</div>
          <div style="font-size:12px;color:#64748b;margin-bottom:10px">${esc(L("系統將自動讀取公司名稱並建立客戶", "Auto-extracts company name & creates client"))}</div>
          <label class="btn small primary" style="cursor:pointer;margin:0">
            📎 ${esc(L("選擇公司文件上載", "Upload Company Document"))}
            <input type="file" id="${inputId}" accept=".pdf,.png,.jpg,.jpeg,.webp,.docx" hidden>
          </label>
        </div>
      `);
      const dz = turn.querySelector("#" + boxId);
      const fi = turn.querySelector("#" + inputId);
      fi?.addEventListener("change", (ev) => handleCompanyDocUpload(ev.target.files, dz));
      dz?.addEventListener("dragover", (ev) => { ev.preventDefault(); dz.style.borderColor = "#2563eb"; dz.style.background = "#eff6ff"; });
      dz?.addEventListener("dragleave", () => { dz.style.borderColor = "#cbd5e1"; dz.style.background = "#fff"; });
      dz?.addEventListener("drop", (ev) => {
        ev.preventDefault();
        dz.style.borderColor = "#cbd5e1";
        dz.style.background = "#fff";
        handleCompanyDocUpload(ev.dataTransfer?.files, dz);
      });
    };

    const autoGrow = () => {
      if (!input) return;
      input.style.height = "auto";
      input.style.height = Math.min(200, Math.max(52, input.scrollHeight)) + "px";
    };
    input?.addEventListener("input", autoGrow);
    input?.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter" && !ev.shiftKey && !ev.isComposing) {
        ev.preventDefault();
        form?.requestSubmit();
      }
    });
    form?.addEventListener("submit", (ev) => {
      ev.preventDefault();
      const text = String(input?.value || "").trim();
      if (!text) return;
      input.value = "";
      autoGrow();
      showUploadCompanyPrompt(text);
    });
    conBtn?.addEventListener("click", () => {
      conBtn.classList.add("active");
      showUploadCompanyPrompt("");
    });
    main.querySelectorAll("[data-ov-empty-prompt]").forEach((btn) => {
      btn.addEventListener("click", () => showUploadCompanyPrompt(btn.dataset.ovEmptyPrompt || ""));
    });
  }

  function renderSalesOverviewDashboard({ main, client, currency, invoices = [], quotes = [], ar = null }) {
    if (!main) return;
    ensureOverviewChartStyles();

    const today = (typeof todayHK === "function") ? todayHK() : new Date().toISOString().slice(0, 10);
    const active = invoices.filter((d) => d.status !== "void");
    const draft = active.filter((d) => d.status === "draft");
    const paid = active.filter((d) => d.status === "paid");
    const open = active.filter((d) => d.status !== "draft" && d.status !== "paid" && Number(d.outstanding ?? d.total ?? 0) > 0.005);
    const overdue = open.filter((d) => d.due_date && String(d.due_date) < today);

    const sum = (rows, field = "total") => rows.reduce((s, r) => s + Number(r[field] ?? 0), 0);
    const totalSales = sum(active, "total");
    const paidAmt = sum(paid, "total") + open.reduce((s, r) => s + Math.max(0, Number(r.total || 0) - Number(r.outstanding || 0)), 0);
    const awaitAmt = sum(open, "outstanding");
    const overdueAmt = sum(overdue, "outstanding");
    const draftAmt = sum(draft, "total");

    const monthMap = new Map();
    for (const inv of active) {
      const ym = String(inv.date || "").slice(0, 7);
      if (!/^\d{4}-\d{2}$/.test(ym)) continue;
      if (!monthMap.has(ym)) monthMap.set(ym, { ym, paid: 0, open: 0, draft: 0 });
      const b = monthMap.get(ym);
      const tot = Number(inv.total || 0);
      if (inv.status === "draft") b.draft += tot;
      else if (inv.status === "paid") b.paid += tot;
      else {
        const out = Number(inv.outstanding ?? tot);
        b.paid += Math.max(0, tot - out);
        b.open += out;
      }
    }
    const months = [...monthMap.values()].sort((a, b) => a.ym.localeCompare(b.ym)).slice(-8);

    const buildSalesBarChart = () => {
      if (!months.length) {
        return `<div class="ov-empty-chart"><strong>${esc(L("尚無發票銷售趨勢數據", "No invoice trend data yet"))}</strong><span>${esc(L("在步驟 2 上載收入單據或建立發票後，此處將顯示每月銷售趨勢。", "Upload revenue documents in Step 2 or issue invoices to see monthly sales trends."))}</span></div>`;
      }
      const W = 560, H = 220, padL = 48, padR = 14, padT = 16, padB = 30;
      const plotW = W - padL - padR, plotH = H - padT - padB;
      const maxV = Math.max(1, ...months.map((m) => Math.max(m.paid + m.open, m.draft, 1)));
      const yOf = (v) => padT + plotH - (Math.max(0, v) / maxV) * plotH;
      const step = plotW / months.length;
      const bw = Math.min(22, Math.max(10, step * 0.28));

      const gridLines = [0, 0.25, 0.5, 0.75, 1].map((t) => {
        const val = maxV * t;
        const y = yOf(val);
        return `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="#e2e8f0" stroke-dasharray="${t === 0 ? "" : "3 3"}"/>
          <text x="${padL - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-size="10.5" fill="#64748b">${esc(fmtShort(val))}</text>`;
      }).join("");

      const bars = months.map((m, i) => {
        const cx = padL + step * (i + 0.5);
        const confirmed = m.paid + m.open;
        const h1 = Math.max(2, plotH - (yOf(confirmed) - padT));
        const h2 = Math.max(2, plotH - (yOf(m.draft) - padT));
        const tip1 = `${m.ym} · ${L("已確認銷售", "Confirmed")}: ${fmtFull(currency, confirmed)}`;
        const tip2 = `${m.ym} · ${L("草稿發票", "Draft")}: ${fmtFull(currency, m.draft)}`;
        return `
          ${confirmed > 0 ? `<rect class="ov-bar-rect" data-ov-tip="${esc(tip1)}" x="${(cx - bw - 2).toFixed(1)}" y="${(padT + plotH - h1).toFixed(1)}" width="${bw.toFixed(1)}" height="${h1.toFixed(1)}" rx="5" fill="#10b981"/>` : ""}
          ${m.draft > 0 ? `<rect class="ov-bar-rect" data-ov-tip="${esc(tip2)}" x="${(cx + 2).toFixed(1)}" y="${(padT + plotH - h2).toFixed(1)}" width="${bw.toFixed(1)}" height="${h2.toFixed(1)}" rx="5" fill="#f59e0b"/>` : ""}
          <text x="${cx.toFixed(1)}" y="${H - 8}" text-anchor="middle" font-size="10.5" fill="#64748b">${esc(m.ym)}</text>`;
      }).join("");

      return `<div class="ov-svg-wrap"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Monthly sales chart">${gridLines}${bars}</svg></div>`;
    };

    const denom = Math.max(1, totalSales);
    const collectedPct = totalSales > 0 ? Math.round((paidAmt / totalSales) * 100) : 0;
    const R = 52, C = 2 * Math.PI * R;
    const segPaid = (paidAmt / denom) * C;
    const segOpen = (awaitAmt / denom) * C;
    const segDraft = (draftAmt / denom) * C;
    const barRow = (lbl, amt, color) => {
      const pct = totalSales > 0 ? Math.min(100, Math.round((amt / totalSales) * 100)) : 0;
      return `<div class="ov-bk-row"><div class="ov-bk-top"><span>${esc(lbl)}</span><strong>${esc(fmtFull(currency, amt))}</strong></div><div class="ov-bk-track"><div class="ov-bk-fill" style="width:${pct}%;background:${color}"></div></div></div>`;
    };

    const arBuckets = ar?.buckets || ar?.totals || null;
    const arTotal = Number(ar?.total || awaitAmt || 0);
    const arLines = [
      { lbl: L("未逾期", "Current"), val: Number(arBuckets?.current || 0), color: "#2563eb" },
      { lbl: L("逾期 1–30 天", "1–30 days"), val: Number(arBuckets?.["1_30"] || arBuckets?.d1_30 || 0), color: "#f59e0b" },
      { lbl: L("逾期 31–60 天", "31–60 days"), val: Number(arBuckets?.["31_60"] || arBuckets?.d31_60 || 0), color: "#f97316" },
      { lbl: L("逾期 61–90 天", "61–90 days"), val: Number(arBuckets?.["61_90"] || arBuckets?.d61_90 || 0), color: "#ef4444" },
      { lbl: L("逾期 90+ 天", "90+ days"), val: Number(arBuckets?.["90_plus"] || arBuckets?.over_90 || 0), color: "#b91c1c" },
    ];
    const hasArAgeing = arLines.some((x) => x.val > 0);
    const arMax = Math.max(1, ...arLines.map((x) => x.val));

    const custMap = new Map();
    for (const inv of active) {
      const name = String(inv.contact_name || inv.contact || L("未命名客戶", "Unnamed Customer")).trim();
      custMap.set(name, (custMap.get(name) || 0) + Number(inv.total || 0));
    }
    const topCusts = [...custMap.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
    const topCustMax = Math.max(1, ...(topCusts.map((x) => x[1])));

    main.innerHTML = `
      <div class="ios-sales ios-accounting">
        <div class="ios-title-row">
          <div><h1>${esc(L("銷售概覽", "Sales Overview"))}</h1></div>
        </div>

        <div class="ios-tiles">
          <div class="ios-tile ok" data-jump="invoices"><div class="lbl">${esc(L("總銷售額", "Total Sales"))}</div><strong>${esc(fmtFull(currency, totalSales))}</strong></div>
          <div class="ios-tile ok" data-jump="invoices"><div class="lbl">${esc(L("已收款", "Paid"))}</div><strong>${esc(fmtFull(currency, paidAmt))}</strong></div>
          <div class="ios-tile" data-jump="invoices"><div class="lbl">${esc(L("待收款", "Awaiting Payment"))}</div><strong>${esc(fmtFull(currency, awaitAmt))}</strong></div>
          <div class="ios-tile ${overdueAmt > 0 ? "overdue" : ""}" data-jump="invoices"><div class="lbl">${esc(L("逾期未收", "Overdue"))}</div><strong>${esc(fmtFull(currency, overdueAmt))}</strong></div>
        </div>

        <div class="ov-grid-2">
          <section class="ov-chart-card">
            <div class="ov-chart-head">
              <div>
                <h3>${esc(L("月度銷售趨勢", "Monthly Sales Trend"))}</h3>
                <p class="ov-chart-sub">${esc(L(`共 ${active.length} 份發票 · 草稿 ${draft.length} 份`, `${active.length} invoice(s) · ${draft.length} draft(s)`))}</p>
              </div>
              <div class="ov-legend">
                <span class="ov-legend-item"><i class="ov-dot" style="background:#10b981"></i>${esc(L("已確認", "Confirmed"))}</span>
                <span class="ov-legend-item"><i class="ov-dot" style="background:#f59e0b"></i>${esc(L("草稿", "Draft"))}</span>
              </div>
            </div>
            ${buildSalesBarChart()}
          </section>

          <section class="ov-chart-card">
            <div class="ov-chart-head">
              <div>
                <h3>${esc(L("發票狀態分佈", "Invoice Status Breakdown"))}</h3>
                <p class="ov-chart-sub">${esc(L(`報價單：${quotes.length} 份`, `Quotes: ${quotes.length}`))}</p>
              </div>
              <button type="button" class="btn small" data-jump="invoices">${esc(L("查看全部發票", "All Invoices"))}</button>
            </div>
            <div class="ov-donut-wrap">
              <svg viewBox="0 0 140 140" width="140" height="140" role="img" aria-label="Invoice status donut">
                <circle cx="70" cy="70" r="${R}" fill="none" stroke="#e2e8f0" stroke-width="14"/>
                ${segPaid > 0 ? `<circle cx="70" cy="70" r="${R}" fill="none" stroke="#10b981" stroke-width="14" stroke-dasharray="${segPaid.toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 70 70)"/>` : ""}
                ${segOpen > 0 ? `<circle cx="70" cy="70" r="${R}" fill="none" stroke="#2563eb" stroke-width="14" stroke-dasharray="${segOpen.toFixed(1)} ${C.toFixed(1)}" stroke-dashoffset="${(-segPaid).toFixed(1)}" transform="rotate(-90 70 70)"/>` : ""}
                ${segDraft > 0 ? `<circle cx="70" cy="70" r="${R}" fill="none" stroke="#f59e0b" stroke-width="14" stroke-dasharray="${segDraft.toFixed(1)} ${C.toFixed(1)}" stroke-dashoffset="${(-(segPaid + segOpen)).toFixed(1)}" transform="rotate(-90 70 70)"/>` : ""}
                <text x="70" y="65" text-anchor="middle" font-size="11" fill="#64748b">${esc(L("收款率", "Collected"))}</text>
                <text x="70" y="84" text-anchor="middle" font-size="18" font-weight="700" fill="var(--ink,#0f172a)">${collectedPct}%</text>
              </svg>
              <div class="ov-breakdown">
                ${barRow(L(`已收款 (${paid.length})`, `Paid (${paid.length})`), paidAmt, "#10b981")}
                ${barRow(L(`待收款 (${open.length})`, `Awaiting Payment (${open.length})`), awaitAmt, "#2563eb")}
                ${barRow(L(`草稿發票 (${draft.length})`, `Draft (${draft.length})`), draftAmt, "#f59e0b")}
              </div>
            </div>
          </section>
        </div>

        <div class="ov-grid-2">
          <section class="ov-chart-card">
            <div class="ov-chart-head">
              <div>
                <h3>${esc(L("應收賬款賬齡", "Receivables Ageing"))}</h3>
                <p class="ov-chart-sub">${esc(L(`未收總額 ${fmtFull(currency, arTotal)}`, `Total outstanding ${fmtFull(currency, arTotal)}`))}</p>
              </div>
              <button type="button" class="btn small" data-jump="ar">${esc(L("賬齡報表", "AR Report"))}</button>
            </div>
            ${hasArAgeing
              ? `<div class="ov-breakdown">${arLines.map((l) => `<div class="ov-bk-row"><div class="ov-bk-top"><span>${esc(l.lbl)}</span><strong>${esc(fmtFull(currency, l.val))}</strong></div><div class="ov-bk-track"><div class="ov-bk-fill" style="width:${Math.round((l.val / arMax) * 100)}%;background:${l.color}"></div></div></div>`).join("")}</div>`
              : `<div class="ov-empty-chart"><strong>${esc(L("目前沒有未收應收賬款", "No open receivables"))}</strong><span>${esc(L("當您發出正式發票後，此處會自動顯示各賬齡分佈。", "Issue invoices to track receivables ageing buckets here."))}</span></div>`}
          </section>

          <section class="ov-chart-card">
            <div class="ov-chart-head">
              <div>
                <h3>${esc(L("主要客戶排行", "Top Customers"))}</h3>
                <p class="ov-chart-sub">${esc(L("按發票總額排序（前 5 名）", "Top 5 by invoiced amount"))}</p>
              </div>
              <button type="button" class="btn small" data-jump="customers">${esc(L("客戶名單", "Customers"))}</button>
            </div>
            ${topCusts.length
              ? `<div class="ov-breakdown">${topCusts.map(([name, amt]) => `<div class="ov-bk-row"><div class="ov-bk-top"><span>${esc(name)}</span><strong>${esc(fmtFull(currency, amt))}</strong></div><div class="ov-bk-track"><div class="ov-bk-fill" style="width:${Math.round((amt / topCustMax) * 100)}%;background:#0ea5e9"></div></div></div>`).join("")}</div>`
              : `<div class="ov-empty-chart"><strong>${esc(L("尚無客戶銷售記錄", "No customer sales yet"))}</strong><span>${esc(L("上載收入單據或建立發票後將自動統計主要客戶。", "Upload revenue docs or create invoices to see top customers."))}</span></div>`}
          </section>
        </div>
      </div>`;

    wireTooltips(main);
  }

  window.jbRenderEmptyChatHome = renderEmptyChatHome;
  window.jbRenderRichOverview = renderRichOverview;
  window.jbRenderSalesOverview = renderSalesOverviewDashboard;
})();
