import "server-only";
import nodemailer from "nodemailer";
import MailComposer from "nodemailer/lib/mail-composer";

/**
 * Email sender. SMTP is used as soon as SMTP_HOST, SMTP_USER and SMTP_PASS are set; otherwise the Gmail API.
 *
 * SMTP env: SMTP_HOST, SMTP_PORT (587 default, or 465), SMTP_USER, SMTP_PASS, EMAIL_FROM_ADDRESS (defaults to SMTP_USER).
 * Check the settings with `npm run notify:test -- you@example.com`.
 *
 * Gmail API (OAuth 2.0, refresh-token based) env: GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GMAIL_REFRESH_TOKEN or GOOGLE_REFRESH_TOKEN (scope gmail.send), GMAIL_SENDER or EMAIL_FROM_ADDRESS (the authorised mailbox).
 * Optional: EMAIL_FROM_NAME, EMAIL_REPLY_TO. Get the refresh token once with `npm run gmail:auth`.
 */
// Also accepts the names already used in .env (GOOGLE_REFRESH_TOKEN, EMAIL_FROM_ADDRESS).
const refreshToken = () => (process.env.GMAIL_REFRESH_TOKEN || process.env.GOOGLE_REFRESH_TOKEN)?.trim();
const senderAddress = () => (process.env.GMAIL_SENDER || process.env.EMAIL_FROM_ADDRESS)?.trim();
const smtp = () => {
  const host = process.env.SMTP_HOST?.trim(), user = process.env.SMTP_USER?.trim(), pass = process.env.SMTP_PASS?.trim();
  if (!host || !user || !pass) return null;
  const port = Number(process.env.SMTP_PORT) || 587;
  return { host, port, user, pass, from: process.env.EMAIL_FROM_ADDRESS?.trim() || user };
};
const gmailReady = () => !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && refreshToken() && senderAddress());
export const emailConfigured = () => process.env.EMAIL_ENABLED?.trim().toLowerCase() !== "false" && !!(smtp() || gmailReady());
export const EMAIL_NOT_CONFIGURED = "Email is not set up (SMTP_HOST, SMTP_USER, SMTP_PASS)";

export class EmailError extends Error { constructor(message: string, readonly temporary: boolean) { super(message); } }

/** One address, no control characters, no header-injection tricks, sane length. */
export const validEmail = (s: unknown): s is string => typeof s === "string" && s.length <= 254 && /^[^\s@<>(),;:"\\]+@[^\s@<>(),;:"\\]+\.[A-Za-z]{2,}$/.test(s);

let cached: { token: string; exp: number } | null = null;
async function accessToken(): Promise<string> {
  if (cached && cached.exp > Date.now() + 60_000) return cached.token;
  let res: Response;
  try {
    res = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, cache: "no-store", signal: AbortSignal.timeout(10_000),
      body: new URLSearchParams({ client_id: process.env.GOOGLE_CLIENT_ID!, client_secret: process.env.GOOGLE_CLIENT_SECRET!, refresh_token: refreshToken()!, grant_type: "refresh_token" }),
    });
  } catch { throw new EmailError("Could not reach Google to renew the access token", true); }
  const j = (await res.json().catch(() => ({}))) as { access_token?: string; expires_in?: number; error?: string };
  if (!res.ok || !j.access_token) throw new EmailError(`Google rejected the token refresh (${j.error ?? res.status}). Re-run npm run gmail:auth if the refresh token was revoked.`, res.status >= 500 || res.status === 429);
  cached = { token: j.access_token, exp: Date.now() + (j.expires_in ?? 3000) * 1000 };
  return cached.token;
}

const raw = (m: ConstructorParameters<typeof MailComposer>[0]) => new Promise<Buffer>((resolve, reject) => new MailComposer(m).compile().build((e, b) => (e ? reject(e) : resolve(b))));

