/**
 * Minimal in-memory vector store with cosine-similarity search. Holds chunk
 * embeddings tagged with metadata (source, refId, targetGroup) so retrieval can be
 * filtered by the student's group — the permission-aware part of the RAG pipeline.
 */
const chunks = []; // { key, text, embedding: number[], metadata: { source, refId, targetGroup } }

export function add(chunk) {
  chunks.push(chunk);
}

export function size() {
  return chunks.length;
}

export function clear() {
  chunks.length = 0;
}

/** Removes all chunks belonging to a given source/refId (used before re-indexing). */
export function removeByRef(source, refId) {
  for (let i = chunks.length - 1; i >= 0; i--) {
    if (chunks[i].metadata.source === source && chunks[i].metadata.refId === refId) {
      chunks.splice(i, 1);
    }
  }
}

function cosineSimilarity(a, b) {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

/**
 * Returns the topK most similar chunks to `queryEmbedding`, optionally pre-filtered
 * by `filter(metadata) => boolean` (e.g. group access control).
 */
export function search(queryEmbedding, { topK = 4, filter } = {}) {
  return chunks
    .filter((c) => (filter ? filter(c.metadata) : true))
    .map((c) => ({ ...c, score: cosineSimilarity(queryEmbedding, c.embedding) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);
}
