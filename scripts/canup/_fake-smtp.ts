// A tiny mail server for tests: accepts everything, keeps the messages in memory, sends nothing.
import net from "node:net";

export type FakeMail = { to: string; raw: string };
/** `password` is the only one accepted. `failNext(n)` answers the next n messages with a temporary error. */
export function fakeSmtp(port: number, password: string, onMail: (m: FakeMail) => void = () => {}) {
  const mails: FakeMail[] = []; let fail = 0;
  const server = net.createServer((s) => {
    let data = "", to = "", inData = false, body = "";
    s.on("error", () => {}); s.write("220 fake\r\n");
    s.on("data", (chunk) => {
      data += chunk.toString("utf8");
      for (let i; (i = data.indexOf("\r\n")) >= 0;) {
        const line = data.slice(0, i); data = data.slice(i + 2);
        if (inData) {
          if (line !== ".") { body += (line.startsWith("..") ? line.slice(1) : line) + "\n"; continue; }
          inData = false; const m = { to, raw: body }; body = ""; mails.push(m); onMail(m); s.write("250 ok\r\n");
        } else if (/^EHLO/i.test(line)) s.write("250-fake\r\n250 AUTH PLAIN\r\n");
        else if (/^AUTH PLAIN/i.test(line)) s.write(Buffer.from(line.slice(11), "base64").toString().split("\0")[2] === password ? "235 ok\r\n" : "535 bad credentials\r\n");
        else if (/^RCPT TO/i.test(line)) { to = /<(.*)>/.exec(line)?.[1] ?? ""; s.write("250 ok\r\n"); }
        else if (/^DATA/i.test(line)) { if (fail > 0) { fail--; s.write("451 try later\r\n"); } else { inData = true; s.write("354 go\r\n"); } }
        else if (/^QUIT/i.test(line)) { s.end("221 bye\r\n"); }
        else s.write("250 ok\r\n");
      }
    });
  });
  return { mails, failNext: (n: number) => { fail = n; }, start: () => new Promise<void>((r) => server.listen(port, "127.0.0.1", r)), stop: () => server.close() };
}
/** Readable text of a message (quoted-printable and base64 parts decoded). */
export const mailText = (raw: string) => {
  const qp = Buffer.from(raw.replace(/=\n/g, "").replace(/=([0-9A-F]{2})/g, (_, h: string) => String.fromCharCode(parseInt(h, 16))), "latin1").toString("utf8");
  return qp + (raw.match(/(?:^[A-Za-z0-9+/=]{20,}\n)+/gm) ?? []).map((b) => Buffer.from(b, "base64").toString("utf8")).join("\n");
};