export type MailInput = { to: string; replyTo?: string; subject: string; html: string; text: string; attachments?: { filename: string; content: Uint8Array; contentType: string }[] };

const compose = (m: MailInput, sender: string) => ({
    from: process.env.EMAIL_FROM_NAME ? { name: process.env.EMAIL_FROM_NAME.replace(/[\r\n"<>]/g, "").trim(), address: sender } : sender,
    replyTo: m.replyTo && validEmail(m.replyTo) ? m.replyTo : process.env.EMAIL_REPLY_TO && validEmail(process.env.EMAIL_REPLY_TO) ? process.env.EMAIL_REPLY_TO : undefined,
    to: m.to, subject: m.subject.replace(/[\r\n]+/g, " "), html: m.html, text: m.text,
    attachments: m.attachments?.map((a) => ({ filename: a.filename, content: Buffer.from(a.content), contentType: a.contentType })),
});

let transport: { key: string; mailer: ReturnType<typeof nodemailer.createTransport> } | null = null;
async function sendSmtp(m: MailInput, c: NonNullable<ReturnType<typeof smtp>>): Promise<string | undefined> {
  const key = JSON.stringify(c);
  if (transport?.key !== key) {
    const secure = c.port === 465, local = c.host === "localhost" || c.host === "127.0.0.1";
    // Other ports start plain and must switch to TLS before the password is sent.
    transport = { key, mailer: nodemailer.createTransport({ host: c.host, port: c.port, secure, requireTLS: !secure && !local, auth: { user: c.user, pass: c.pass }, connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 20_000 }) };
  }
  try { return (await transport.mailer.sendMail(compose(m, c.from))).messageId; }
  catch (e) {
    const x = e as { code?: string; command?: string; responseCode?: number; message?: string };
    if (x.code === "EAUTH") throw new EmailError("The mail server refused SMTP_USER / SMTP_PASS", false);
    // Retried only when the server clearly did not take the message, so nobody gets the same email twice.
    const temporary = x.responseCode ? x.responseCode >= 400 && x.responseCode < 500 : x.command === "CONN" || x.code === "EDNS";
    throw new EmailError(`Mail server: ${x.message ?? "request failed"}`.slice(0, 300), temporary);
  }
}

async function sendGmail(m: MailInput): Promise<string | undefined> {
  const msg = await raw(compose(m, senderAddress()!));
  let res: Response;
  try {
    res = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", {
      method: "POST", cache: "no-store", signal: AbortSignal.timeout(15_000),
      headers: { Authorization: `Bearer ${await accessToken()}`, "Content-Type": "application/json" }, body: JSON.stringify({ raw: msg.toString("base64url") }),
    });
  } catch (e) { if (e instanceof EmailError) throw e; throw new EmailError("Gmail API did not respond in time", true); }
  const j = (await res.json().catch(() => ({}))) as { id?: string; error?: { message?: string } };
  if (res.status === 401) cached = null;
  if (!res.ok) throw new EmailError(`Gmail API ${res.status}: ${j.error?.message ?? "request failed"}`.slice(0, 300), res.status === 401 || res.status === 429 || res.status >= 500);
  return j.id;
}

/** Retries temporary failures (network, 429, 5xx, expired token) up to 3 times. "Sent" here means the mail server ACCEPTED it, not that it was delivered. */
export async function sendEmail(m: MailInput): Promise<{ messageId?: string; attempts: number }> {
  if (!emailConfigured()) throw new EmailError(EMAIL_NOT_CONFIGURED, false);
  if (!validEmail(m.to)) throw new EmailError("Invalid recipient address", false);
  const server = smtp();
  let last: unknown;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try { return { messageId: await (server ? sendSmtp(m, server) : sendGmail(m)), attempts: attempt }; }
    catch (e) { last = e; if (!(e instanceof EmailError) || !e.temporary || attempt === 3) break; await new Promise((r) => setTimeout(r, attempt * 1000)); }
  }
  throw last;
}
