import Router from "@koa/router";
import { runTool } from "../tools/tools.js";

export function createToolsRouter() {
  const router = new Router({ prefix: "/api" });

  router.post("/tools/run", async (ctx) => {
    const tool = ctx.request.body?.tool;
    const args = ctx.request.body?.args;
    if (typeof tool !== "string" || !tool.trim()) {
      ctx.status = 400;
      ctx.body = { error: "body.tool 必须为非空字符串" };
      return;
    }
    try {
      const result = await runTool(tool.trim(), args);
      ctx.body = { ok: true, result };
    } catch (e) {
      console.error(e);
      ctx.status = 400;
      ctx.body = {
        ok: false,
        error: e instanceof Error ? e.message : String(e),
      };
    }
  });

  return router;
}
