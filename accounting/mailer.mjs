// SMTP Email Delivery for Invoices, Statements, and Test Emails (uses encrypted smtp_config in ops_settings).
import nodemailer from "nodemailer";
import { DEFAULT_SMTP_CONFIG, decryptSecret, getOpsSetting } from "./ops-scheduler.mjs";

export async function getActiveSmtpTransport(db) {
  const cfg = await getOpsSetting(db, "smtp_config", DEFAULT_SMTP_CONFIG);
  if (!cfg.enabled) throw new Error("Email (SMTP) is disabled. Enable and configure it in Admin → Automation → Email (SMTP).");
  if (!cfg.host || !cfg.from_email) throw new Error("SMTP host and From email are required.");
  const pass = cfg.pass_enc ? decryptSecret(cfg.pass_enc) : "";
  const transport = nodemailer.createTransport({
    host: cfg.host,
    port: Number(cfg.port || 587),
    secure: Boolean(cfg.secure),
    ...(cfg.user ? { auth: { user: cfg.user, pass } } : {}),
  });
  return { transport, cfg };
}

export async function sendEmail(db, { to, subject, text, html, attachments = [] }) {
  const recipient = String(to || "").trim();
  if (!recipient || !recipient.includes("@")) throw new Error("A valid recipient email address is required.");
  const { transport, cfg } = await getActiveSmtpTransport(db);
  const from = cfg.from_name ? `"${cfg.from_name.replace(/"/g, "")}" <${cfg.from_email}>` : cfg.from_email;
  const info = await transport.sendMail({
    from,
    ...(cfg.reply_to ? { replyTo: cfg.reply_to } : {}),
    to: recipient,
    subject: String(subject || "JournalBot Notification"),
    text: text || "",
    ...(html ? { html } : {}),
    attachments,
  });
  return { ok: true, messageId: info.messageId, accepted: info.accepted };
}

export async function sendTestEmail(db, to) {
  return sendEmail(db, {
    to,
    subject: "JournalBot SMTP Test Email",
    text: `This is a test email from JournalBot sent at ${new Date().toISOString()}.\nYour SMTP settings are working properly.`,
  });
}
