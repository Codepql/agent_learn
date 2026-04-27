# AI Agent 学习计划 — 从零开始

> 本文档针对 **零编程基础** 的学习者，以本项目 (`03-langchian`) 为教材，带你从完全不懂到理解 AI Agent 的核心原理，并能动手扩展它。

---

## 目录

1. [这个项目是什么](#1-这个项目是什么)
2. [你需要的前置知识](#2-你需要的前置知识)
3. [第 1 阶段：理解核心概念（约 3 天）](#3-第-1-阶段理解核心概念约-3-天)
4. [第 2 阶段：熟悉基础技术栈（约 7 天）](#4-第-2-阶段熟悉基础技术栈约-7-天)
5. [第 3 阶段：跑通本项目（约 3 天）](#5-第-3-阶段跑通本项目约-3-天)
6. [第 4 阶段：深入代码，理解 Agent 机制（约 5 天）](#6-第-4-阶段深入代码理解-agent-机制约-5-天)
7. [第 5 阶段：自己动手扩展（约 5 天）](#7-第-5-阶段自己动手扩展约-5-天)
8. [附录：学习路线图](#8-附录学习路线图)
9. [附录：推荐的参考资料](#9-附录推荐的参考资料)

---

## 1. 这个项目是什么

这是一个 **最小可运行的 AI Agent（智能体）示例**。它实现了一个核心机制——**Function Calling（函数调用/工具调用）**：

> 用户问一句自然语言（如"北京天气怎么样？"），AI 模型自主决定要不要调用工具（查天气 API），拿到结果后组织成自然语言回复给用户。

**本项目架构：**

```
用户输入 ──▶ 前端(React界面) ──▶ 后端(Koa服务) ──▶ AI模型(大语言模型)
                                                      │
                                                      ▼
                                              工具函数(get_weather等)
                                                      │
                                                      ▼
                                              模型整合结果，返回回复
```

**三个 mock 工具：**
| 工具名 | 功能 |
|--------|------|
| `get_weather` | 查真实天气（调用 wttr.in 接口） |
| `send_email`  | 模拟发邮件（只校验参数，不真实发送） |
| `finddata`    | 查模拟业务数据（内存中的订单表） |

---

## 2. 你需要的前置知识

如果你从 **完全零基础** 开始，建议先花时间掌握以下内容：

### 2.1 计算机基础（可选，约 3 天）
- 文件、目录（文件夹）的概念
- 命令行终端的基本使用（打开、输入命令）
- 什么是服务器、什么是客户端/浏览器

### 2.2 JavaScript 基础（必须，约 2 周）
本项目全部使用 JavaScript，你需要能看懂基本语法：

| 知识点 | 说明 | 对应本项目哪里 |
|--------|------|----------------|
| 变量 (`let`/`const`) | 存数据 | 到处都有 |
| 函数 (`async function`) | 封装一段逻辑 | `tools.js` 里每个工具都是函数 |
| 对象 `{}` 与数组 `[]` | 组织数据 | API 请求/响应都是 JSON 对象 |
| `import/export` | 模块导入导出 | 各文件之间互相引用 |
| `Promise` / `async/await` | 异步操作（调 API、读文件） | `plan.service.js` 核心循环 |
| `try/catch` | 错误处理 | 每个工具、API 路由都有 |

> **学习资源：** 搜索「JavaScript 教程 阮一峰」或 MDN Web Docs，重点学以上列出的部分即可，不需要精通全部 JS。

### 2.3 Node.js 基础（必须，约 3 天）
- Node.js 是什么（JavaScript 的运行环境）
- `npm install` 安装依赖
- `package.json` 的作用
- `node` 命令运行一个文件
- `process.env` 环境变量

### 2.4 HTTP 基础知识（了解，约 1 天）
- 什么是 HTTP 请求/响应
- POST 和 GET 的区别
- 什么是 JSON（一种数据交换格式）
- 什么是 API（应用程序接口）

---

## 3. 第 1 阶段：理解核心概念（约 3 天）

不必急着打开代码，先在大脑中建立一幅 "地图"。

### Day 1 — 什么是 AI Agent

AI Agent（智能体） = **大语言模型 + 工具 + 自主决策**

传统 AI 聊天（如直接用 ChatGPT）：你问一句，它答一句，它无法获取实时信息。
AI Agent：你问一句，模型可以 **主动决定** 调用工具（查天气、查数据库、发邮件），拿到结果后再回复你。

**关键流程（记住这 7 步）：**

```
① 开发者写好工具函数（如 get_weather）
② 告诉 AI 模型："我有这些工具可用，这是它们的说明和参数格式"
③ 用户提问："北京天气怎么样？"
④ 把用户问题和工具列表一起发给 AI 模型
⑤ 模型判断 → 需要调用 get_weather(city: "北京") → 返回 tool_calls 指令
⑥ 本地代码执行这个工具，拿到结果，把结果再发给模型
⑦ 模型参考工具结果，用自然语言回答用户
```

> **类比理解：** 就像你有一个助手（AI），你告诉助手："如果你需要查天气，你可以用这个温度计（工具），如果你需要发通知，你可以用这个电话（工具）"。然后你下达任务，助手自己判断用哪个工具、怎么用，最后给你汇报结果。

### Day 2 — Function Calling（函数调用）是什么

Function Calling 是 AI 模型的一种能力，不是代码逻辑。

- 传统编程：代码里写 `if (用户说天气) { 调天气API }` — 你要穷举所有情况
- Function Calling：你只告诉模型"有个 get_weather 工具，参数是 city"，模型自己决定何时调用

模型返回的不是"执行结果"，而是 **"调用指令"**（tool_calls），包含：
- 调哪个工具（name）
- 参数是什么（arguments，JSON 字符串）

**你的代码** 负责拿到这个指令后 **真正去执行** 工具函数。

### Day 3 — 本项目的工作全貌

阅读根目录两个文档（现在可以看了）：
1. [`项目入门.md`](项目入门.md) — 全局概览、技术栈、目录结构
2. [`tools.md`](tools.md) — 重点读 7 步流程表和调用链

不需要理解每一行代码，目标是知道：
- 前端在哪（`front/`）
- 后端在哪（`service/`）
- 工具在哪（`service/src/agent/tools.js`）
- 核心循环在哪（`service/src/services/chat/plan.service.js`）

---

## 4. 第 2 阶段：熟悉基础技术栈（约 7 天）

如果你已经会 JavaScript 和 Node.js，可以跳过或快速翻阅。

### 4.1 先看懂后端（Node.js + Koa）

**后端是本项目的核心。** 推荐按以下顺序阅读：

| 文件 | 作用 | 学习重点 |
|------|------|----------|
| `service/src/index.js` | 入口 | Node.js 服务器怎么启动 |
| `service/src/app.js` | Koa 装配 | 中间件（middleware）的概念 |
| `service/src/config/env.js` | 环境变量 | `.env` 文件加载 |
| `service/src/routes/plan.routes.js` | 路由 | HTTP 接口：`POST /api/plan/stream` |
| `service/src/routes/tools.routes.js` | 路由 | HTTP 接口：`POST /api/tools/run` |
| `service/src/llm/openaiClient.js` | AI 客户端 | 连接大模型 |
| `service/src/agent/tools.js` | 工具注册 | **重中之重，仔细看** |
| `service/src/services/chat/plan.service.js` | Agent 循环 | **重中之重，仔细看** |

**你需要理解的概念：**
- **路由**：不同的 URL 路径对应不同的处理逻辑
- **中间件**：请求处理流水线上的每个环节
- **环境变量**：敏感信息（如 API Key）通过 `.env` 文件配置

### 4.2 看懂前端（React + Vite）

前端不是本项目的重点，但作为完整交互界面可以辅助理解。

| 文件 | 作用 |
|------|------|
| `front/src/app/App.jsx` | 主界面：左侧会话列表、右侧聊天区 |
| `front/src/api/plan.js` | 调用后端 API 的封装 |
| `front/src/hooks/useChatSessions.js` | 会话管理（localStorage 存储） |
| `front/src/components/ChatScrollArea.jsx` | 滚动区域组件 |

**你不需要深入 React，只需要知道：**
- 用户在文本框输入 → 点击发送 → 前端调后端 API → 拿到回复 → 显示在界面上

---

## 5. 第 3 阶段：跑通本项目（约 3 天）

### Day 1 — 环境准备与安装

1. 安装 **Node.js**（推荐 v18 以上 LTS 版本）
2. 准备 **API Key**
   - 推荐阿里云 DashScope：搜索"阿里云百炼"注册，获取 `DASHSCOPE_API_KEY`
   - 或者准备任意兼容 OpenAI 格式的 API Key（如 OpenAI、DeepSeek、零一万物等）
3. 创建 `service/.env` 文件，写入：
   ```
   DASHSCOPE_API_KEY=你的密钥
   ```
4. 安装依赖：
   ```bash
   cd service && npm install
   cd ../front && npm install
   ```

### Day 2 — 启动前后端

1. 启动后端（终端一）：
   ```bash
   cd service && npm run dev
   ```
   看到 `http://localhost:3001` 表示成功。

2. 启动前端（终端二）：
   ```bash
   cd front && npm run dev
   ```
   浏览器打开 Vite 提示的地址（默认 `http://127.0.0.1:5173`）。

### Day 3 — 测试使用

在聊天框输入以下问题，观察效果：

| 输入 | 预期行为 |
|------|----------|
| "北京天气怎么样？" | 模型调用 get_weather → 返回天气信息 |
| "帮我查一下订单数据" | 模型调用 finddata → 返回订单列表 |
| "给 test@example.com 发一封测试邮件" | 模型调用 send_email → 返回模拟发送结果 |

**重点观察：** 模型 **自动** 决定调用了什么工具、传了什么参数、返回了什么结果。

---

## 6. 第 4 阶段：深入代码，理解 Agent 机制（约 5 天）

这是最关键的部分，逐文件理解整个 Agent 调用链。

### Day 1 — 工具注册表：`service/src/agent/tools.js`

这个文件是整个项目的基石，包含三部分：

**Part A — 工具函数实现（前三段）：**

```javascript
async function get_weather(args) {
  const city = args?.city || "北京";
  const url = `https://wttr.in/${city}?format=j1`;
  const res = await fetch(url);
  const data = await res.json();
  return { tool: "get_weather", city, temp_C: ..., weather: ... };
}
```

一个工具 = 一个 `async function` + 输入参数 + 返回可序列化的结果。

**Part B — 工具注册表：**

```javascript
export const toolHandlers = {
  get_weather,
  send_email,
  finddata,
};
```

所有工具挂到这里，像一个"电话簿"。

**Part C — OpenAI 工具声明：**

```javascript
export function getOpenAITools() {
  return [
    {
      type: "function",
      function: {
        name: "get_weather",
        description: "查询指定城市当前天气...",
        parameters: {
          type: "object",
          properties: {
            city: { type: "string", description: "城市名" },
          },
        },
      },
    },
  ];
}
```

这部分是用 **AI 模型能理解的语言** 描述有哪些工具可用、参数什么样。description 写得越清楚，模型越能准确调用。

**Part D — 工具执行器：**

```javascript
export async function runTool(name, args) {
  const fn = toolHandlers[name];  // 查电话簿
  if (!fn) throw new Error(`未知工具: ${name}`);
  return fn(args);  // 执行
}
```

### Day 2 — Agent 核心循环：`plan.service.js`

`runModelToolLoop` 是本项目的 **灵魂**，理解它就理解了 Agent 的核心。

```javascript
async function runModelToolLoop(client, model, messages) {
  const tools = getOpenAITools();
  for (let round = 0; round < 8; round++) {
    // 第 1 步：把消息 + 工具清单发给 AI 模型
    const res = await client.chat.completions.create({
      model, messages, tools, tool_choice: "auto",
    });
    const msg = res.choices[0].message;
    messages.push(msg);  // 把模型的回复追加到消息列表

    // 第 2 步：检查模型是否要求调用工具
    if (msg.tool_calls?.length) {
      for (const tc of msg.tool_calls) {
        const name = tc.function.name;
        const args = JSON.parse(tc.function.arguments);
        const out = await runTool(name, args);  // 执行工具
        // 第 3 步：把工具结果写回消息列表
        messages.push({
          role: "tool",
          tool_call_id: tc.id,
          content: JSON.stringify(out),
        });
      }
      continue;  // 再问模型一轮
    }

    // 第 3 步：模型不再要调工具，返回最终文本
    return msg.content;
  }
}
```

**这个循环的本质：** 让模型反复"思考-决定"：

```
用户提问 ──▶ 模型判断 ──▶ 需要工具? ──▶ 执行工具 ──▶ 结果喂回模型
                │                        ▲                    │
                ▼                        │                    ▼
           不需要工具                   循环继续          模型再判断
                │                                            │
                ▼                                            ▼
          返回最终回答 ◀─────────────────────────────────────┘
```

### Day 3 — 从前端到后端的完整调用链

打开 [`tools.md`](tools.md) 的 **"从前端发消息到最终答案：逐函数调用链"** 部分。

这是一个 29 步的调用链（从用户点击发送到看到回复），你应该：

1. 在 VS Code 中打开本项目
2. 对照调用链中的每个函数名，在文件中找到它
3. 从前往后读，理解数据是怎么流动的

**关键的数据流：**

```
用户打字 "北京天气？"
  → App.jsx submit() 获取输入文本
  → front/src/api/plan.js postPlanStream() 发 HTTP 请求
  → service/src/routes/plan.routes.js 路由接收
  → service/src/services/chat/plan.service.js streamPlan()
    → buildMessages() 组装消息（system prompt + 历史 + 用户问题）
    → runModelToolLoop() 核心循环
      → 发给 AI 模型 → 模型返回 tool_calls
      → runTool("get_weather", { city: "北京" })
      → 结果写回 messages
      → 再发给 AI 模型 → 模型返回自然语言回复
    → 返回文本
  → 路由流式写回响应
  → 前端逐块接收，更新界面
  → 用户看到回答
```

### Day 4 — 其他辅助文件

| 文件 | 需要理解什么 |
|------|-------------|
| `service/src/services/chat/prompts.js` | System Prompt（系统提示词）如何影响模型行为 |
| `service/src/services/chat/messageUtils.js` | 消息格式规范化 |
| `service/src/llm/openaiClient.js` | 如何创建与 AI 模型的连接 |
| `service/src/config/env.js` | 如何加载环境变量 |

### Day 5 — 前端关键逻辑

前端不是重点，但理解以下部分有帮助：
- `App.jsx` 的 `submit` 函数：如何获取输入 → 调 API → 更新界面
- `postPlanStream`：如何处理流式响应（SSE / ReadableStream）
- `useChatSessions`：如何管理多会话、存储到 localStorage

---

## 7. 第 5 阶段：自己动手扩展（约 5 天）

理解之后，通过动手来巩固。

### 任务 1：加一个 Mock 工具（约 1 天）

> 目标：新增一个 `get_time` 工具，返回当前时间。

**步骤：**

1. 在 `service/src/agent/tools.js` 里新增函数：
   ```javascript
   async function get_time(args) {
     const now = new Date();
     const timeStr = now.toLocaleString("zh-CN", { timeZone: args.timezone || "Asia/Shanghai" });
     return { tool: "get_time", current_time: timeStr };
   }
   ```

2. 注册到 `toolHandlers`：
   ```javascript
   export const toolHandlers = { get_weather, send_email, finddata, get_time };
   ```

3. 在 `getOpenAITools()` 里添加声明：
   ```javascript
   {
     type: "function",
     function: {
       name: "get_time",
       description: "获取当前日期和时间，可指定时区",
       parameters: {
         type: "object",
         properties: {
           timezone: { type: "string", description: "时区，如 Asia/Shanghai、America/New_York" },
         },
       },
     },
   }
   ```

4. 重启后端，测试：在聊天框输入"现在几点了？"

### 任务 2：接入一个真实 API（约 1 天）

选择一个免费的公开 API，如：
- 新闻 API
- 汇率查询 API
- IP 定位 API

按 Task 1 的模式，写工具函数、注册、声明、测试。

### 任务 3：修改 System Prompt（约 1 天）

修改 `service/src/services/chat/prompts.js` 中的 `SYSTEM_PROMPT`，例如：
- 让模型用英文回答
- 让模型每次调用工具前先解释为什么要调
- 让模型扮演特定角色（如"你是客服助手"）

观察不同提示词对模型行为的影响。

### 任务 4：理解完整的请求-响应流程（约 2 天）

在关键位置加 `console.log`，观察数据流动：
1. `plan.service.js` 的 `runModelToolLoop` 里：打印每次发给模型的消息数
2. `tools.js` 的 `runTool` 里：打印调用的工具名和参数
3. `plan.routes.js` 里：打印收到的请求内容

---

## 8. 附录：学习路线图

```
第 1 阶段：概念理解（3 天）
  ├── Day 1: 什么是 AI Agent
  ├── Day 2: 什么是 Function Calling
  └── Day 3: 本项目全貌

第 2 阶段：技术基础（7 天）
  ├── 基础: JavaScript 语法
  ├── 基础: Node.js 运行环境
  ├── 后端: Koa + 路由 + 中间件
  └── 前端: React 界面逻辑

第 3 阶段：跑通项目（3 天）
  ├── Day 1: 安装环境 + API Key
  ├── Day 2: 启动前后端
  └── Day 3: 测试各种功能

第 4 阶段：深入源码（5 天）
  ├── Day 1: tools.js 工具注册表
  ├── Day 2: plan.service.js Agent 核心循环 ⭐
  ├── Day 3: 完整调用链 tracing
  ├── Day 4: 辅助文件理解
  └── Day 5: 前端逻辑

第 5 阶段：动手实践（5 天）
  ├── Task 1: 加一个 Mock 工具
  ├── Task 2: 接入真实 API
  ├── Task 3: 修改 System Prompt
  └── Task 4: 加日志追调用链
```

**总计：约 3-4 周（每天 1-2 小时）**

---

## 9. 附录：推荐的参考资料

### 基础知识
- [MDN JavaScript 教程](https://developer.mozilla.org/zh-CN/docs/Web/JavaScript/Guide) — JS 权威学习
- [Node.js 入门](https://nodejs.org/zh-cn/learn/) — 官方教程
- [Koa 官方文档](https://koajs.com/) — 本项目后端框架
- [React 官方教程](https://react.dev/learn) — 本项目前端框架

### AI Agent 核心概念
- [OpenAI Function Calling 文档](https://platform.openai.com/docs/guides/function-calling) — 理解 tool_calls 格式的权威来源
- [阿里云百炼模型中心](https://help.aliyun.com/zh/model-studio/) — 默认使用的模型平台

### 本项目内部参考
- [`项目入门.md`](项目入门.md) — 项目概览、安装步骤
- [`tools.md`](tools.md) — 7 步流程、调用链、加工具步骤（**必读**）
