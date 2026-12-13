// Client-ready A4 PDF generator for Invoices, Customer Statements, and Financial Reports (P&L / Balance Sheet).
import PDFDocument from "pdfkit";

const fmtNum = (n) =>
  Number(n || 0).toLocaleString("en-HK", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function collectPdfBuffer(drawFn) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 48, bufferPages: true });
    const chunks = [];
    doc.on("data", (c) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
    try {
      drawFn(doc);
      // Add subtle page numbers in footer
      const range = doc.bufferedPageRange();
      for (let i = range.start; i < range.start + range.count; i++) {
        doc.switchToPage(i);
        doc.fontSize(8).fillColor("#6b7280").text(
          `Page ${i + 1} of ${range.count} · Generated ${new Date().toISOString().slice(0, 10)}`,
          48,
          doc.page.height - 34,
          { align: "center", width: doc.page.width - 96 }
        );
      }
      doc.end();
    } catch (e) {
      reject(e);
    }
  });
}

function drawHeader(doc, { org, client, title, subtitle }) {
  const companyName = org?.legal_name || org?.trading_name || client?.name || "JournalBot";
  doc.fontSize(18).fillColor("#111827").font("Helvetica-Bold").text(companyName, 48, 48);
  const details = [org?.address, org?.phone, org?.email].filter(Boolean).join(" · ");
  if (details) {
    doc.fontSize(9).fillColor("#4b5563").font("Helvetica").text(details, 48, 70, { width: 320 });
  }
  doc.fontSize(18).fillColor("#111827").font("Helvetica-Bold").text(title, 360, 48, { align: "right", width: 187 });
  if (subtitle) {
    doc.fontSize(10).fillColor("#4b5563").font("Helvetica").text(subtitle, 360, 70, { align: "right", width: 187 });
  }
  doc.moveTo(48, 96).lineTo(547, 96).strokeColor("#e5e7eb").lineWidth(1).stroke();
  doc.y = 110;
}

export async function buildInvoicePdf({ org, client, invoice }) {
  const cur = invoice.currency || client?.currency || "HKD";
  const isCredit = invoice.kind === "credit_note";
  return collectPdfBuffer((doc) => {
    drawHeader(doc, {
      org,
      client,
      title: isCredit ? "CREDIT NOTE" : "INVOICE",
      subtitle: `${invoice.number} · ${String(invoice.status || "").toUpperCase()}`,
    });

    // Bill To & Metadata
    const topY = doc.y;
    doc.fontSize(9).fillColor("#6b7280").font("Helvetica-Bold").text("BILL TO", 48, topY);
    doc.fontSize(11).fillColor("#111827").font("Helvetica-Bold").text(invoice.contact || invoice.customer || "Customer", 48, topY + 14);
    if (invoice.memo) {
      doc.fontSize(9).fillColor("#4b5563").font("Helvetica").text(invoice.memo, 48, topY + 30, { width: 260 });
    }

    const metaRows = [
      ["Invoice Number:", invoice.number],
      ["Issue Date:", invoice.date || "—"],
      ["Due Date:", invoice.due_date || "—"],
      ["Currency:", cur + (invoice.fx_rate && Number(invoice.fx_rate) !== 1 ? ` (FX ${Number(invoice.fx_rate).toFixed(4)})` : "")],
    ];
    let my = topY;
    for (const [k, v] of metaRows) {
      doc.fontSize(9).fillColor("#6b7280").font("Helvetica").text(k, 350, my, { width: 95 });
      doc.fontSize(9).fillColor("#111827").font("Helvetica-Bold").text(String(v), 445, my, { width: 102, align: "right" });
      my += 14;
    }

    // Line items table
    let y = Math.max(doc.y, my) + 22;
    doc.rect(48, y, 499, 22).fill("#f3f4f6");
    doc.fillColor("#374151").fontSize(9).font("Helvetica-Bold");
    doc.text("Description", 56, y + 6, { width: 250 });
    doc.text("Account", 310, y + 6, { width: 65 });
    doc.text("Tax", 380, y + 6, { width: 70, align: "right" });
    doc.text(`Amount (${cur})`, 455, y + 6, { width: 84, align: "right" });
    y += 28;

    let subtotal = 0;
    let totalTax = 0;
    doc.font("Helvetica").fontSize(9).fillColor("#111827");
    for (const line of invoice.lines || []) {
      if (y > 720) { doc.addPage(); y = 56; }
      const amt = Number(line.amount || 0);
      const tax = Number(line.tax_amount || 0);
      subtotal += amt;
      totalTax += tax;
      const descH = doc.heightOfString(String(line.description || ""), { width: 250 });
      doc.text(String(line.description || ""), 56, y, { width: 250 });
      doc.text(String(line.account || ""), 310, y, { width: 65 });
      doc.text(tax ? fmtNum(tax) : "—", 380, y, { width: 70, align: "right" });
      doc.text(fmtNum(amt), 455, y, { width: 84, align: "right" });
      y += Math.max(18, descH + 6);
      doc.moveTo(48, y - 2).lineTo(547, y - 2).strokeColor("#f3f4f6").lineWidth(0.5).stroke();
    }

    // Totals block
    y += 12;
    if (y > 700) { doc.addPage(); y = 56; }
    const total = Number(invoice.total ?? (subtotal + totalTax));
    const paid = Number(invoice.paid ?? 0);
    const credited = Number(invoice.credited ?? 0);
    const outstanding = Number(invoice.outstanding ?? Math.max(0, total - paid));

    const drawTotalRow = (label, value, bold = false) => {
      doc.font(bold ? "Helvetica-Bold" : "Helvetica").fontSize(bold ? 11 : 9).fillColor("#111827");
      doc.text(label, 350, y, { width: 100, align: "right" });
      doc.text(`${cur} ${fmtNum(value)}`, 455, y, { width: 84, align: "right" });
      y += bold ? 18 : 15;
    };
    drawTotalRow("Subtotal", subtotal);
    if (totalTax > 0) drawTotalRow("Tax", totalTax);
    doc.moveTo(350, y - 2).lineTo(547, y - 2).strokeColor("#d1d5db").lineWidth(1).stroke();
    y += 4;
    drawTotalRow("Total", total, true);
    if (paid > 0) drawTotalRow("Less Paid", paid);
    if (credited > 0) drawTotalRow("Less Credits", credited);
    if (paid > 0 || credited > 0) drawTotalRow("Balance Due", outstanding, true);
  });
}

