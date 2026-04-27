import OpenAI from "openai";
import { DEEPSEEK_API_KEY } from "./config.js";

const openai = new OpenAI({
  baseURL: "https://api.deepseek.com",
  apiKey: DEEPSEEK_API_KEY,
});

async function main() {
  const completion = await openai.chat.completions.create({
    model: "deepseek-chat",
    messages: [{ role: "system", content: "你是谁" }],
  });


  // 打印 message 对象中的 content 内容（核心回复文本），并标注含义
  console.log(
    "\n===== completion.choices[0].message.content (回复的核心文本内容) =====",
  );
  console.log(completion?.choices[0]?.message?.content);
}

main();
