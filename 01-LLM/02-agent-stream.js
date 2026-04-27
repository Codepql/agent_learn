import OpenAI from "openai";
import { DEEPSEEK_API_KEY } from "./config.js";

const openai = new OpenAI({
  baseURL: "https://api.deepseek.com",
  apiKey: DEEPSEEK_API_KEY,
});

async function main() {
  const stream = await openai.chat.completions.create({
    model: "deepseek-chat",
    messages: [{ role: "system", content: "什么是暗恋" }],
    stream: true,
  });

  console.log("\n===== 流式输出 =====");

  let finalText = "";
  for await (const chunk of stream) {
    // chunk.delta 是每次增量文本
    if (chunk.choices?.[0]?.delta?.content) {
      process.stdout.write(chunk.choices[0].delta.content);
      finalText += chunk.choices[0].delta.content;
    }
  }

  console.log("\n===== 完整文本 =====");
  console.log(finalText);
}

main();