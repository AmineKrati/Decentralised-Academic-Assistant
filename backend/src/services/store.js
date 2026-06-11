import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

/**
 * Tiny JSON-file store for off-chain plaintext. The blockchain holds only hashes
 * (the proof); we keep the human-readable announcement content and document
 * metadata here so the feed, the document list and the RAG index can use them.
 * Keyed by the on-chain id. Files live in backend/data/ (git-ignored).
 */
const __dirname = dirname(fileURLToPath(import.meta.url));
const dataDir = join(__dirname, "..", "..", "data");

function filePath(name) {
  return join(dataDir, `${name}.json`);
}

function load(name) {
  try {
    if (!existsSync(filePath(name))) return {};
    return JSON.parse(readFileSync(filePath(name), "utf8"));
  } catch {
    return {};
  }
}

function persist(name, obj) {
  if (!existsSync(dataDir)) mkdirSync(dataDir, { recursive: true });
  writeFileSync(filePath(name), JSON.stringify(obj, null, 2));
}

const announcements = load("announcements"); // { [id]: { content, category, targetGroup, ... } }
const documents = load("documents"); // { [id]: { fileName, sha256, targetGroup, ... } }

export const store = {
  saveAnnouncement(id, data) {
    announcements[id] = { id, ...data };
    persist("announcements", announcements);
    return announcements[id];
  },
  getAnnouncement(id) {
    return announcements[id] ?? null;
  },
  allAnnouncements() {
    return Object.values(announcements);
  },
  saveDocument(id, data) {
    documents[id] = { id, ...data };
    persist("documents", documents);
    return documents[id];
  },
  getDocument(id) {
    return documents[id] ?? null;
  },
  allDocuments() {
    return Object.values(documents);
  },
};
