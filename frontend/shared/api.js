// Thin fetch wrappers around the backend API. The connected wallet address is sent
// as `x-wallet-address` so the backend can resolve the caller's role + group.
import { getAccount } from "./wallet.js";

export const API_BASE = "http://localhost:3000";

function authHeaders(extra = {}) {
  const address = getAccount();
  return address ? { "x-wallet-address": address, ...extra } : extra;
}

async function asJson(res) {
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || `Erreur ${res.status}`);
  return body;
}

export async function getMe() {
  return asJson(await fetch(`${API_BASE}/api/me`, { headers: authHeaders() }));
}

export async function getHealth() {
  return asJson(await fetch(`${API_BASE}/api/health`));
}

export async function getAnnouncements() {
  return asJson(await fetch(`${API_BASE}/api/announcements`, { headers: authHeaders() }));
}

export async function publishAnnouncement({ content, category, targetGroup }) {
  return asJson(
    await fetch(`${API_BASE}/api/announcement`, {
      method: "POST",
      headers: authHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify({ content, category, targetGroup }),
    }),
  );
}

export async function uploadDocument(file, targetGroup) {
  const fd = new FormData();
  fd.append("file", file);
  fd.append("targetGroup", targetGroup);
  return asJson(
    await fetch(`${API_BASE}/api/document`, {
      method: "POST",
      headers: authHeaders(), // do NOT set Content-Type; the browser adds the boundary
      body: fd,
    }),
  );
}

export async function verifyDocument(file) {
  const fd = new FormData();
  fd.append("file", file);
  return asJson(
    await fetch(`${API_BASE}/api/document/verify`, { method: "POST", body: fd }),
  );
}

export async function getDocuments() {
  return asJson(await fetch(`${API_BASE}/api/documents`, { headers: authHeaders() }));
}

export async function prepareAcknowledge(id) {
  return asJson(
    await fetch(`${API_BASE}/api/acknowledge/${id}`, {
      method: "POST",
      headers: authHeaders(),
    }),
  );
}

export async function getAcknowledgments(id) {
  return asJson(
    await fetch(`${API_BASE}/api/acknowledgments/${id}`, { headers: authHeaders() }),
  );
}

export async function chat(message) {
  return asJson(
    await fetch(`${API_BASE}/api/chat`, {
      method: "POST",
      headers: authHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify({ message }),
    }),
  );
}
