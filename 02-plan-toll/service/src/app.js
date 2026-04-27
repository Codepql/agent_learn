import Koa from "koa";
import cors from "@koa/cors";
import bodyParser from "koa-bodyparser";
import { createPlanRouter } from "./routes/plan.routes.js";
import { createToolsRouter } from "./routes/tools.routes.js";

export function createApp() {
  const app = new Koa();
  const planRouter = createPlanRouter();
  const toolsRouter = createToolsRouter();

  app.use(cors({ origin: "*" }));
  app.use(bodyParser());
  app.use(planRouter.routes()).use(planRouter.allowedMethods());
  app.use(toolsRouter.routes()).use(toolsRouter.allowedMethods());

  return app;
}
