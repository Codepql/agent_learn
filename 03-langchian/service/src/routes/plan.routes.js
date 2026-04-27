import Router from "@koa/router";
import formidable from "formidable";
import { buildMultimodalFromFiles } from "../services/attachments/fileExtract.js";
import { normalizePriorMessages } from "../services/chat/messageUtils.js";
import { streamPlan } from "../services/chat/plan.service.js";

function firstField(fields, key) {
  const v = fields[key];
  if (v == null) return "";
  return Array.isArray(v) ? v[0] : v;
}

function collectFileList(files) {
  const raw = files.files;
  if (!raw) return [];
  return Array.isArray(raw) ? raw : [raw];
}

export function createPlanRouter() {
  const router = new Router({ prefix: "/api" });

  router.post("/plan/stream", async (ctx) => {
    const contentType = ctx.request.headers["content-type"] || "";
    const isMultipart = contentType.includes("multipart/form-data");

    let input;
    let priorMessages;
    /** @type {{ docAppendix?: string; imageDataUrls?: string[] } | undefined} */
    let mm;

    if (isMultipart) {
      const form = formidable({
        maxFiles: 8,
        maxFileSize: 20 * 1024 * 1024,
        maxTotalFileSize: 80 * 1024 * 1024,
      });
      let fields;
      let files;
      try {
        [fields, files] = await form.parse(ctx.req);
      } catch (e) {
        ctx.status = 400;
        ctx.body = { error: e instanceof Error ? e.message : String(e) };
        return;
      }
      input = firstField(fields, "input");
      if (typeof input !== "string") input = "";
      const msgStr = firstField(fields, "messages");
      let rawPrior;
      try {
        rawPrior = msgStr ? JSON.parse(msgStr) : [];
      } catch {
        ctx.status = 400;
        ctx.body = { error: "messages 必须为合法 JSON" };
        return;
      }
      const fileList = collectFileList(files);
      if (!input.trim() && fileList.length === 0) {
        ctx.status = 400;
        ctx.body = { error: "请输入内容或上传文件" };
        return;
      }
      try {
        priorMessages = normalizePriorMessages(rawPrior);
      } catch (e) {
        ctx.status = 400;
        ctx.body = { error: e instanceof Error ? e.message : String(e) };
        return;
      }
      try {
        mm =
          fileList.length > 0
            ? await buildMultimodalFromFiles(fileList)
            : undefined;
      } catch (e) {
        ctx.status = 400;
        ctx.body = { error: e instanceof Error ? e.message : String(e) };
        return;
      }
    } else {
      input = ctx.request.body?.input;
      if (typeof input !== "string" || !input.trim()) {
        ctx.status = 400;
        ctx.body = { error: "body.input 必须为非空字符串" };
        return;
      }
      try {
        priorMessages = normalizePriorMessages(ctx.request.body?.messages);
      } catch (e) {
        ctx.status = 400;
        ctx.body = { error: e instanceof Error ? e.message : String(e) };
        return;
      }
    }

    ctx.respond = false;
    ctx.status = 200;
    ctx.set("Content-Type", "text/plain; charset=utf-8");
    ctx.set("Cache-Control", "no-cache");
    ctx.set("Connection", "keep-alive");
    const res = ctx.res;
    try {
      if (isMultipart) {
        const docAppendix = mm?.docAppendix ?? "";
        res.write(
          `PLN1\n${JSON.stringify({ docAppendix })}\n---\n`,
          "utf8"
        );
      }
      for await (const piece of streamPlan(
        input.trim(),
        priorMessages,
        mm
      )) {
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
