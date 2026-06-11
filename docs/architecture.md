# Architecture — Assistant Académique Décentralisé

## Vue d'ensemble

```mermaid
flowchart TB
    subgraph FE["Frontend — HTML/CSS/JS pur (sans framework)"]
        SUI["Interface Étudiant<br/>chat · feed · vérif doc · bouton 'J'ai lu'"]
        PUI["Dashboard Professeur<br/>publier · upload · tracker accusés"]
        MM["MetaMask<br/>(window.ethereum)"]
    end

    subgraph BE["Backend Node.js / Express (orchestrateur)"]
        API["API REST"]
        IDM["Middleware identité<br/>(lit rôle+groupe via RoleManager)"]
        subgraph AI["Agent IA (RAG)"]
            EMB["Embeddings (Ollama)"]
            VS["Vector Store en mémoire<br/>(cosine similarity)"]
            LLM["LLM (Ollama)"]
        end
        BC["Blockchain Service (viem)"]
        HASH["SHA-256 (node:crypto)"]
    end

    subgraph CHAIN["Blockchain — Hardhat local (chainId 31337)"]
        RM["RoleManager.sol"]
        AL["AnnouncementLog.sol"]
        DR["DocumentRegistry.sol"]
        AK["AcknowledgmentLog.sol"]
    end

    OL["Ollama<br/>(conteneur Docker, port 11434)"]

    SUI & PUI --> API
    SUI & PUI -.signe TX.-> MM
    MM -.->|écrit directement| CHAIN
    API --> IDM
    IDM --> BC
    API --> AI
    API --> HASH
    BC <-->|read/write| CHAIN
    EMB & LLM <-->|HTTP| OL
    AI --> VS
```

## Principe directeur

> **La blockchain est la source de vérité. L'IA n'est qu'un facilitateur.**
> L'IA rend la blockchain *accessible*, la blockchain rend les données *fiables*, Node.js relie le tout.

## Flux clés

### 1. Publication d'une annonce (Prof)
1. Le prof remplit le formulaire (catégorie, groupe cible, contenu) sur le dashboard et appelle `POST /api/announcement`.
2. Le backend calcule le hash du contenu et **signe la TX `AnnouncementLog.publish()` côté serveur** avec sa clé `PROFESSOR_ROLE` → enregistrement on-chain (hash, groupe, timestamp, publieur). L'event `AnnouncementPublished` est émis.
3. Le backend conserve le texte en clair (store JSON) et l'indexe dans le vector store (chunk → embedding Ollama).

### 2. Question d'un étudiant (RAG permission-aware)
1. L'étudiant pose une question via `/api/chat` (wallet connecté).
2. Le middleware identité lit son **groupe** depuis `RoleManager`.
3. Le retrieval ne renvoie **que** les chunks d'annonces ciblant `"all"` ou le groupe de l'étudiant (pas de fuite inter-groupes).
4. Contexte filtré + question → LLM Ollama → réponse contextualisée.

### 3. Accusé de lecture (non-répudiation)
1. L'étudiant clique « J'ai lu » sur une annonce.
2. MetaMask signe `AcknowledgmentLog.acknowledge(announcementId)` → preuve cryptographique horodatée. Résout le « je ne savais pas ».

### 4. Vérification de document (hash pointer)
1. Le prof upload un PDF → le backend calcule le **SHA-256** (`node:crypto`) → `DocumentRegistry.register()`.
2. N'importe qui peut redéposer le fichier (drag & drop) → le frontend/backend recalcule le hash → `verifyDocument()` compare avec l'on-chain → intègre ✅ / altéré ❌.

## Modèle de signature (qui signe quoi)

Deux types d'écriture, deux signataires :

- **Actions du prof — signées côté serveur.** `publish()` (annonces) et `register()` (documents) sont signées par le backend avec `BACKEND_PRIVATE_KEY` (un compte de test détenant `PROFESSOR_ROLE`). Cela donne une API REST simple (`POST /api/announcement`, `POST /api/document`) qui ancre le hash on-chain **et** indexe le contenu pour le RAG en un seul appel. L'immuabilité et l'horodatage sont préservés.
- **Accusé de lecture étudiant — signé côté client (MetaMask).** `acknowledge()` est la **seule** écriture qui engage l'identité personnelle de l'utilisateur : la signature du wallet de l'étudiant EST la preuve cryptographique de réception (clé publique = identité, M2 ; non-répudiation, M3). Le backend ne signe jamais à la place de l'étudiant : `POST /api/acknowledge/:id` renvoie la transaction **non signée** (`{ to, data }`) que MetaMask fait signer à l'étudiant.

Le backend ne détient donc jamais la clé d'un étudiant ; il ne possède qu'une clé de test « professeur » jetable, jamais une clé de réseau réel.

## Arborescence du dépôt

```
Academic-Assistant/
├── contracts/                 # Workspace Hardhat v3 (Solidity + tests viem)
│   ├── contracts/             # RoleManager, AnnouncementLog, DocumentRegistry, AcknowledgmentLog
│   ├── test/                  # Suite de tests TypeScript (viem)
│   ├── ignition/modules/      # Modules de déploiement Ignition
│   ├── scripts/export-abi.js  # Exporte les ABIs vers backend/ + frontend/
│   └── hardhat.config.ts
├── backend/                   # Workspace Express (JavaScript ESM)
│   ├── src/
│   │   ├── config/            # Chargement .env + adresses contrats
│   │   ├── routes/            # /api/announcement, /document, /chat, /announcements, /acknowledge, /verify
│   │   ├── controllers/       # Logique des handlers
│   │   ├── services/
│   │   │   ├── blockchain/    # Client viem + wrappers de contrats
│   │   │   └── ai/            # embeddings · vectorStore · rag · llm (Ollama)
│   │   ├── middleware/        # identité (rôle/groupe), gestion d'erreurs
│   │   └── utils/             # hash SHA-256, helpers
│   ├── abi/                   # ABIs générés (git-ignorés sauf besoin)
│   └── .env.example
├── frontend/                  # HTML/CSS/JS pur (sans framework)
│   ├── student/               # Interface étudiant (chat, feed, vérif doc)
│   ├── professor/             # Dashboard prof (publier, upload, tracker)
│   ├── shared/                # wallet.js (MetaMask), api.js, ABIs
│   └── css/
├── docs/                      # Doc projet + ce diagramme
└── (racine)                   # pnpm workspace, .gitignore, README
```

## Stack & alignement modules

| Couche | Techno | Modules |
|--------|--------|---------|
| Smart contracts | Solidity 0.8.28, OpenZeppelin v5 `AccessControl` | M7–M9 |
| Dev/test/déploiement | Hardhat v3 + Ignition + viem | M10–M11 |
| Backend | Node.js + Express (JS ESM), viem | Prérequis |
| Agent IA | Ollama (LLM + embeddings) + RAG maison, vector store en mémoire | Transversal |
| Frontend | HTML/CSS/JS pur + MetaMask | M12 |
| Hashing | `node:crypto` SHA-256 | M2 |
