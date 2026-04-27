/**
 * 可执行工具注册表（function name 与 OpenAI tools[].function.name 一致）
 * @typedef {Record<string, (args: Record<string, unknown>) => Promise<unknown>>} ToolHandlerMap
 */

/**
 * 查天气（示例）：依赖 wttr.in 公开接口，无需 API Key
 * @param {{ city?: string }} args
 */
async function get_weather(args) {
  const city =
    typeof args?.city === "string" && args.city.trim()
      ? args.city.trim()
      : "北京";
  const url = `https://wttr.in/${encodeURIComponent(city)}?format=j1`;
  const res = await fetch(url, {
    headers: {
      "User-Agent": "plan-tools/1.0 (weather demo)",
      Accept: "application/json",
    },
  });
  if (!res.ok) {
    throw new Error(`天气服务 HTTP ${res.status}`);
  }
  const j = await res.json();
  const cur = j.current_condition?.[0];
  const area = j.nearest_area?.[0];
  if (!cur) {
    throw new Error("天气数据格式异常");
  }
  const name = area?.areaName?.[0]?.value ?? city;
  const desc = cur.weatherDesc?.[0]?.value ?? "";
  return {
    tool: "get_weather",
    city: name,
    temp_C: cur.temp_C,
    feelsLike_C: cur.FeelsLikeC,
    humidity: cur.humidity,
    weather: desc,
    wind_kmph: cur.windspeedKmph,
    observation_time: cur.localObsDateTime,
  };
}

/** 演示用数据集（finddata） */
const DEMO_TABLE = [
  { id: 1, name: "订单-A", amount: 1200, status: "paid" },
  { id: 2, name: "订单-B", amount: 800, status: "pending" },
  { id: 3, name: "订单-C", amount: 2100, status: "paid" },
];

/**
 * 发邮件（演示：不连真实 SMTP，仅校验参数并返回模拟结果）
 * @param {{ to?: string; subject?: string; body?: string; cc?: string }} args
 */
async function send_email(args) {
  const to = typeof args?.to === "string" ? args.to.trim() : "";
  if (!to) throw new Error("收件人 to 必填");
  const subject = typeof args?.subject === "string" ? args.subject : "";
  const body = typeof args?.body === "string" ? args.body : "";
  const cc = typeof args?.cc === "string" ? args.cc.trim() : "";
  return {
    tool: "send_email",
    ok: true,
    to,
    cc: cc || undefined,
    subject,
    message: "演示环境：未实际发送邮件，已记录发信意图。",
  };
}

/**
 * 查看数据（演示：查询内存示例表）
 * @param {{ query?: string; table?: string }} args
 */
async function finddata(args) {
  const table = typeof args?.table === "string" ? args.table.trim() : "orders";
  const q = typeof args?.query === "string" ? args.query.trim().toLowerCase() : "";
  if (table !== "orders" && table !== "default") {
    return {
      tool: "finddata",
      table,
      rows: [],
      note: "演示仅支持 table=orders 或 default（等同 orders）",
    };
  }
  const rows = !q
    ? [...DEMO_TABLE]
    : DEMO_TABLE.filter(
        (r) =>
          String(r.id).includes(q) ||
          String(r.amount).includes(q) ||
          r.name.toLowerCase().includes(q) ||
          r.status.toLowerCase().includes(q)
      );
  return {
    tool: "finddata",
    table: "orders",
    count: rows.length,
    rows,
  };
}

/** @type {ToolHandlerMap} */
export const toolHandlers = {
  get_weather,
  send_email,
  finddata,
};

/** 供 chat.completions 的 `tools` 参数使用（由模型决定是否调用） */
export function getOpenAITools() {
  return [
    {
      type: "function",
      function: {
        name: "get_weather",
        description:
          "查询指定城市当前天气（气温、体感、湿度、天气状况等）。需要真实天气数据时调用。",
        parameters: {
          type: "object",
          properties: {
            city: {
              type: "string",
              description: "城市名，中文或英文，如 北京、Shanghai",
            },
          },
        },
      },
    },
    {
      type: "function",
      function: {
        name: "send_email",
        description:
          "发送电子邮件。演示环境不会真实投递，仅模拟成功。需要发信、通知、摘要邮件时使用。",
        parameters: {
          type: "object",
          properties: {
            to: {
              type: "string",
              description: "收件人邮箱地址",
            },
            subject: { type: "string", description: "邮件主题" },
            body: { type: "string", description: "正文（纯文本）" },
            cc: { type: "string", description: "抄送，可选，多个用逗号分隔" },
          },
          required: ["to", "subject", "body"],
        },
      },
    },
    {
      type: "function",
      function: {
        name: "finddata",
        description:
          "查询业务演示数据（示例订单表）。用户要查列表、统计、某条记录时用；可用关键词过滤。",
        parameters: {
          type: "object",
          properties: {
            table: {
              type: "string",
              description: "表名，演示用 orders 或 default",
            },
            query: {
              type: "string",
              description: "可选，关键词：订单名、状态 paid/pending、金额、id 等",
            },
          },
        },
      },
    },
  ];
}

/**
 * @param {string} name
 * @param {unknown} args
 */
export async function runTool(name, args) {
  if (typeof name !== "string" || !name.trim()) {
    throw new Error("tool 必须为非空字符串");
  }
  const fn = toolHandlers[name];
  if (typeof fn !== "function") {
    throw new Error(`未知工具: ${name}`);
  }
  const a =
    args != null && typeof args === "object" && !Array.isArray(args)
      ? args
      : {};
  return fn(a);
}
