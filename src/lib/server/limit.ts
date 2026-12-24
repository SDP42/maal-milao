const hits = new Map<string, number[]>();

/**
 * A simple limit per visitor. It lives in one server's memory, so it slows
 * misuse but is not a hard spending cap.
 */
export function tooMany(request: Request, name: string, max: number, windowMs = 60_000): boolean {
  const who = request.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
  const key = `${name}:${who}`;
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= max) return true;
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 5000) hits.clear();
  return false;
}

export const fail = (error: string, status: number) => Response.json({ error }, { status });
