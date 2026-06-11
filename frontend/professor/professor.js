import * as api from "../shared/api.js";
import { bindWallet, toast, escapeHtml, formatDate } from "../shared/ui.js";
import { shorten } from "../shared/wallet.js";

const roleBanner = document.getElementById("roleBanner");
const publishForm = document.getElementById("publishForm");
const docForm = document.getElementById("docForm");
const docResult = document.getElementById("docResult");
const adminFeed = document.getElementById("adminFeed");

let identity = null;

bindWallet({
  pillEl: document.getElementById("walletPill"),
  connectBtn: document.getElementById("connectBtn"),
  onIdentity: (id) => {
    identity = id;
    const isStaff = id && (id.roleName === "PROFESSOR" || id.roleName === "ADMIN");
    roleBanner.classList.toggle("hidden", !!isStaff);
    if (id && !isStaff) {
      roleBanner.innerHTML = `Ton wallet (${shorten(id.address)}) n'a pas le rôle PROFESSOR. Ajoute ton adresse dans <code>EXTRA_PROFESSORS</code> (backend/.env) puis relance <code>pnpm dev</code> — ou demande à l'admin.`;
      roleBanner.classList.remove("hidden");
    }
    loadFeed();
  },
});

/* ─── Publish announcement ───────────────────────────────────── */
publishForm.addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const content = document.getElementById("content").value.trim();
  const category = document.getElementById("category").value;
  const targetGroup = document.getElementById("targetGroup").value;
  if (!content) return toast("Le contenu est vide.", "err");
  const btn = publishForm.querySelector("button");
  btn.disabled = true;
  btn.textContent = "Publication…";
  try {
    const res = await api.publishAnnouncement({ content, category, targetGroup });
    toast(
      `Annonce #${res.id} publiée on-chain${res.indexed ? " et indexée ✅" : " (RAG hors-ligne)"}`,
      "ok",
    );
    document.getElementById("content").value = "";
    loadFeed();
  } catch (e) {
    toast(`Échec : ${e.message}`, "err");
  } finally {
    btn.disabled = false;
    btn.textContent = "Publier on-chain";
  }
});

/* ─── Register document ──────────────────────────────────────── */
docForm.addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const file = document.getElementById("docFile").files[0];
  const targetGroup = document.getElementById("docGroup").value;
  if (!file) return toast("Choisis un fichier.", "err");
  const btn = docForm.querySelector("button");
  btn.disabled = true;
  btn.textContent = "Enregistrement…";
  try {
    const res = await api.uploadDocument(file, targetGroup);
    const aiNote = res.indexed
      ? "🤖 contenu lu et indexé pour l'assistant."
      : res.readable
        ? "⚠ contenu lisible mais non indexé (Ollama hors-ligne ?)."
        : "ℹ format non lisible par l'IA (seul le hash est ancré).";
    docResult.innerHTML = `
      <div class="verify-result ok">
        <strong>${escapeHtml(res.fileName)}</strong> enregistré on-chain (doc #${res.id}).<br />${aiNote}
        <div class="hash">${res.sha256}</div>
      </div>`;
    toast("Document ancré on-chain ✅", "ok");
    docForm.reset();
  } catch (e) {
    toast(`Échec : ${e.message}`, "err");
  } finally {
    btn.disabled = false;
    btn.textContent = "Enregistrer on-chain";
  }
});

/* ─── Announcements + acknowledgment tracker ─────────────────── */
async function loadFeed() {
  if (!identity) {
    adminFeed.innerHTML = `<div class="empty">Connecte ton wallet…</div>`;
    return;
  }
  adminFeed.innerHTML = `<div class="empty">Chargement…</div>`;
  try {
    const { announcements } = await api.getAnnouncements();
    if (!announcements.length) {
      adminFeed.innerHTML = `<div class="empty">Aucune annonce publiée.</div>`;
      return;
    }
    adminFeed.innerHTML = "";
    for (const a of announcements) adminFeed.appendChild(renderRow(a));
  } catch (e) {
    adminFeed.innerHTML = `<div class="empty">Erreur : ${escapeHtml(e.message)}</div>`;
  }
}

function renderRow(a) {
  const el = document.createElement("div");
  el.className = "announcement";
  el.innerHTML = `
    <div class="meta">
      <span class="tag cat">${escapeHtml(a.category)}</span>
      <span class="tag group">${escapeHtml(a.targetGroup)}</span>
      <span class="when">#${a.id} · ${formatDate(a.timestamp)}</span>
    </div>
    <div class="body">${escapeHtml(a.content ?? "(contenu non disponible)")}</div>
    <div class="actions">
      <button class="btn ghost small track" data-id="${a.id}">Voir les accusés</button>
    </div>
    <div class="tracker"></div>`;
  const tracker = el.querySelector(".tracker");
  el.querySelector(".track").addEventListener("click", () => loadAcks(a.id, tracker));
  return el;
}

async function loadAcks(id, container) {
  container.innerHTML = `<p class="typing">Chargement des accusés…</p>`;
  try {
    const { count, acknowledgers } = await api.getAcknowledgments(id);
    if (!count) {
      container.innerHTML = `<p class="empty">Personne n'a encore signé d'accusé.</p>`;
      return;
    }
    const rows = acknowledgers
      .map(
        (a) =>
          `<tr><td class="hash">${escapeHtml(a.student)}</td><td>${formatDate(a.timestamp)}</td></tr>`,
      )
      .join("");
    container.innerHTML = `
      <table style="margin-top:12px">
        <thead><tr><th>Étudiant (${count})</th><th>Lu le</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>`;
  } catch (e) {
    container.innerHTML = `<p class="empty">Erreur : ${escapeHtml(e.message)}</p>`;
  }
}
