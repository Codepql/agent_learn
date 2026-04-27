# Agent 里的 Tools

框架与 OpenAI 文档里用的是 **tools**（工具）。本仓库已全部改为 `tools` 命名。

---

## 本项目的运行流程（对应你列的 7 步）

| 步骤 | 谁做 | 你要学什么 | 本仓库代码位置 |
|------|------|------------|----------------|
| 1️⃣ 开发者写工具（能力） | 你 | 一个工具 = 一个 **async 函数**，入参是 **JSON 对象**，返回可序列化结果（或抛错）。 | [`service/src/agent/tools.js`](service/src/agent/tools.js) 里 `get_weather`、`send_email`、`finddata`，并挂到 **`toolHandlers`** |
| 2️⃣ 告诉 AI 有哪些工具 | 你 | 用 OpenAI 兼容格式：`type: "function"` + `name` / `description` / `parameters`（JSON Schema）。模型靠 **description + 参数 schema** 决定何时调用。 | 同文件 **`getOpenAITools()`** 返回的数组 |
| 3️⃣ 写「执行循环」 | 你 | **while/for**：调 `chat.completions.create`，若响应里带 **`tool_calls`**，就 **本地执行** `runTool`，把结果以 **`role: "tool"`** 写回 `messages`，再请求模型，直到不再要工具。 | [`service/src/services/chat/plan.service.js`](service/src/services/chat/plan.service.js) 的 **`runModelToolLoop`**（内部最多 8 轮） |
| 4️⃣ AI 做决定 | 模型 | 学：**`tool_choice: "auto"`** 时由模型选是否调用、调哪个、参数是什么。你不写 if(用户说天气) 这种分支。 | `plan.service.js` 里 `tools, tool_choice: "auto"` |
| 5️⃣ 开发者执行工具 | 你 | 学：解析 **`tool_calls[i].function.name`** 和 **`arguments`**（JSON 字符串），调用 **`runTool(name, parsedArgs)`**，即执行你在第 1 步写的函数。 | `runTool` 在 [`service/src/agent/tools.js`](service/src/agent/tools.js) |
| 6️⃣ 把结果喂回 AI | 你 | 学：每条工具结果一条消息：`{ role: "tool", tool_call_id, content: string }`，**`content` 必须是字符串**（一般 `JSON.stringify(结果)`）。 | `plan.service.js` 里 `messages.push({ role: "tool", ... })` |
| 7️⃣ AI 输出最终答案 | 模型 | 学：工具轮结束后，模型根据 **完整 messages**（含 tool 结果）生成自然语言；本仓库若草稿为空会再走 **`finalizeReplyText`** 追问一句。 | `finalizeReplyText`、`produceReplyRawText` |

**HTTP 侧**：对话接口仍是 [`POST /api/plan/stream`](service/src/routes/plan.routes.js)（流式返回最终回复）；单独调试某工具用 [`POST /api/tools/run`](service/src/routes/tools.routes.js)，body：`{ "tool": "get_weather", "args": { "city": "上海" } }`。

调试单工具：浏览器或 `curl` 调 `POST /api/tools/run`（见上表 body）。

---

## 从 0 到 1 自己加一个 Tool（最小步骤）

1. **在 [`service/src/agent/tools.js`](service/src/agent/tools.js) 写一个 async 函数**  
   例如 `async function my_tool(args) { ... }`，做好参数校验，返回普通对象或字符串。

2. **挂到注册表**  
   ```js
   export const toolHandlers = {
     // ...
     my_tool,
   };
   ```

3. **在 `getOpenAITools()` 里增加一项**  
   `function.name` 必须与 `toolHandlers` 的 key **完全一致**（如 `"my_tool"`），并写好 `description`、`parameters.properties` / `required`。

4. **无需改执行循环**  
   `runModelToolLoop` 已通用：只要 `getOpenAITools()` 里声明了，模型就能发起 `tool_calls`，`runTool` 会分发到 `toolHandlers[name]`。

5. **（可选）** 用 `curl` 调 `POST /api/tools/run` 先测本地执行，再测整段对话。

---

## 核心代码片段（便于你对照读源码）

**工具注册 + 执行入口：**

```js
// service/src/agent/tools.js
export const toolHandlers = { get_weather, send_email, finddata };

export async function runTool(name, args) {
  const fn = toolHandlers[name];
  // ...
  return fn(a);
}
```

**把工具声明给模型：**

```js
export function getOpenAITools() {
  return [{ type: "function", function: { name: "get_weather", parameters: { ... } } }, ...];
}
```

**执行循环（简化逻辑）：**

```js
// plan.service.js — runModelToolLoop
const res = await client.chat.completions.create({ model, messages, tools: getOpenAITools(), tool_choice: "auto" });
messages.push(res.choices[0].message);
if (msg.tool_calls?.length) {
  for (const tc of msg.tool_calls) {
    const out = await runTool(tc.function.name, JSON.parse(tc.function.arguments || "{}"));
    messages.push({ role: "tool", tool_call_id: tc.id, content: JSON.stringify(out) });
  }
  continue; // 再问一轮模型
}
return msg.content;
```

---

## 学习 Agent 时建议顺序

1. 读 OpenAI **Function calling / tools** 文档（消息里 `tool_calls` 与 `role: tool` 的格式）。  
2. 对照本仓库 **`runModelToolLoop`** 走一遍消息数组的变化。  
3. 自己加一个 **mock 工具**（固定返回 `{ ok: true }`），确认模型能调、结果能回到最终回答。  
4. 再接入真实 IO（HTTP、DB、邮件），注意 **超时、错误用 JSON 返回给模型**（本仓库在 `runTool` 外包了 try/catch，失败会变成 `{ error: "..." }` 喂给模型）。

---

