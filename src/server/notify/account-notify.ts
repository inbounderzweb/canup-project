import "server-only";
import { after } from "next/server";
import { emailConfigured, sendEmail, validEmail } from "./email";
import { renderAccountEmail, type AccountEmail } from "./email-template";

/** Sign-up, welcome, password reset and password changed emails. Sent after the response, so a slow mail server never delays the page. */
export function queueAccountEmail(kind: AccountEmail, to: string, name: string, link?: string) {
  if (!emailConfigured() || !validEmail(to)) return;
  const run = () => sendEmail({ to, ...renderAccountEmail(kind, name, link) }).then(() => {}, (e) => console.error("[notify] account email failed", kind, e instanceof Error ? e.message : e));
  try { after(run); } catch { void run(); }
}
