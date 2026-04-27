/** @typedef {{ role: 'user' | 'assistant'; content: string }} ChatTurn */

const MAX_PRIOR_COUNT = 40;
const MAX_MSG_CHARS = 16000;
const MAX_TOTAL_CHARS = 120000;

/**
 * @param {unknown} raw
 * @returns {ChatTurn[]}
 */
export function normalizePriorMessages(raw) {
  if (raw == null) return [];
  if (!Array.isArray(raw)) throw new Error("messages 必须为数组");
  const out = [];
  let total = 0;
  for (const item of raw) {
    if (out.length >= MAX_PRIOR_COUNT) break;
    if (!item || typeof item !== "object") continue;
    const role = item.role;
    const content = item.content;
    if (role !== "user" && role !== "assistant") continue;
    if (typeof content !== "string") continue;
    let text = content;
    if (text.length > MAX_MSG_CHARS) text = text.slice(0, MAX_MSG_CHARS);
    if (total + text.length > MAX_TOTAL_CHARS) break;
    total += text.length;
    out.push({ role, content: text });
  }
  return out;
}
