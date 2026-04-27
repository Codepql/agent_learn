# Agent Learn

从零开始学习 AI Agent 的渐进式项目集合。按照难度递进，从基础 LLM 调用到完整的 Function Calling Agent。

---

## 项目结构

```
agent/
├── 01-LLM/           # 入门：基础的 LLM API 调用（调用 DeepSeek 模型）
├── 02-plan-toll/     # 进阶：引入工具调用概念（非流式版）
└── 03-langchian/     # 完整：React + Koa + Function Calling Agent（流式版）
```

### 01-LLM — LLM API 调用入门

最简单的 LLM 调用示例，使用 OpenAI SDK 调用 DeepSeek API，演示基本的 `chat.completions.create` 请求与响应解析。

**核心知识点：** API Key 配置、HTTP 调用大模型、理解 messages/completion 格式。

### 02-plan-toll — 工具调用概念

引入工具（Tool）注册与执行的概念，包含前端界面和后端服务，但为非流式版本。

**核心知识点：** 工具注册表、工具执行分发、前后端联调。

### 03-langchian — 全功能 AI Agent

一个最小可运行的 AI Agent 示例：React 18 前端 + Koa 后端 + OpenAI 兼容 API，实现了完整的 **Function Calling / Tool Use** 机制。

- 前端：React 18 + Vite 5
- 后端：Node.js (ESM) + Koa + OpenAI SDK
- AI 模型：默认 `qwen-plus`（阿里云 DashScope），可切换任意 OpenAI 兼容 API
- 内置三个示例工具：查天气、发邮件、查数据
- 流式响应、附件上传、多会话管理

**核心知识点：** `tool_calls` 与 `role: tool` 消息格式、Agent 循环（`runModelToolLoop`）、System Prompt 设计、函数调用链。

---

## 快速使用（03-langchian）

```bash
# 1. 安装后端依赖
cd 03-langchian/service && npm install

# 2. 安装前端依赖
cd ../front && npm install

# 3. 配置 API Key（在 service/.env 中）
echo "DASHSCOPE_API_KEY=你的密钥" > ../.env

# 4. 启动后端（终端一）
npm run dev

# 5. 启动前端（终端二）
cd ../front && npm run dev
```

浏览器打开 `http://127.0.0.1:5173`，输入"北京天气怎么样？"测试工具调用。

---

## 学习路线

| 阶段 | 项目 | 目标 |
|------|------|------|
| 1 | `01-LLM` | 理解 LLM API 的基本调用方式 |
| 2 | `02-plan-toll` | 理解工具注册与执行机制 |
| 3 | `03-langchian` | 掌握完整 Agent 架构与 Function Calling |

---

## 环境要求

- Node.js 18+（推荐 LTS）
- 兼容 OpenAI 格式的 API Key（DashScope / DeepSeek / OpenAI 等）

---

## License

ISC
