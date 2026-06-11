# Assistant Académique Décentralisé — Résumé du projet

> Projet de fin de cours Blockchain (Mehdi Tmimi). Couvre les 3 parties du cours.
> Objectif : une plateforme de communication académique **immuable** et **intelligente** combinant
> smart contracts (blockchain), un agent IA (RAG) et un backend Node.js.

---

## 1. Le problème (logique métier de fond)

Dans une université, la communication prof ↔ étudiants est éparpillée (email, WhatsApp, plateformes, oral). Deux problèmes en découlent :

- **Fragmentation de l'information** : les étudiants ne savent pas où trouver l'info et reposent sans cesse les mêmes questions (« cours aujourd'hui ? », « date de l'exam ? »).
- **Absence de preuve de confiance** : quand un étudiant dit « on ne m'a jamais prévenu », il n'existe aucune preuve irréfutable que l'annonce a été publiée ni qu'il l'a reçue. Un admin serveur pourrait modifier les logs après coup.

C'est **le problème de Scrooge (Module 3)** : un serveur centralisé contrôlé par une seule entité peut censurer, modifier ou supprimer des enregistrements. La blockchain le résout en rendant les enregistrements **immuables** et **vérifiables par toutes les parties** (prof, étudiant, administration) sans avoir à faire confiance à une seule.

**Principe central :** l'IA rend la blockchain *accessible*. La blockchain rend les données *fiables*. Node.js relie le tout. La blockchain est la **source de vérité** ; l'IA n'est qu'un facilitateur.

---

## 2. Les acteurs

| Acteur | Rôle | Actions |
|--------|------|---------|
| 👨‍🏫 **Professeur** | Publisher | Publier des annonces, uploader des documents, gérer les groupes |
| 👩‍🎓 **Étudiant** | Consumer | Poser des questions via chat, consulter les annonces, signer des accusés de lecture |
| 🏛️ **Admin** | Auditor | Vérifier les enregistrements on-chain, gérer les rôles, auditer les logs |

**Règle d'identité clé :** pas de login classique. L'utilisateur connecte son wallet **MetaMask**, et le backend lit son rôle + son groupe depuis le contrat `RoleManager`. **L'adresse du wallet EST l'identité** (cf. Module 2 : `clé publique = identité`).

---

## 3. La logique métier à implémenter (le cœur)

### 3.1 Smart contracts — 4 contrats Solidity

| # | Contrat | Logique métier |
|---|---------|----------------|
| C1 | **AnnouncementLog.sol** | Contrat central. Chaque annonce critique (date d'exam, deadline, changement d'horaire) est enregistrée on-chain avec : hash du contenu, catégorie, groupe cible, timestamp, adresse du publieur. |
| C2 | **DocumentRegistry.sol** | À l'upload d'un PDF/feuille d'exos, le backend calcule le **SHA-256** et le stocke on-chain. N'importe qui peut ensuite vérifier qu'un document n'a pas été modifié en recalculant le hash (= concept du *hash pointer*, Module 2). |
| C3 | **AcknowledgmentLog.sol** | Quand un étudiant consulte une annonce, il **signe une transaction** → preuve cryptographique horodatée qu'il a été informé. Résout définitivement le « je ne savais pas » (non-répudiation, M2/M3). |
| C4 | **RoleManager.sol** | Gère les rôles on-chain (`ADMIN`, `PROFESSOR`, `STUDENT`) et l'appartenance aux groupes (ex. `MF1`, `MF2`). Chaque wallet → un rôle + un groupe. Le backend l'utilise pour filtrer les annonces et appliquer les permissions. |

**Fonctions principales attendues :**

- `AnnouncementLog.publish()` — réservé au `PROFESSOR_ROLE`, émet un event `AnnouncementPublished` (champs indexés).
- `AnnouncementLog.verify()` — ouvert à tous, compare un hash fourni avec l'enregistrement on-chain.
- `DocumentRegistry.register()` / `verifyDocument()` — stocke / compare hash, nom de fichier, groupe cible, timestamp.
- `AcknowledgmentLog.acknowledge()` — signature du wallet étudiant ; émet `Acknowledged(announcementId, student, timestamp)`.
- `RoleManager.assignRole()` / `assignGroup()` (admin only), `getRole()` / `getGroup()` (lecture backend).

**Patterns à utiliser :** OpenZeppelin `AccessControl` (M8), events & modifiers (M7), structs (M8).

### 3.2 Permissions « permission-aware » (point critique)

L'agent IA **doit respecter le contrôle d'accès**. Avant de répondre, le backend lit le groupe de l'étudiant depuis `RoleManager` et ne récupère **que** les annonces ciblant `"all"` ou le groupe spécifique de l'étudiant. Le system prompt inclut l'identité + le groupe de l'étudiant pour éviter toute fuite d'information.

### 3.3 Pipeline RAG (l'agent IA)

1. **Index** : chaque annonce et document est découpé en chunks → embeddings vectoriels (vector DB ou store en mémoire).
2. **Query** : la question de l'étudiant est vectorisée, on récupère les K chunks les plus similaires (similarité cosinus).
3. **Generate** : contexte récupéré + question → API LLM → réponse contextualisée.

---

## 4. Le stack technique

| Techno | Usage | Module |
|--------|-------|--------|
| **Solidity 0.8+** | Smart contracts | M7, M8, M9 |
| **OpenZeppelin v5** | Access control & standards | M9 |
| **Hardhat v3** | Dev, test & déploiement (+ Ignition) | M10 |
| **viem** | Interaction blockchain + tests TypeScript | M11, M12 |
| **Node.js + Express** | Backend API (orchestrateur) | Prérequis |
| **LLM API + RAG** | Agent intelligent (Claude / OpenAI / Ollama) | Transversal |
| **MetaMask** | Connexion wallet = authentification | M12 |
| **HTML/CSS/JS pur** | Frontend, **sans framework** | M12 |

