/**
 * @param {{ input: string; messages?: { role: string; content: string }[] } | FormData} bodyOrFormData
 * @param {(text: string) => void} onDelta
 * @returns {Promise<{ reply: string; docAppendix: string }>}
 */
export async function postPlanStream(bodyOrFormData, onDelta) {
  const isForm = bodyOrFormData instanceof FormData;
  const init = isForm
    ? { method: "POST", body: bodyOrFormData }
    : {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(bodyOrFormData),
      };

  const r = await fetch("/api/plan/stream", init);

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
  let raw = "";
  let reply = "";
  let docAppendix = "";
  let headerDone = !isForm;

  for (;;) {
    const { done, value } = await reader.read();
    if (value) raw += dec.decode(value, { stream: true });

    if (!headerDone) {
      const sep = raw.indexOf("\n---\n");
      if (sep === -1) {
        if (done) {
          reply = raw;
          onDelta(reply);
          return { reply, docAppendix: "" };
        }
        continue;
      }
      const head = raw.slice(0, sep);
      const after = raw.slice(sep + 5);
      if (head.startsWith("PLN1\n")) {
        try {
          const meta = JSON.parse(head.slice(5));
          docAppendix =
            typeof meta.docAppendix === "string" ? meta.docAppendix : "";
        } catch {
          docAppendix = "";
        }
      } else {
        reply = head + "\n---\n";
        onDelta(reply);
      }
      headerDone = true;
      if (after) {
        reply += after;
        onDelta(reply);
      }
      raw = "";
      if (done) break;
      continue;
    }

    if (raw.length) {
      reply += raw;
      raw = "";
      onDelta(reply);
    }

    if (done) break;
  }

  const tail = dec.decode();
  if (tail) {
    reply += tail;
    onDelta(reply);
  }

  return { reply, docAppendix };
}
