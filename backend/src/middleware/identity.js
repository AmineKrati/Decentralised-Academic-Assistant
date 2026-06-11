import { getIdentity } from "../services/blockchain/index.js";

/**
 * Resolves the caller's on-chain identity from the `x-wallet-address` header.
 * The wallet address IS the identity (no password login). Attaches `req.identity`
 * = { address, role, roleName, group } or null when no address is provided.
 *
 * Note: for read endpoints this is a soft identity used for group filtering. The
 * cryptographically secure actions (acknowledgments) are signed client-side with
 * the user's own wallet, so spoofing the header cannot forge a signature.
 */
export async function identity(req, _res, next) {
  const address = req.header("x-wallet-address");
  if (!address) {
    req.identity = null;
    return next();
  }
  try {
    req.identity = await getIdentity(address);
  } catch {
    req.identity = { address, role: 0, roleName: "NONE", group: "" };
  }
  next();
}

/** Guards an endpoint to PROFESSOR or ADMIN callers. */
export function requireProfessor(req, res, next) {
  const role = req.identity?.roleName;
  if (role !== "PROFESSOR" && role !== "ADMIN") {
    const who = req.identity?.address
      ? `Le wallet ${req.identity.address} a le rôle ${role ?? "NONE"}`
      : "Aucun wallet connecté";
    return res.status(403).json({
      error: `${who} — cette action exige le rôle PROFESSOR. Ajoute l'adresse dans EXTRA_PROFESSORS (backend/.env) puis relance le seed : pnpm --filter backend seed`,
    });
  }
  next();
}

/** Guards an endpoint to STUDENT callers. */
export function requireStudent(req, res, next) {
  if (req.identity?.roleName !== "STUDENT") {
    const who = req.identity?.address
      ? `Le wallet ${req.identity.address} a le rôle ${req.identity.roleName}`
      : "Aucun wallet connecté";
    return res.status(403).json({
      error: `${who} — cette action exige le rôle STUDENT. Ajoute l'adresse dans EXTRA_STUDENTS (backend/.env, format 0x...:MF1) puis relance le seed.`,
    });
  }
  next();
}
