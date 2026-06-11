// Shared UI helpers: toasts, formatting, and wiring the wallet pill in the topbar.
import * as wallet from "./wallet.js";
import { getMe } from "./api.js";

export function escapeHtml(str) {
  return String(str ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]),
  );
}

export function formatDate(tsSeconds) {
  if (!tsSeconds) return "";
  return new Date(tsSeconds * 1000).toLocaleString("fr-FR", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

let toastWrap;
export function toast(message, type = "info", ms = 4000) {
  if (!toastWrap) {
    toastWrap = document.createElement("div");
    toastWrap.className = "toast-wrap";
    document.body.appendChild(toastWrap);
  }
  const el = document.createElement("div");
  el.className = `toast ${type}`;
  el.textContent = message;
  toastWrap.appendChild(el);
  setTimeout(() => el.remove(), ms);
}

/**
 * Wires the connect button and wallet pill. Calls `onIdentity(identity|null)`
 * whenever the connection or account changes. `identity` is { address, roleName, group }.
 */
export function bindWallet({ pillEl, connectBtn, onIdentity }) {
  // "Wrong network" button — injected next to the pill, shown only when MetaMask
  // is connected but not on the local Hardhat chain. One click switches/adds it.
  const chainBtn = document.createElement("button");
  chainBtn.className = "btn small warn hidden";
  chainBtn.textContent = "⚠ Basculer sur Hardhat";
  chainBtn.addEventListener("click", async () => {
    try {
      await wallet.ensureChain(); // chainChanged → page reload
    } catch (e) {
      toast(e.message, "err");
    }
  });
  pillEl.parentElement?.appendChild(chainBtn);

  async function checkChain(account) {
    const wrong = !!account && !(await wallet.isOnLocalChain());
    chainBtn.classList.toggle("hidden", !wrong);
    if (wrong) toast("MetaMask n'est pas sur le réseau Hardhat Local (chainId 31337).", "err");
    return !wrong;
  }

  async function refresh(account) {
    await checkChain(account).catch(() => {});
    if (!account) {
      pillEl.classList.remove("connected");
      pillEl.innerHTML = `<span class="dot"></span> Non connecté`;
      connectBtn?.classList.remove("hidden");
      onIdentity?.(null);
      return;
    }
    pillEl.classList.add("connected");
    let identity = { address: account, roleName: "NONE", group: "" };
    try {
      const me = await getMe();
      if (me.identity) identity = me.identity;
    } catch {
      /* backend offline — still show the address */
    }
    const role = identity.roleName !== "NONE" ? identity.roleName : "—";
    const group = identity.group ? ` · ${identity.group}` : "";
    pillEl.innerHTML =
      `<span class="dot"></span> ${wallet.shorten(account)}` +
      `<span class="role-tag">${escapeHtml(role)}${escapeHtml(group)}</span>`;
    connectBtn?.classList.add("hidden");
    onIdentity?.(identity);
  }

  connectBtn?.addEventListener("click", async () => {
    try {
      await wallet.connect();
    } catch (e) {
      toast(e.message, "err");
    }
  });

  wallet.onAccountChange(refresh);
  wallet.restore();
}
