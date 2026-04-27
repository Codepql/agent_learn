import { readFile, unlink } from "fs/promises";
import mammoth from "mammoth";
import { PDFParse } from "pdf-parse";

const IMAGE_MIMES = new Set([
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
]);

const MAX_DOC_CHARS = 80000;
const MAX_FILES = 8;
const MAX_IMAGE_BYTES = 12 * 1024 * 1024;
const MAX_DOC_BYTES = 20 * 1024 * 1024;

function truncate(s, max) {
  if (s.length <= max) return s;
  return `${s.slice(0, max)}\n\n…（已截断，共 ${s.length} 字）`;
}

export function bufferToImageDataUrl(buffer, mime) {
  const b64 = buffer.toString("base64");
  return `data:${mime};base64,${b64}`;
}

export async function extractPdfText(buffer) {
  const parser = new PDFParse({ data: buffer });
  try {
    const result = await parser.getText();
    return truncate((result.text || "").trim(), MAX_DOC_CHARS);
  } finally {
    await parser.destroy();
  }
}

export async function extractDocxText(buffer) {
  const { value } = await mammoth.extractRawText({ buffer });
  return truncate((value || "").trim(), MAX_DOC_CHARS);
}

/**
 * @param {unknown[]} fileList formidable 上传文件列表
 * @returns {Promise<{ docAppendix: string; imageDataUrls: string[] }>}
 */
export async function buildMultimodalFromFiles(fileList) {
  const imageDataUrls = [];
  const docBlocks = [];

  const list = (Array.isArray(fileList) ? fileList : [fileList]).filter(Boolean);
  if (list.length > MAX_FILES) {
    throw new Error(`最多上传 ${MAX_FILES} 个文件`);
  }

  for (const file of list) {
    const name = file.originalFilename || "file";
    const mime = (file.mimetype || "application/octet-stream").toLowerCase();
    let buf;
    try {
      buf = await readFile(file.filepath);
    } finally {
      await unlink(file.filepath).catch(() => {});
    }

    if (IMAGE_MIMES.has(mime)) {
      if (buf.length > MAX_IMAGE_BYTES) {
        throw new Error(`图片过大（>${MAX_IMAGE_BYTES >> 20}MB）：${name}`);
      }
      imageDataUrls.push(bufferToImageDataUrl(buf, mime));
      continue;
    }

    if (mime === "application/pdf" || name.toLowerCase().endsWith(".pdf")) {
      if (buf.length > MAX_DOC_BYTES) {
        throw new Error(`PDF 过大：${name}`);
      }
      const text = await extractPdfText(buf);
      docBlocks.push(`《${name}》提取文本：\n${text || "（无文本层，可能是扫描件）"}`);
      continue;
    }

    if (
      mime ===
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
      name.toLowerCase().endsWith(".docx")
    ) {
      if (buf.length > MAX_DOC_BYTES) {
        throw new Error(`Word 过大：${name}`);
      }
      const text = await extractDocxText(buf);
      docBlocks.push(`《${name}》提取文本：\n${text || "（空）"}`);
      continue;
    }

    throw new Error(`不支持的类型：${name}（${mime}）。支持：图片、PDF、.docx）`);
  }

  const docAppendix = docBlocks.join("\n\n");
  return { docAppendix, imageDataUrls };
}
