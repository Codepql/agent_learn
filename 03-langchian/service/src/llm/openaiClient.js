import OpenAI from "openai";

export function createClient() {
  const apiKey =
    process.env.DASHSCOPE_API_KEY || process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error("缺少环境变量 DASHSCOPE_API_KEY（或 OPENAI_API_KEY）");
  }
  return new OpenAI({
    apiKey,
    baseURL:
      process.env.DASHSCOPE_BASE_URL ||
      "https://dashscope.aliyuncs.com/compatible-mode/v1",
  });
}
