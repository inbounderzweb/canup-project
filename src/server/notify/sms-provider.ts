import "server-only";
import { HttpSmsProvider } from "./sms-http-provider";
import { TwilioSmsProvider } from "./sms-twilio-provider";

/**
 * SMS gateway contract. Order updates only ever talk to this interface, so adding another gateway means
 * writing ONE class and registering it in `getSmsProvider()`: nothing else changes.
 *
 * To integrate a real provider :
 *   1. Create src/server/notify/<name>.ts exporting `class <Name>Provider implements SmsProvider` (isMock = false).
 *      `send()` calls the gateway and returns the provider message id. Throw on failure.
 *   2. Add `case "<name>": return new <Name>Provider();` below and set SMS_PROVIDER=<name> plus the provider's secrets in .env.
 */
export interface SmsProvider {
  readonly name: string;
  /** The mock never sends anything: order texts are simply skipped (the default while no gateway is set up). */
  readonly isMock: boolean;
  /** `templateId` overrides SMS_TEMPLATE_ID (for gateways where each message type has its own approved template). */
  send(to: string, message: string, opts?: { templateId?: string }): Promise<{ messageId?: string }>;
}

class MockSmsProvider implements SmsProvider {
  readonly name = "mock";
  readonly isMock = true;
  async send(to: string) {
    console.info(`[sms:mock] no SMS sent to ${to.slice(0, 3)}…${to.slice(-2)} (development provider)`);
    return { messageId: "mock" };
  }
}

export function getSmsProvider(): SmsProvider {
  const name = (process.env.SMS_PROVIDER || process.env.OTP_PROVIDER || "mock").toLowerCase();
  switch (name) {
    case "mock":
      return new MockSmsProvider();
    case "twilio":
      return new TwilioSmsProvider();
    case "http":
      return new HttpSmsProvider();
    default:
      throw new Error(`Unknown SMS_PROVIDER "${name}". Implement it in src/server/notify and register it in getSmsProvider().`);
  }
}