export async function buildStatementPdf({ org, client, customer, asOf, items, totalOutstanding }) {
  const cur = client?.currency || "HKD";
  return collectPdfBuffer((doc) => {
    drawHeader(doc, {
      org,
      client,
      title: "STATEMENT",
      subtitle: `As of ${asOf}`,
    });

    doc.fontSize(9).fillColor("#6b7280").font("Helvetica-Bold").text("STATEMENT FOR", 48, doc.y);
    doc.fontSize(12).fillColor("#111827").font("Helvetica-Bold").text(customer, 48, doc.y + 4);
    doc.moveDown(1.2);

    let y = doc.y;
    doc.rect(48, y, 499, 22).fill("#f3f4f6");
    doc.fillColor("#374151").fontSize(9).font("Helvetica-Bold");
    doc.text("Document", 56, y + 6, { width: 110 });
    doc.text("Date", 170, y + 6, { width: 75 });
    doc.text("Due Date", 250, y + 6, { width: 75 });
    doc.text("Total", 330, y + 6, { width: 70, align: "right" });
    doc.text("Applied", 405, y + 6, { width: 65, align: "right" });
    doc.text("Balance", 475, y + 6, { width: 66, align: "right" });
    y += 28;

    doc.font("Helvetica").fontSize(9).fillColor("#111827");
    for (const it of items || []) {
      if (y > 720) { doc.addPage(); y = 56; }
      doc.text(String(it.number || ""), 56, y, { width: 110 });
      doc.text(String(it.date || ""), 170, y, { width: 75 });
      doc.text(String(it.due_date || "—"), 250, y, { width: 75 });
      doc.text(fmtNum(it.total), 330, y, { width: 70, align: "right" });
      doc.text(fmtNum(it.paid || 0), 405, y, { width: 65, align: "right" });
      doc.text(fmtNum(it.outstanding), 475, y, { width: 66, align: "right" });
      y += 18;
      doc.moveTo(48, y - 3).lineTo(547, y - 3).strokeColor("#f3f4f6").lineWidth(0.5).stroke();
    }

    y += 10;
    doc.moveTo(350, y).lineTo(547, y).strokeColor("#111827").lineWidth(1).stroke();
    y += 8;
    doc.font("Helvetica-Bold").fontSize(11).fillColor("#111827");
    doc.text("Total Balance Due", 330, y, { width: 135, align: "right" });
    doc.text(`${cur} ${fmtNum(totalOutstanding)}`, 470, y, { width: 71, align: "right" });
  });
}

export async function buildFinancialReportPdf({ org, client, title, subtitle, sections, summaryRows }) {
  const cur = client?.currency || "HKD";
  return collectPdfBuffer((doc) => {
    drawHeader(doc, { org, client, title, subtitle });
    let y = doc.y;

    for (const sec of sections || []) {
      if (y > 710) { doc.addPage(); y = 56; }
      doc.rect(48, y, 499, 20).fill("#f3f4f6");
      doc.font("Helvetica-Bold").fontSize(10).fillColor("#111827").text(sec.title, 56, y + 5);
      doc.text(cur, 455, y + 5, { width: 84, align: "right" });
      y += 26;

      doc.font("Helvetica").fontSize(9).fillColor("#111827");
      for (const row of sec.rows || []) {
        if (y > 730) { doc.addPage(); y = 56; }
        doc.text(String(row.code || ""), 56, y, { width: 65 });
        doc.text(String(row.account || row.name || ""), 125, y, { width: 320 });
        doc.text(fmtNum(row.amount), 455, y, { width: 84, align: "right" });
        y += 16;
      }

      if (sec.totalLabel != null) {
        doc.moveTo(56, y).lineTo(547, y).strokeColor("#d1d5db").lineWidth(0.75).stroke();
        y += 5;
        doc.font("Helvetica-Bold").fontSize(9.5).fillColor("#111827");
        doc.text(sec.totalLabel, 125, y, { width: 320 });
        doc.text(fmtNum(sec.totalValue), 455, y, { width: 84, align: "right" });
        y += 22;
      } else {
        y += 10;
      }
    }

    if (summaryRows && summaryRows.length) {
      if (y > 700) { doc.addPage(); y = 56; }
      doc.moveTo(48, y).lineTo(547, y).strokeColor("#111827").lineWidth(1.2).stroke();
      y += 8;
      for (const s of summaryRows) {
        doc.font("Helvetica-Bold").fontSize(11).fillColor("#111827");
        doc.text(s.label, 125, y, { width: 320 });
        doc.text(`${cur} ${fmtNum(s.value)}`, 445, y, { width: 94, align: "right" });
        y += 18;
      }
    }
  });
}
