import { createClient } from "./openaiClient.js";
import { normalizePriorMessages } from "./messageUtils.js";
import { FEW_SHOT, SYSTEM_PROMPT } from "./prompts.js";
import { getOpenAITools, runTool } from "../tools/tools.js";

function buildMessages(userInput, priorRaw) {
  const prior = normalizePriorMessages(priorRaw);
  return [
    { role: "system", content: SYSTEM_PROMPT },
    { role: "system", content: FEW_SHOT },
    ...prior,
    { role: "user", content: userInput },
  ];
}

const MAX_TOOL_ROUNDS = 8;

/**
 * @param {import("openai").default} client
 * @param {string} model
 * @param {import("openai").ChatCompletionMessageParam[]} messages
 */
async function runModelToolLoop(client, model, messages) {
  const tools = getOpenAITools();
  for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
    const res = await client.chat.completions.create({
      model,
      messages,
      tools,
      tool_choice: "auto",
    });
    const choice = res.choices[0];
    const msg = choice?.message;
    if (!msg) break;
    messages.push(msg);

    const calls = msg.tool_calls;
    if (calls?.length) {
      for (const tc of calls) {
        const fn = tc.function;
        const name = fn?.name ?? "";
        let args = {};
        try {
          args = fn?.arguments ? JSON.parse(fn.arguments) : {};
        } catch {
          args = {};
        }
        let out;
        try {
          out = await runTool(name, args);
        } catch (e) {
          out = { error: e instanceof Error ? e.message : String(e) };
        }
        messages.push({
          role: "tool",
          tool_call_id: tc.id,
          content: typeof out === "string" ? out : JSON.stringify(out),
        });
      }
      continue;
    }

    return msg.content ?? "";
  }
  throw new Error("工具调用轮次超过上限");
}

/**
 * @param {import("openai").default} client
 * @param {string} model
 * @param {import("openai").ChatCompletionMessageParam[]} messages
 * @param {string} draft
 */
async function finalizeReplyText(client, model, messages, draft) {
  const t = draft?.trim() ?? "";
  if (t.length > 0) return t;

  const res = await client.chat.completions.create({
    model,
    messages: [
      ...messages,
      {
        role: "user",
        content:
          "请根据工具返回结果，用自然语言直接回答用户刚才的问题，不要输出步骤或 JSON。",
      },
    ],
  });
  return res.choices[0]?.message?.content?.trim() ?? "";
}

async function produceReplyRawText(userInput, priorMessages) {
  const client = createClient();
  const model = process.env.PLAN_MODEL || "qwen-plus";
  const messages = structuredClone(buildMessages(userInput, priorMessages));
  const draft = await runModelToolLoop(client, model, messages);
  return finalizeReplyText(client, model, messages, draft);
}

/** 流式：内部先跑完 tool + 收尾，再按块写出 */
export async function* streamPlan(userInput, priorMessages) {
  const text = await produceReplyRawText(userInput, priorMessages);
  const chunk = 64;
  for (let i = 0; i < text.length; i += chunk) {
    yield text.slice(i, i + chunk);
  }
}

/**
 * @param {string} userInput
 * @param {unknown} [priorMessages]
 * @returns {Promise<{ reply: string }>}
 */
export async function generatePlan(userInput, priorMessages) {
  const reply = await produceReplyRawText(userInput, priorMessages);
  return { reply };
}