## 从前端发消息到最终答案：逐函数调用链（等同一步步 Debug）

下面按**真实执行顺序**列出函数/方法。你在 IDE 里可对**同名函数**下断点，顺序与运行时一致（分支略有差异：是否触发工具、流式块数）。

### 浏览器（前端）

| 顺序 | 函数 / 动作 | 文件 |
|------|----------------|------|
| 1 | 用户点击「发送」或 Enter | [`front/src/app/App.jsx`](front/src/app/App.jsx) |
| 2 | **`submit`**：取 `input.trim()`，拼 `prior`、用户消息、`asstId` | 同上 |
| 3 | **`messagesForApi(activeSession.messages)`**：把历史裁成发给后端的 `{role,content}[]` | [`front/src/hooks/useChatSessions.js`](front/src/hooks/useChatSessions.js) |
| 4 | **`patchSession`**：把用户消息和空内容的助手消息写入当前会话 | `useChatSessions.js` |
| 5 | **`postPlanStream({ input, messages: prior }, onDelta)`** | [`front/src/api/plan.js`](front/src/api/plan.js) |
| 6 | **`fetch("/api/plan/stream", …)`**（开发时 Vite 把 `/api` 代理到后端） | `plan.js` |
| 7 | **`ReadableStreamDefaultReader.read()`** 循环读响应体 | `plan.js` |
| 8 | 每读一块：**`onDelta(acc)`** → 内部 **`patchSession`** 更新助手气泡的 `content` | `App.jsx` 传入的回调 |
| 9 | 流结束：返回完整字符串 **`final`**，再一次 **`patchSession`** 固定最终 `content` | `App.jsx` `submit` |
| 10 | **`setLoading(false)`** | `App.jsx` |
| 11 | React **`MessageBubble`** 渲染 **`reply-text`** | `App.jsx` |
| （并行） | **`useChatSessions`** 里 **`useEffect` → `save`** 写 **`localStorage`** | `useChatSessions.js` |

### 服务端 HTTP → 路由

| 顺序 | 函数 / 动作 | 文件 |
|------|----------------|------|
| 12 | Koa **`bodyParser()`** 解析 JSON body | [`service/src/app.js`](service/src/app.js) |
| 13 | **`router.post("/plan/stream", …)`** 处理器 | [`service/src/routes/plan.routes.js`](service/src/routes/plan.routes.js) |
| 14 | **`normalizePriorMessages(ctx.request.body?.messages)`**，非法则 400 | [`service/src/services/chat/messageUtils.js`](service/src/services/chat/messageUtils.js) |
| 15 | **`for await (const piece of streamPlan(…)) { res.write(piece) }`**，最后 **`res.end()`** | `plan.routes.js` |

### 服务端：生成答案（核心）

| 顺序 | 函数 / 动作 | 文件 |
|------|----------------|------|
| 16 | **`streamPlan`（async generator）**：先 **`await produceReplyRawText(...)`**，再按 64 字符 **`yield`** 块（模拟流式） | [`service/src/services/chat/plan.service.js`](service/src/services/chat/plan.service.js) |
| 17 | **`produceReplyRawText`** | 同上 |
| 18 | **`createClient()`** → OpenAI 兼容客户端（读 **`DASHSCOPE_API_KEY`** 等） | [`service/src/llm/openaiClient.js`](service/src/llm/openaiClient.js) |
| 19 | **`structuredClone(buildMessages(userInput, priorMessages))`** | `plan.service.js` |
| 20 | **`buildMessages`**：内含 **`normalizePriorMessages`**，拼 **`SYSTEM_PROMPT`、`FEW_SHOT`** 与本轮 user | `plan.service.js` |
| 21 | **`runModelToolLoop(client, model, messages)`** | `plan.service.js` |
| 22 | 循环内：**`getOpenAITools()`** | [`service/src/agent/tools.js`](service/src/agent/tools.js) |
| 23 | **`client.chat.completions.create({ messages, tools, tool_choice: "auto" })`** | `plan.service.js` |
| 24 | 若 **`message.tool_calls`** 存在：对每个 call **`JSON.parse(arguments)`** → **`runTool(name, args)`** | `services/chat/plan.service.js` → `agent/tools.js` |
| 25 | **`runTool`**：查 **`toolHandlers[name]`**，执行具体能力（如 **`get_weather` / `send_email` / `finddata`**） | `agent/tools.js` |
| 26 | **`messages.push({ role: "tool", tool_call_id, content })`**，**`continue`** 下一轮模型 | `plan.service.js` |
| 27 | 若无 **`tool_calls`**：**`return message.content`**（草稿字符串） | `plan.service.js` |
| 28 | **`finalizeReplyText(client, model, messages, draft)`**：草稿非空则直接返回；否则再 **`chat.completions.create`**（无 tools）加一句 user 追问 | `plan.service.js` |
| 29 | **`produceReplyRawText` 返回**最终完整字符串 → **`streamPlan` 逐块 yield** → 路由 **`res.write`** | 见上 |

### 调试用断点建议

- **前端**：`App.jsx` 的 `submit` 内、`plan.js` 的 `onDelta` 前后。  
- **路由**：`plan.routes.js` 的 `streamPlan` 循环。  
- **循环与工具**：`services/chat/plan.service.js` 的 `runModelToolLoop` 内 `chat.completions.create` 之后、`runTool` 前后。  
- **具体工具**：`agent/tools.js` 里 `get_weather`（或你加的新函数）第一行。

---

## 重命名说明（历史）

- 目录：`service/src/tolls/` → **`service/src/agent/`**（工具实现见 `agent/tools.js`）  
- 路由：`POST /api/tolls/run` → **`POST /api/tools/run`**  
- 方法：`runToll` → **`runTool`**；`tolls` 对象 → **`toolHandlers`**
