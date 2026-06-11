import { PDFParse } from "pdf-parse";

/**
 * Best-effort plain-text extraction from an uploaded document so the RAG agent
 * can answer questions about its content (bonus "Analyse PDF auto").
 * Supported: PDF, HTML, and any text-ish format (txt, md, csv, json…).
 * Returns null for formats we can't read (images, zip, docx…) — the document
 * is still anchored on-chain, it just won't feed the chat.
 */
const MAX_CHARS = 100_000; // safety cap: ~25k tokens, plenty for a course doc

function clean(text) {
  const compact = text.replace(/[ \t ]+/g, " ").replace(/\s*\n\s*/g, "\n").trim();
  return compact.length > MAX_CHARS ? compact.slice(0, MAX_CHARS) : compact;
}

function stripHtml(html) {
  return html
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&#?\w+;/g, " ");
}

export async function extractText(fileName, buffer, mimeType = "") {
  const ext = fileName?.split(".").pop()?.toLowerCase() ?? "";

  if (ext === "pdf" || mimeType === "application/pdf") {
    const parser = new PDFParse({ data: new Uint8Array(buffer) });
    try {
      const { text } = await parser.getText();
      return clean(text);
    } finally {
      await parser.destroy();
    }
  }

  if (["html", "htm"].includes(ext) || mimeType === "text/html") {
    return clean(stripHtml(buffer.toString("utf8")));
  }

  if (
    ["txt", "md", "markdown", "csv", "json", "tex"].includes(ext) ||
    mimeType.startsWith("text/")
  ) {
    return clean(buffer.toString("utf8"));
  }

  return null; // unreadable binary format
}
