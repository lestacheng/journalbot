// Shared JournalBot Books UI utilities (canonical HTML escaping & safe CSV export).
(function () {
  function jbEsc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    }[c]));
  }
  function jbCsvEscape(value) {
    let s = String(value == null ? "" : value);
    if (/^[=+@\t\r]|^-(?!\d+(\.\d+)?$)/.test(s)) s = "'" + s;
    return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  function jbDownloadCsv(filename, headers, rows) {
    const lines = [headers.map(jbCsvEscape).join(",")]
      .concat((rows || []).map((r) => r.map(jbCsvEscape).join(",")));
    const blob = new Blob(["\ufeff" + lines.join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename || "export.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }
  /** Safe Markdown-to-HTML renderer for AI analysis output (HTML-escaped first). */
  function jbRenderMarkdown(raw, { stripJson = true } = {}) {
    let src = String(raw || "");
    if (stripJson) src = src.replace(/```(?:json)?[\s\S]*?```/gi, "");
    src = src.replace(/\r\n/g, "\n").trim();
    if (!src) return '<p class="hint">No analysis text yet.</p>';

    const inline = (s) => jbEsc(s)
      .replace(/`([^`]+)`/g, "<code>$1</code>")
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
      .replace(/\*([^*\n]+)\*/g, "<em>$1</em>");

    const lines = src.split("\n");
    const out = [];
    let i = 0;
    const isTableSep = (l) => /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)+\|?\s*$/.test(l);
    const splitRow = (l) => l.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());

    while (i < lines.length) {
      const line = lines[i];
      if (!line.trim()) { i++; continue; }
      // Horizontal rule
      if (/^\s*([-*_])\1{2,}\s*$/.test(line)) { out.push("<hr>"); i++; continue; }
      // Headings
      const hm = line.match(/^\s*(#{1,4})\s+(.*)$/);
      if (hm) {
        const lvl = Math.min(4, hm[1].length + 1);
        out.push(`<h${lvl}>${inline(hm[2])}</h${lvl}>`);
        i++; continue;
      }
      // Markdown pipe table
      if (line.includes("|") && i + 1 < lines.length && isTableSep(lines[i + 1])) {
        const head = splitRow(line);
        i += 2;
        const bodyRows = [];
        while (i < lines.length && lines[i].includes("|") && lines[i].trim()) {
          bodyRows.push(splitRow(lines[i]));
          i++;
        }
        out.push(
          '<div class="jb-md-table-wrap"><table><thead><tr>' +
          head.map((c) => `<th>${inline(c)}</th>`).join("") +
          "</tr></thead><tbody>" +
          bodyRows.map((r) => "<tr>" + head.map((_, k) => `<td>${inline(r[k] || "")}</td>`).join("") + "</tr>").join("") +
          "</tbody></table></div>"
        );
        continue;
      }
      // Bullet list
      if (/^\s*[-*•]\s+/.test(line)) {
        const items = [];
        while (i < lines.length && /^\s*[-*•]\s+/.test(lines[i])) {
          items.push(lines[i].replace(/^\s*[-*•]\s+/, ""));
          i++;
        }
        out.push("<ul>" + items.map((it) => `<li>${inline(it)}</li>`).join("") + "</ul>");
        continue;
      }
      // Numbered list
      if (/^\s*\d+\.\s+/.test(line)) {
        const items = [];
        while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
          items.push(lines[i].replace(/^\s*\d+\.\s+/, ""));
          i++;
        }
        out.push("<ol>" + items.map((it) => `<li>${inline(it)}</li>`).join("") + "</ol>");
        continue;
      }
      // Blockquote
      if (/^\s*>\s?/.test(line)) {
        const q = [];
        while (i < lines.length && /^\s*>\s?/.test(lines[i])) {
          q.push(lines[i].replace(/^\s*>\s?/, ""));
          i++;
        }
        out.push("<blockquote>" + q.map(inline).join("<br>") + "</blockquote>");
        continue;
      }
      // Paragraph
      const para = [];
      while (i < lines.length && lines[i].trim() && !/^\s*(#{1,4}\s+|[-*•]\s+|\d+\.\s+|>\s?|([-*_])\2{2,}\s*$)/.test(lines[i]) && !(lines[i].includes("|") && i + 1 < lines.length && isTableSep(lines[i + 1]))) {
        para.push(lines[i].trim());
        i++;
      }
      out.push("<p>" + para.map(inline).join("<br>") + "</p>");
    }
    return '<div class="jb-md">' + out.join("") + "</div>";
  }

  window.jbEsc = jbEsc;
  window.jbCsvEscape = jbCsvEscape;
  window.jbDownloadCsv = jbDownloadCsv;
  window.jbRenderMarkdown = jbRenderMarkdown;
})();
