import * as wallet from "../shared/wallet.js";
import * as api from "../shared/api.js";
import { bindWallet, toast, escapeHtml, formatDate } from "../shared/ui.js";

const feed = document.getElementById("feed");
const chatLog = document.getElementById("chatLog");
const chatForm = document.getElementById("chatForm");
const chatInput = document.getElementById("chatInput");
const banner = document.getElementById("connectBanner");
const dropzone = document.getElementById("dropzone");
const fileInput = document.getElementById("fileInput");
const verifyResult = document.getElementById("verifyResult");

let identity = null;

bindWallet({
  pillEl: document.getElementById("walletPill"),
  connectBtn: document.getElementById("connectBtn"),
  onIdentity: (id) => {
    identity = id;
    banner.classList.toggle("hidden", !!id);
    loadFeed();
  },
});

/* ─── Announcements feed ─────────────────────────────────────── */
async function loadFeed() {
  if (!identity) {
    feed.innerHTML = `<div class="empty">Connecte ton wallet…</div>`;
    return;
  }
  feed.innerHTML = `<div class="empty">Chargement…</div>`;
  try {
    const { announcements } = await api.getAnnouncements();
    if (!announcements.length) {
      feed.innerHTML = `<div class="empty">Aucune annonce pour ton groupe.</div>`;
      return;
    }
    feed.innerHTML = "";
    for (const a of announcements) feed.appendChild(renderAnnouncement(a));
  } catch (e) {
    feed.innerHTML = `<div class="empty">Erreur : ${escapeHtml(e.message)}</div>`;
  }
}

function renderAnnouncement(a) {
  const el = document.createElement("div");
  el.className = "announcement";
  const integrity =
    a.integrity === true
      ? `<span class="integrity ok">✓ intègre</span>`
      : a.integrity === false
        ? `<span class="integrity bad">✗ altéré</span>`
        : "";
  el.innerHTML = `
    <div class="meta">
      <span class="tag cat">${escapeHtml(a.category)}</span>
      <span class="tag group">${escapeHtml(a.targetGroup)}</span>
      <span class="when">${formatDate(a.timestamp)}</span>
    </div>
    <div class="body">${escapeHtml(a.content ?? "(contenu non disponible)")}</div>
    <div class="actions">
      <button class="btn accent small ack" data-id="${a.id}">J'ai lu ✅</button>
      ${integrity}
    </div>`;
  el.querySelector(".ack").addEventListener("click", (ev) => acknowledge(a.id, ev.target));
  return el;
}

async function acknowledge(id, btn) {
  if (!wallet.getAccount()) return toast("Connecte ton wallet d'abord.", "err");
  btn.disabled = true;
  btn.textContent = "Signature…";
  try {
    const { transaction, alreadyAcknowledged } = await api.prepareAcknowledge(id);
    if (alreadyAcknowledged) {
      toast("Tu as déjà signé cet accusé.", "info");
      btn.textContent = "Déjà lu ✓";
      return;
    }
    await wallet.sendTransaction(transaction);
    toast("Accusé de lecture signé on-chain ✅", "ok");
    btn.textContent = "Lu ✓";
  } catch (e) {
    toast(`Échec : ${e.message}`, "err");
    btn.disabled = false;
    btn.textContent = "J'ai lu ✅";
  }
}

/* ─── Chat ───────────────────────────────────────────────────── */
function addMessage(text, who, sources) {
  const el = document.createElement("div");
  el.className = `msg ${who}`;
  el.textContent = text;
  if (sources?.length) {
    const s = document.createElement("div");
    s.className = "sources";
    s.textContent =
      "Sources : " + sources.map((x) => `${x.source} #${x.refId} (${x.score})`).join(", ");
    el.appendChild(s);
  }
  chatLog.appendChild(el);
  chatLog.scrollTop = chatLog.scrollHeight;
  return el;
}

chatForm.addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const message = chatInput.value.trim();
  if (!message) return;
  addMessage(message, "user");
  chatInput.value = "";
  const thinking = addMessage("L'assistant réfléchit", "bot");
  thinking.classList.add("typing");
  try {
    const res = await api.chat(message);
    thinking.remove();
    addMessage(res.answer || "(pas de réponse)", "bot", res.sources);
  } catch (e) {
    thinking.remove();
    addMessage(`Erreur : ${e.message}`, "bot");
  }
});

/* ─── Document verifier ──────────────────────────────────────── */
dropzone.addEventListener("click", () => fileInput.click());
dropzone.addEventListener("dragover", (e) => {
  e.preventDefault();
  dropzone.classList.add("drag");
});
dropzone.addEventListener("dragleave", () => dropzone.classList.remove("drag"));
dropzone.addEventListener("drop", (e) => {
  e.preventDefault();
  dropzone.classList.remove("drag");
  if (e.dataTransfer.files[0]) verify(e.dataTransfer.files[0]);
});
fileInput.addEventListener("change", () => {
  if (fileInput.files[0]) verify(fileInput.files[0]);
});

async function verify(file) {
  verifyResult.innerHTML = `<div class="verify-result">Calcul du SHA-256…</div>`;
  try {
    const { sha256, registered } = await api.verifyDocument(file);
    verifyResult.innerHTML = `
      <div class="verify-result ${registered ? "ok" : "bad"}">
        <strong>${escapeHtml(file.name)}</strong> —
        ${registered ? "✓ enregistré et intègre on-chain" : "✗ introuvable / modifié"}
        <div class="hash">${sha256}</div>
      </div>`;
  } catch (e) {
    verifyResult.innerHTML = `<div class="verify-result bad">Erreur : ${escapeHtml(e.message)}</div>`;
  }
}
