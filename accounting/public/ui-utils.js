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
  window.jbEsc = jbEsc;
  window.jbCsvEscape = jbCsvEscape;
  window.jbDownloadCsv = jbDownloadCsv;
})();
