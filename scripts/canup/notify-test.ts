// Sends one real test email or SMS with the settings in .env.
// Run: npm run notify:test -- you@example.com      or      npm run notify:test -- +61412345678
import "./_env";
import { sendEmail } from "../../src/server/notify/email";
import { renderAccountEmail } from "../../src/server/notify/email-template";
import { getSmsProvider } from "../../src/server/notify/sms-provider";

async function main() {
  const to = process.argv[2]?.trim();
  if (!to) throw new Error("Add an email address or a phone number with country code.");
  if (to.includes("@")) { await sendEmail({ to, ...renderAccountEmail("WELCOME", "") }); console.log("Email accepted by the mail server. Check the inbox and the spam folder."); return; }
  const p = getSmsProvider();
  if (p.isMock) throw new Error("SMS is not set up yet: set SMS_PROVIDER=twilio and the TWILIO_* values.");
  await p.send(to, "Canup test message. SMS is working."); console.log("SMS accepted by the provider.");
}
main().catch((e) => { console.error("FAILED:", e instanceof Error ? e.message : e); process.exitCode = 1; });
