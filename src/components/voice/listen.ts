/** Sends one clip and returns its words. Throws a message that can be shown. */
export async function listen(clip: Blob): Promise<string> {
  const form = new FormData();
  form.append("audio", clip);
  let reply: Response;
  try { reply = await fetch("/api/listen", { method: "POST", body: form }); } catch { throw new Error("Internet nahi mila. Neeche type kijiye."); }
  const body = (await reply.json().catch(() => ({}))) as { text?: string; error?: string };
  if (!reply.ok) throw new Error(body.error ?? "Awaaz nahi pahunchi. Neeche type kijiye.");
  if (!body.text?.trim()) throw new Error("Awaaz nahi aayi. Phir se boliye.");
  return body.text;
}
