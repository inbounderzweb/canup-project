import "server-only";
import type { SmsProvider } from "./sms-provider";

/** Twilio (SMS_PROVIDER=twilio). Env: TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM (a Twilio number, sender name, or "MG…" messaging service). */
export class TwilioSmsProvider implements SmsProvider {
  readonly name = "twilio";
  readonly isMock = false;
  private readonly sid = process.env.TWILIO_ACCOUNT_SID?.trim() ?? "";
  private readonly token = process.env.TWILIO_AUTH_TOKEN?.trim() ?? "";
  private readonly from = process.env.TWILIO_FROM?.trim() ?? "";

  constructor() {
    if (!this.sid || !this.token || !this.from) throw new Error("SMS is not set up (TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM)");
  }

  async send(to: string, message: string): Promise<{ messageId?: string }> {
    const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(this.sid)}/Messages.json`, {
      method: "POST", cache: "no-store", signal: AbortSignal.timeout(10_000),
      headers: { Authorization: `Basic ${Buffer.from(`${this.sid}:${this.token}`).toString("base64")}` },
      body: new URLSearchParams({ To: to, Body: message, [this.from.startsWith("MG") ? "MessagingServiceSid" : "From"]: this.from }),
    });
    const j = (await res.json().catch(() => ({}))) as { sid?: string; message?: string; code?: number };
    if (!res.ok) throw new Error(`Twilio rejected the SMS (${j.code ?? res.status}): ${(j.message ?? "request failed").slice(0, 160)}`);
    return { messageId: j.sid };
  }
}
