// Standalone responsive HTML renderer for public CRM Web Lead Capture Forms (/crm-form/:slug)
function esc(v) {
  return String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

export function renderPublicLeadFormHtml(form) {
  const fields = (form.fields || []).filter((f) => f && f.enabled !== false);
  const customFields = form.custom_fields || [];

  const stdInputs = fields.map((f) => {
    const req = f.required ? "required" : "";
    const star = f.required ? '<span class="req">*</span>' : "";
    if (f.type === "textarea") {
      return `<div class="field"><label for="f_${esc(f.key)}">${esc(f.label)}${star}</label><textarea id="f_${esc(f.key)}" name="${esc(f.key)}" rows="4" ${req} placeholder="${esc(f.label)}"></textarea></div>`;
    }
    return `<div class="field"><label for="f_${esc(f.key)}">${esc(f.label)}${star}</label><input id="f_${esc(f.key)}" name="${esc(f.key)}" type="${esc(f.type || "text")}" ${req} placeholder="${esc(f.label)}"></div>`;
  }).join("\n");

  const cfInputs = customFields.map((cf) => {
    const req = cf.required ? "required" : "";
    const star = cf.required ? '<span class="req">*</span>' : "";
    const id = `cf_${esc(cf.field_key)}`;
    if (cf.field_type === "select") {
      const opts = (cf.options || []).map((o) => `<option value="${esc(o)}">${esc(o)}</option>`).join("");
      return `<div class="field"><label for="${id}">${esc(cf.label)}${star}</label><select id="${id}" data-cf="${esc(cf.field_key)}" ${req}><option value="">-- Select --</option>${opts}</select></div>`;
    }
    if (cf.field_type === "checkbox") {
      return `<div class="field field-check"><label><input id="${id}" data-cf="${esc(cf.field_key)}" type="checkbox"> <span>${esc(cf.label)}${star}</span></label></div>`;
    }
    const t = cf.field_type === "number" ? "number" : cf.field_type === "date" ? "date" : "text";
    return `<div class="field"><label for="${id}">${esc(cf.label)}${star}</label><input id="${id}" data-cf="${esc(cf.field_key)}" type="${t}" ${req}></div>`;
  }).join("\n");

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(form.title || form.name)} — ${esc(form.org_name || "JournalBot")}</title>
<style>
  :root { --bg:#f4f7fb; --card:#ffffff; --ink:#1f2937; --muted:#64748b; --line:#e2e8f0; --accent:#0091ae; --accent-hover:#007a94; --ok:#15803d; --bad:#dc2626; }
  * { box-sizing:border-box; }
  body { margin:0; font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"PingFang HK","Noto Sans TC",sans-serif; background:var(--bg); color:var(--ink); min-height:100vh; display:flex; align-items:center; justify-content:center; padding:28px 16px; }
  .card { width:100%; max-width:540px; background:var(--card); border:1px solid var(--line); border-radius:16px; box-shadow:0 12px 32px rgba(15,23,42,.07); padding:32px 28px; }
  .head { display:flex; justify-content:space-between; align-items:flex-start; gap:12px; margin-bottom:20px; }
  .org { font-size:12px; font-weight:700; text-transform:uppercase; letter-spacing:.06em; color:var(--accent); margin-bottom:4px; }
  h1 { margin:0 0 6px; font-size:24px; line-height:1.25; }
  .sub { margin:0; font-size:14px; color:var(--muted); line-height:1.5; }
  .lang-btn { border:1px solid var(--line); background:#fff; color:var(--muted); border-radius:8px; padding:5px 10px; font-size:12px; cursor:pointer; white-space:nowrap; }
  .lang-btn:hover { border-color:var(--accent); color:var(--accent); }
  .field { margin-bottom:14px; }
  label { display:block; font-size:13px; font-weight:600; margin-bottom:5px; color:#334155; }
  .req { color:var(--bad); margin-left:3px; }
  input[type=text],input[type=email],input[type=tel],input[type=number],input[type=date],select,textarea {
    width:100%; padding:10px 12px; border:1px solid #cbd5e1; border-radius:10px; font:inherit; font-size:14px; background:#fff; color:var(--ink); transition:border-color .15s, box-shadow .15s;
  }
  input:focus,select:focus,textarea:focus { outline:none; border-color:var(--accent); box-shadow:0 0 0 3px rgba(0,145,174,.14); }
  .field-check label { display:flex; align-items:center; gap:8px; font-weight:500; cursor:pointer; }
  .hp { position:absolute; left:-9999px; opacity:0; pointer-events:none; height:0; width:0; }
  .submit-btn { width:100%; margin-top:8px; padding:12px 16px; border:none; border-radius:10px; background:var(--accent); color:#fff; font:inherit; font-size:15px; font-weight:600; cursor:pointer; transition:background .15s; }
  .submit-btn:hover { background:var(--accent-hover); }
  .submit-btn:disabled { opacity:.6; cursor:not-allowed; }
  .msg { margin-top:14px; padding:12px 14px; border-radius:10px; font-size:14px; display:none; }
  .msg.ok { display:block; background:#f0fdf4; border:1px solid #bbf7d0; color:var(--ok); }
  .msg.bad { display:block; background:#fef2f2; border:1px solid #fecaca; color:var(--bad); }
  .foot { margin-top:20px; text-align:center; font-size:12px; color:#94a3b8; }
</style>
</head>
<body>
  <main class="card">
    <div class="head">
      <div>
        <div class="org">${esc(form.org_name || "JournalBot CRM")}</div>
        <h1 id="formTitle">${esc(form.title || form.name)}</h1>
        ${form.subtitle ? `<p class="sub" id="formSub">${esc(form.subtitle)}</p>` : ""}
      </div>
      <button type="button" class="lang-btn" id="langToggle">繁體中文</button>
    </div>
    <form id="leadForm" novalidate>
      ${stdInputs}
      ${cfInputs}
      <div class="hp" aria-hidden="true">
        <label for="_hp_website">Website</label>
        <input id="_hp_website" name="_hp_website" type="text" tabindex="-1" autocomplete="off">
      </div>
      <button type="submit" class="submit-btn" id="submitBtn">Submit Inquiry</button>
      <div class="msg" id="formMsg"></div>
    </form>
    <div class="foot">Powered by JournalBot CRM</div>
  </main>
<script>
(function() {
  const slug = ${JSON.stringify(form.slug)};
  const form = document.getElementById("leadForm");
  const btn = document.getElementById("submitBtn");
  const msg = document.getElementById("formMsg");
  const langBtn = document.getElementById("langToggle");
  let zh = false;
  const zhLabels = {
    name: "姓名", email: "電郵地址", phone: "電話 / WhatsApp", company_name: "公司名稱", notes: "查詢內容"
  };
  const enLabels = {};
  document.querySelectorAll("label[for^='f_']").forEach(el => {
    const k = el.getAttribute("for").slice(2);
    enLabels[k] = el.textContent.replace(/\*$/, "").trim();
  });
  langBtn.onclick = () => {
    zh = !zh;
    langBtn.textContent = zh ? "English" : "繁體中文";
    btn.textContent = zh ? "提交查詢" : "Submit Inquiry";
    document.querySelectorAll("label[for^='f_']").forEach(el => {
      const k = el.getAttribute("for").slice(2);
      const star = el.querySelector(".req") ? '<span class="req">*</span>' : "";
      const txt = zh ? (zhLabels[k] || enLabels[k]) : enLabels[k];
      el.innerHTML = txt + star;
    });
  };
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    msg.className = "msg";
    msg.textContent = "";
    const fd = new FormData(form);
    const payload = { custom_fields: {} };
    for (const [k, v] of fd.entries()) payload[k] = String(v);
    form.querySelectorAll("[data-cf]").forEach(el => {
      const key = el.getAttribute("data-cf");
      payload.custom_fields[key] = el.type === "checkbox" ? el.checked : el.value;
    });
    if (!String(payload.name || "").trim()) {
      msg.className = "msg bad";
      msg.textContent = zh ? "請填寫姓名。" : "Please enter your name.";
      return;
    }
    btn.disabled = true;
    try {
      const r = await fetch("/api/public/crm-form/" + encodeURIComponent(slug), {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || "Submission failed");
      form.reset();
      msg.className = "msg ok";
      msg.textContent = d.thank_you_message || (zh ? "感謝您的查詢！我們會盡快與您聯絡。" : "Thank you! We have received your inquiry.");
    } catch (err) {
      msg.className = "msg bad";
      msg.textContent = err.message || "Unable to submit right now.";
    } finally {
      btn.disabled = false;
    }
  });
})();
</script>
</body>
</html>`;
}
