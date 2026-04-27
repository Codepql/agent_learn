import Router from "@koa/router";
import { normalizePriorMessages } from "../plan/messageUtils.js";
import { generatePlan, streamPlan } from "../plan/plan.service.js";

export function createPlanRouter() {
  const router = new Router({ prefix: "/api" });

  router.post("/plan", async (ctx) => {
    const input = ctx.request.body?.input;
    if (typeof input !== "string" || !input.trim()) {
      ctx.status = 400;
      ctx.body = { error: "body.input 必须为非空字符串" };
      return;
    }
    let priorMessages;
    try {
      priorMessages = normalizePriorMessages(ctx.request.body?.messages);
    } catch (e) {
      ctx.status = 400;
      ctx.body = { error: e instanceof Error ? e.message : String(e) };
      return;
    }
    try {
      const { reply } = await generatePlan(input.trim(), priorMessages);
      ctx.body = { reply };
    } catch (e) {
      console.error(e);
      ctx.status = 500;
      ctx.body = { error: e instanceof Error ? e.message : String(e) };
    }
  });

  router.post("/plan/stream", async (ctx) => {
    const input = ctx.request.body?.input;
    if (typeof input !== "string" || !input.trim()) {
      ctx.status = 400;
      ctx.body = { error: "body.input 必须为非空字符串" };
      return;
    }
    let priorMessages;
    try {
      priorMessages = normalizePriorMessages(ctx.request.body?.messages);
    } catch (e) {
      ctx.status = 400;
      ctx.body = { error: e instanceof Error ? e.message : String(e) };
      return;
    }
    ctx.respond = false;
    ctx.status = 200;
    ctx.set("Content-Type", "text/plain; charset=utf-8");
    ctx.set("Cache-Control", "no-cache");
    ctx.set("Connection", "keep-alive");
    const res = ctx.res;
    try {
      for await (const piece of streamPlan(input.trim(), priorMessages)) {
        res.write(piece);
      }
      res.end();
    } catch (e) {
      console.error(e);
      const msg = e instanceof Error ? e.message : String(e);
      if (!res.headersSent) {
        res.statusCode = 500;
        res.setHeader("Content-Type", "application/json; charset=utf-8");
        res.end(JSON.stringify({ error: msg }));
      } else {
        res.end(`\n[error] ${msg}`);
      }
    }
  });

  return router;
}
