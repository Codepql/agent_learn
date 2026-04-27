/**
 * @param {{ input: string; messages?: { role: string; content: string }[] }} body
 * @param {(text: string) => void} onDelta
 * @returns {Promise<string>}
 */
export async function postPlanStream(body, onDelta) {
  const r = await fetch("/api/plan/stream", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  if (!r.ok) {
    const text = await r.text();
    let msg = r.statusText;
    try {
      msg = JSON.parse(text).error || msg;
    } catch {
      if (text) msg = text;
    }
    throw new Error(msg);
  }

  const reader = r.body?.getReader();
  if (!reader) throw new Error("无响应体");

  const dec = new TextDecoder();
  let acc = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    acc += dec.decode(value, { stream: true });
    onDelta(acc);
  }
  acc += dec.decode();
  onDelta(acc);
  return acc;
}
