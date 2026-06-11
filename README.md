# 🎓 Assistant Académique Décentralisé

Plateforme de communication académique **immuable** et **intelligente** : les annonces, documents et accusés de lecture sont enregistrés on-chain (preuve de confiance), et un agent IA RAG rend l'information accessible — tout en respectant les permissions par groupe.

> Projet de fin de cours Blockchain (Mehdi Tmimi). Voir [`docs/Resume-projet.md`](docs/Resume-projet.md) pour l'énoncé complet et [`docs/architecture.md`](docs/architecture.md) pour l'architecture détaillée.

## Stack

| Couche | Techno |
|--------|--------|
| Smart contracts | Solidity 0.8.28 · OpenZeppelin v5 · Hardhat v3 · viem |
| Backend | Node.js + Express (JavaScript ESM) · viem |
| Agent IA | Ollama (LLM + embeddings) · RAG · vector store en mémoire |
| Frontend | HTML / CSS / JS pur (sans framework) · MetaMask |

## Structure (monorepo pnpm)

```
contracts/   Smart contracts + tests viem + déploiement Ignition
backend/     API Express + service blockchain (viem) + agent RAG
frontend/    Interface étudiant + dashboard prof (HTML/CSS/JS pur)
docs/        Énoncé, répartition des tâches, architecture
```

## Prérequis (à installer par toi)

- **Node.js ≥ 20.19** (recommandé : Node 22 LTS — requis par Hardhat v3)
- **pnpm ≥ 9** (`npm i -g pnpm`)
- **MetaMask** (extension navigateur)
- **Ollama** (LLM local) — peut tourner dans un conteneur Docker (port `11434`)
- (Bonus) **Docker Desktop** pour Hyperledger Besu

## Démarrage rapide

### 🚀 En une commande

```bash
pnpm install   # première fois seulement
pnpm dev       # lance TOUT : nœud + déploiement + seed + backend + frontend
```

`pnpm dev` (script [`scripts/dev-all.mjs`](scripts/dev-all.mjs)) démarre le nœud Hardhat,
redéploie les contrats (adresses déterministes = celles du `.env`), attribue les rôles de
démo, lance le backend (:3000) et le frontend (:5500), puis ouvre le navigateur.
**Ctrl+C arrête tout.** Si Ollama est éteint, tout marche sauf le chat IA (un warning l'indique).

### 🔧 Ou étape par étape

```bash
# 1. Installer les dépendances (monorepo)
pnpm install

# 2. Compiler + tester les contrats
pnpm contracts:compile
pnpm contracts:test

# 3. Lancer le nœud local (terminal dédié)
pnpm contracts:node

# 4. Déployer les contrats sur le nœud local (autre terminal)
pnpm contracts:deploy
#    → copier les 4 adresses affichées dans backend/.env

# 5. Configurer le backend
cp backend/.env.example backend/.env   # puis remplir adresses + BACKEND_PRIVATE_KEY

# 6. Attribuer les rôles de démo (prof + étudiants MF1/MF2)
pnpm --filter backend seed

# 7. Lancer le backend (port 3000)
pnpm backend:dev

# 8. Servir le frontend (autre terminal, port 5500)
pnpm frontend:serve
```

Puis ouvre **http://localhost:5500** et connecte MetaMask.

### Comptes de test (MetaMask)

Importe ces clés Hardhat (publiques, **réseau local jetable uniquement**) dans MetaMask, et ajoute le réseau local (RPC `http://127.0.0.1:8545`, chainId `31337`) :

| Rôle | Compte Hardhat | Adresse |
|------|----------------|---------|
| 👨‍🏫 Professeur | #1 | `0x7099…79C8` |
| 👩‍🎓 Étudiant (MF1) | #2 | `0x3C44…93BC` |
| 👩‍🎓 Étudiant (MF2) | #3 | `0x90F7…b906` |

> Connecte-toi en **#1** pour publier (dashboard prof), en **#2/#3** pour discuter avec l'assistant et signer un accusé de lecture. Le filtrage par groupe garantit qu'un étudiant MF2 ne voit pas les annonces MF1.

#### Utiliser tes propres wallets MetaMask

Ajoute tes adresses dans `backend/.env`, puis relance `pnpm dev` (ou juste `pnpm --filter backend seed`) :

```bash
EXTRA_PROFESSORS=0xTonAdresse1
EXTRA_STUDENTS=0xTonAdresse2:MF1,0xTonAdresse3:MF2
```

Le seed leur attribue le rôle on-chain **et** envoie 100 ETH de test (nécessaires pour signer).

> ⚠️ **« Nonce too high » après une relance du nœud** : la blockchain locale repart de zéro
> mais MetaMask garde l'ancien compteur. C'est une protection de MetaMask, **aucune dApp ne
> peut le réinitialiser à ta place** — fais : MetaMask → Paramètres → Avancé →
> « Effacer les données de l'onglet activité » (sur le compte qui signe). La dApp détecte
> cette erreur et te ré-affiche la marche à suivre. De même, si tu es sur le mauvais réseau,
> un bouton « ⚠ Basculer sur Hardhat » apparaît dans la barre du haut.

### Agent IA (Ollama)

```bash
# Ollama dans Docker (port 11434) + modèles
docker run -d -v ollama:/root/.ollama -p 11434:11434 --name ollama ollama/ollama
docker exec -it ollama ollama pull llama3.2          # ou llama3.1 (plus gros)
docker exec -it ollama ollama pull nomic-embed-text  # embeddings (obligatoire pour le RAG)
```

> Si un conteneur Ollama tourne déjà sur le port `11434` (autre projet), il suffit de le réutiliser :
> `docker exec -it <nom-du-conteneur> ollama pull nomic-embed-text`, puis aligner
> `OLLAMA_CHAT_MODEL` dans `backend/.env` sur un modèle déjà présent (`docker exec <nom> ollama list`).

Sans Ollama, tout fonctionne **sauf** la réponse du chat (`/api/chat`) ; la publication continue (l'indexation RAG est best-effort).

**📄 Analyse de documents (bonus)** : à l'upload d'un document, le backend extrait le texte
(**PDF** via `pdf-parse`, **HTML**, **txt/md/csv/json**) et l'indexe dans le vector store —
l'assistant peut donc répondre à des questions sur le contenu des documents, toujours filtré
par groupe. Les formats illisibles (images, zip…) sont quand même ancrés on-chain (hash).

### Tests

```bash
pnpm contracts:test                 # 31 tests unitaires (viem)
pnpm --filter backend test:smoke    # 17 tests d'intégration e2e (nœud + backend requis)
```

> ⚠️ Les secrets (`.env`, clés privées de réseau réel, seed phrase) ne doivent **jamais** être commités. Seules les clés de test Hardhat (publiques, jetables) sont acceptables en local.

## Documentation

- [Énoncé du projet](docs/Resume-projet.md)
- [Répartition des tâches (Claude vs toi)](docs/taches_repartition.md)
- [Architecture & diagramme](docs/architecture.md)
