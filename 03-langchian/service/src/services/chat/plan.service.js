import { getOpenAITools, runTool } from "../../agent/tools.js";
import { createClient } from "../../llm/openaiClient.js";
import { normalizePriorMessages } from "./messageUtils.js";
import { FEW_SHOT, SYSTEM_PROMPT } from "./prompts.js";

/**
 * @param {string} userInput
 * @param {unknown} priorRaw
 * @param {{ docAppendix?: string; imageDataUrls?: string[] }} [mm]
 */
function buildMessages(userInput, priorRaw, mm) {
  const prior = normalizePriorMessages(priorRaw);
  const docAppendix = (mm?.docAppendix ?? "").trim();
  const imageDataUrls = mm?.imageDataUrls ?? [];
  const textBody = [userInput.trim(), docAppendix].filter(Boolean).join("\n\n");
  const fallback = "(请结合附件回答)";

  /** @type {import("openai").ChatCompletionUserMessageParam} */
  let lastUser;
  if (imageDataUrls.length === 0) {
    lastUser = { role: "user", content: textBody || fallback };
  } else {
    const parts = [];
    if (textBody) parts.push({ type: "text", text: textBody });
    for (const url of imageDataUrls) {
      parts.push({ type: "image_url", image_url: { url } });
    }
    if (parts.length === 0) {
      parts.push({ type: "text", text: fallback });
    }
    lastUser = { role: "user", content: parts };
  }

  return [
    { role: "system", content: SYSTEM_PROMPT },
    { role: "system", content: FEW_SHOT },
    ...prior,
    lastUser,
  ];
}

const MAX_TOOL_ROUNDS = 8;

const FINAL_USER_NUDGE =
  "请根据工具返回结果，用自然语言直接回答用户刚才的问题，不要输出步骤或 JSON。";

/**
 * 工具 + function calling 用非流式（兼容 DashScope 等：stream+tools 易 500）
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

function* chunkText(text, step = 24) {
  for (let i = 0; i < text.length; i += step) {
    yield text.slice(i, i + step);
  }
}

/**
 * 仅「无 tools」请求使用 stream:true；失败则整段拉取再分块 yield，避免网关报错
 * @param {import("openai").default} client
 * @param {string} model
 * @param {import("openai").ChatCompletionMessageParam[]} messages
 */
async function* streamCompletionNoTools(client, model, messages) {
  try {
    const stream = await client.chat.completions.create({
      model,
      messages,
      stream: true,
    });
    for await (const part of stream) {
      const d = part.choices[0]?.delta?.content ?? "";
      if (d) yield d;
    }
  } catch {
    const res = await client.chat.completions.create({
      model,
      messages,
    });
    const text = res.choices[0]?.message?.content ?? "";
    yield* chunkText(text);
  }
}

/**
 * @param {string} userInput
 * @param {unknown} [priorMessages]
 * @param {{ docAppendix?: string; imageDataUrls?: string[] }} [mm]
 */
export async function* streamPlan(userInput, priorMessages, mm) {
  const client = createClient();
  const model = process.env.PLAN_MODEL || "glm-5.1";
  const messages = structuredClone(buildMessages(userInput, priorMessages, mm));

  const draft = await runModelToolLoop(client, model, messages);
  const trimmed = draft?.trim() ?? "";

  if (trimmed.length > 0) {
    yield* chunkText(draft);
    return;
  }

  yield* streamCompletionNoTools(client, model, [
    ...messages,
    { role: "user", content: FINAL_USER_NUDGE },
  ]);
}
