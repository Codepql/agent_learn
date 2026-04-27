/**
 * @param {string} tool
 * @param {Record<string, unknown>} [args]
 */
export async function postRunTool(tool, args = {}) {
  const r = await fetch("/api/tools/run", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ tool, args }),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) {
    throw new Error(data.error || r.statusText || "请求失败");
  }
  if (!data.ok) {
    throw new Error(data.error || "执行失败");
  }
  return data.result;
}
