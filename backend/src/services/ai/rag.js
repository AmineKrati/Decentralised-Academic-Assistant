import { config } from "../../config/index.js";
import { embed } from "./embeddings.js";
import { chat } from "./llm.js";
import * as vectorStore from "./vectorStore.js";

/** Splits text into overlapping word-based chunks. */
export function chunkText(text, size = config.rag.chunkSize, overlap = config.rag.chunkOverlap) {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length <= size) return [text.trim()];
  const chunks = [];
  const step = Math.max(1, size - overlap);
  for (let start = 0; start < words.length; start += step) {
    chunks.push(words.slice(start, start + size).join(" "));
    if (start + size >= words.length) break;
  }
  return chunks;
}

/**
 * Indexes a piece of content (announcement or document) into the vector store.
 * Tags every chunk with its targetGroup so retrieval can enforce permissions.
 */
export async function index({ source, refId, text, targetGroup }) {
  vectorStore.removeByRef(source, refId);
  const pieces = chunkText(text);
  for (let i = 0; i < pieces.length; i++) {
    const embedding = await embed(pieces[i]);
    vectorStore.add({
      key: `${source}:${refId}:${i}`,
      text: pieces[i],
      embedding,
      metadata: { source, refId, targetGroup },
    });
  }
  return pieces.length;
}

/**
 * Answers a student question with permission-aware RAG:
 *   1. embed the question
 *   2. retrieve topK chunks the student is ALLOWED to see (group filter)
 *   3. generate an answer grounded in that context only
 */
export async function answer({ question, group, roleName }) {
  const queryEmbedding = await embed(question);

  const filter = (meta) => {
    if (roleName === "PROFESSOR" || roleName === "ADMIN") return true;
    return meta.targetGroup === "all" || meta.targetGroup === group;
  };

  const hits = vectorStore.search(queryEmbedding, { topK: config.rag.topK, filter });

  const context = hits.length
    ? hits
        .map(
          (h, i) =>
            `[${i + 1}] (${h.metadata.source} #${h.metadata.refId}, groupe: ${h.metadata.targetGroup})\n${h.text}`,
        )
        .join("\n\n")
    : "(aucune information pertinente trouvée)";

  const systemPrompt = [
    "Tu es l'assistant académique d'une université. Tu réponds aux étudiants à propos des annonces et documents de cours.",
    `L'étudiant qui te parle appartient au groupe "${group || "inconnu"}".`,
    "Réponds UNIQUEMENT à partir du CONTEXTE fourni ci-dessous. Si l'information ne s'y trouve pas, dis clairement que tu ne disposes pas de cette information — n'invente jamais.",
    "Ne révèle jamais d'informations destinées à d'autres groupes que celui de l'étudiant.",
    "Réponds en français, de façon concise et factuelle.",
    "",
    "CONTEXTE:",
    context,
  ].join("\n");

  const content = await chat([
    { role: "system", content: systemPrompt },
    { role: "user", content: question },
  ]);

  return {
    answer: content,
    sources: hits.map((h) => ({
      source: h.metadata.source,
      refId: h.metadata.refId,
      targetGroup: h.metadata.targetGroup,
      score: Number(h.score.toFixed(3)),
    })),
  };
}

/**
 * Rebuilds the in-memory vector store from the persisted off-chain store.
 * Called at startup (best-effort): without it, every backend restart would
 * silently lose the RAG index until each announcement is republished.
 */
export async function reindexAll(store) {
  let chunks = 0;
  for (const a of store.allAnnouncements()) {
    chunks += await index({
      source: "announcement",
      refId: a.id,
      text: a.content,
      targetGroup: a.targetGroup,
    });
  }
  for (const d of store.allDocuments()) {
    if (!d.text) continue; // unreadable format (only anchored, never indexed)
    chunks += await index({
      source: "document",
      refId: d.id,
      text: `Document "${d.fileName}" (groupe ${d.targetGroup}):\n${d.text}`,
      targetGroup: d.targetGroup,
    });
  }
  return chunks;
}

export { vectorStore };