> Prérequis : Node.js + Express déjà maîtrisés (async/await, routing, middleware, npm).
> Hashing : built-in Node.js → `crypto.createHash('sha256').update(fileBuffer).digest('hex')`. Pas de lib externe.
> IA/RAG : laissé en auto-formation, n'importe quelle API LLM + prompt engineering perso.

### Architecture (vue d'ensemble)

```
INTERFACES :  Student UI (HTML/JS) · Professor UI (HTML/JS) · Bot Telegram (optionnel)
                                  │
BACKEND NODE.JS (Express)
   ├── AI Agent (RAG + LLM) ── Vector Store (embeddings)
   └── Blockchain Service (viem)
                                  │
BLOCKCHAIN (Hardhat Network / Besu)
   ├── AnnouncementLog      ├── RoleManager
   ├── DocumentRegistry     └── AcknowledgmentLog
```

### API REST

| Endpoint | Méthode | Qui | Description |
|----------|---------|-----|-------------|
| `/api/announcement` | POST | Prof | Publie une annonce → hash on-chain + index vector store |
| `/api/document` | POST | Prof | Upload doc → SHA-256 on-chain + indexation RAG |
| `/api/chat` | POST | Étudiant | Question → retrieval RAG → réponse LLM |
| `/api/announcements` | GET | Tous | Liste les annonces (filtrées par groupe) |
| `/api/acknowledge/:id` | POST | Étudiant | Signe l'accusé de lecture on-chain |
| `/api/verify/:id` | GET | Tous | Vérifie l'intégrité d'une annonce vs blockchain |

### Frontend (2 interfaces, HTML/CSS/JS pur + MetaMask)

- **Interface Étudiant** : chat conversationnel (`/api/chat`), feed d'annonces filtré par groupe, bouton « J'ai lu » → signe une TX via MetaMask, vérificateur de document (drag & drop → compare SHA-256 avec la blockchain).
- **Dashboard Professeur** : publicateur d'annonces (catégorie/groupe/contenu), uploader de documents avec enregistrement on-chain, tracker d'accusés (qui a lu quoi, quand), historique on-chain avec liens vers le block explorer.

---

## 5. Livrables & barème

### MVP requis (70 %)

1. **4 smart contracts** Solidity déployés et testés sur Hardhat local, avec OpenZeppelin AccessControl, fonctions documentées.
2. **Suite de tests** TypeScript avec viem (accès par rôle, flux publish/verify, flux acknowledge, edge cases).
3. **Backend Node.js** (Express) : endpoints annonces/documents/chat/vérification, intégration blockchain (viem) + IA (LLM).
4. **Agent IA RAG** : indexation, retrieval, génération, réponses filtrées par groupe.
5. **Frontend web** : chat étudiant + dashboard prof, MetaMask, signature on-chain, vérification de document.
6. **Documentation & démo** : README (setup), diagramme d'architecture, démo live ou vidéo.

### Barème de notation

| Critère | Poids | Ce qui compte |
|---------|-------|---------------|
| Smart Contracts | **25 %** | Qualité du code, bon usage d'OpenZeppelin, events bien conçus, access control correct |
| Contract Tests | **15 %** | Couverture des scénarios : publish, verify, acknowledge, rôles, edge cases |
| Node.js Backend | **20 %** | Architecture propre, API fonctionnelle, intégration blockchain + IA |
| AI Agent / RAG | **15 %** | Pertinence des réponses, conscience du contexte, filtrage par permission |
| Frontend DApp | **10 %** | UI fonctionnelle, MetaMask, vérification on-chain |
| Documentation & Démo | **10 %** | README, diagramme, reproductibilité, qualité démo |
| Code Quality | **5 %** | Code propre, nommage cohérent, aucun secret en dur, structure modulaire |

> ⚠️ Les contrats + tests + backend pèsent **60 %** de la note. C'est là qu'il faut mettre le plus d'effort en priorité.

### Tests obligatoires des contrats

Scénarios : publish en tant que prof ✅ / en tant qu'étudiant ❌ · verify hash correct ✅ / hash falsifié ❌ · acknowledge bon groupe ✅ / mauvais groupe ❌.

---

## 6. Extensions bonus (+5 pts chacune)

- 🐳 **Hyperledger Besu** : déploiement sur réseau privé QBFT 4 nœuds via Docker Compose (M17).
- 🤖 **Bot Telegram** : interface alternative utilisant le même backend.
- 🎙️ **Messages vocaux** : transcription Whisper → analyse → enregistrement on-chain si annonce.
- 📄 **Analyse PDF auto** : parse + extraction texte + chunking + indexation RAG.
- 📊 **Dashboard analytics** : taux d'accusés, temps de lecture moyen, engagement par groupe (Chart.js sur les event logs).
- 🔬 **Audit sécurité (Slither)** : analyse statique, documentation des findings, corrections (M13).

---

## 7. Ordre de travail conseillé

1. `RoleManager` (les autres en dépendent pour les permissions).
2. `AnnouncementLog` + `DocumentRegistry` + `AcknowledgmentLog`.
3. Tests viem complets (15 % faciles à sécuriser, dépendances directes des contrats).
4. Backend Express + service blockchain (viem) → endpoints sans IA d'abord.
5. Pipeline RAG + agent IA (avec filtrage par groupe).
6. Frontend (étudiant + prof) + MetaMask.
7. README + diagramme + démo.
8. Extensions bonus si le temps le permet.