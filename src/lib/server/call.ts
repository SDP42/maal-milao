import { timingSafeEqual } from "node:crypto";

export interface Person { label: string; number: string }
/** Only numbers listed on the server can ever be called. The browser sees labels, not numbers. */
export function people(): Person[] {
  return (process.env.CALL_NUMBERS ?? "").split(",").flatMap((row) => {
    const [label, number] = row.split(":").map((x) => x?.trim());
    return label && /^\+91\d{10}$/.test(number ?? "") ? [{ label, number }] : [];
  });
}
export function phone() {
  const { ELEVENLABS_API_KEY: key, ELEVENLABS_AGENT_ID: agent, ELEVENLABS_PHONE_ID: line, CALL_PIN: pin, CALL_PROVIDER } = process.env;
  const list = people();
  return key && agent && line && pin && pin.length >= 4 && list.length ? { key, agent, line, pin, people: list, provider: CALL_PROVIDER === "twilio" ? "twilio" : "exotel" } : null;
}
export function samePin(given: string | null, pin: string) {
  const a = Buffer.from(given ?? "");
  const b = Buffer.from(pin);
  return a.length === b.length && timingSafeEqual(a, b);
}
