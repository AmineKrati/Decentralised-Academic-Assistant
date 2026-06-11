# Qui fait quoi — Claude Code vs Toi

Guide de répartition des tâches pour le projet **Assistant Académique Décentralisé**.

> **Règle simple :** Claude Code écrit le code, la config et la doc.
> **Toi**, tu fais tout ce qui touche au **monde réel** : comptes, extensions navigateur,
> secrets/clés, argent, matériel, et les décisions d'équipe.

---

## 🤖 Ce que CLAUDE CODE peut faire (code, config, doc)

### Smart contracts
- Écrire les 4 contrats Solidity (`RoleManager`, `AnnouncementLog`, `DocumentRegistry`, `AcknowledgmentLog`)
- Ajouter les commentaires NatSpec, events, modifiers, access control OpenZeppelin
- Écrire la suite de tests viem en TypeScript (cas ✅ et ❌)
- Écrire `hardhat.config.ts` et les scripts de déploiement Ignition

### Backend
- Scaffolder la structure du projet (dossiers, `package.json`, scripts)
- Écrire l'API Express (routes + services)
- Écrire le service blockchain (viem) qui lit/écrit sur les contrats
- Écrire le pipeline RAG (chunking, embeddings, retrieval, génération)
- Écrire le filtrage permission-aware (lecture du groupe depuis `RoleManager`)
- Écrire un `.env.example` (modèle SANS les vraies valeurs)

### Frontend
- Écrire les pages HTML/CSS/JS pur (interface étudiant + dashboard prof)
- Écrire le code de connexion MetaMask (`window.ethereum`, demande de signature)
- Écrire le vérificateur de document (drag & drop → SHA-256 → comparaison on-chain)

### Doc & outils
- Écrire le README (setup, architecture)
- Générer le diagramme d'architecture (Mermaid)
- Débugger, refactorer, expliquer le code
- Lancer les commandes (`compile`, `test`, `node`, déploiement) **si Claude Code a l'autorisation d'exécuter dans ton terminal**

---

## 🧑 Ce que TOI tu dois faire (monde réel, comptes, secrets, décisions)

### ⚙️ Mise en place de la machine (une fois)
- [ ] Installer **Node.js** (LTS) sur ta machine
- [ ] Installer le gestionnaire de paquets choisi (`npm` livré avec Node, ou `npm i -g pnpm`)
- [ ] (Bonus Besu) Installer **Docker Desktop**

### 🦊 Wallet & MetaMask — **100 % toi, jamais Claude**
- [ ] Installer l'extension **MetaMask** dans ton navigateur
- [ ] Créer un wallet et **sauvegarder la seed phrase** hors-ligne (jamais dans le repo, jamais à Claude)
- [ ] Ajouter le **réseau Hardhat local** dans MetaMask (RPC `http://127.0.0.1:8545`, chainId `31337`)
- [ ] **Importer un compte de test Hardhat** dans MetaMask (clés privées affichées par `npx hardhat node` — OK car réseau local jetable uniquement)
- [ ] Faire connecter le wallet à la DApp et **approuver/signer** les transactions dans le navigateur

> ⚠️ Claude Code ne peut PAS cliquer dans MetaMask ni signer une transaction à ta place.
> La signature = preuve d'identité, c'est l'action humaine du flux d'accusé de lecture.

### 🔑 Clés API & secrets — **toi**
- [ ] Obtenir une clé API LLM (Claude / OpenAI / ou lancer Ollama en local)
- [ ] Payer/gérer les éventuels coûts d'API
- [ ] Copier `.env.example` → `.env` et y coller les **vraies** clés
- [ ] **Ne jamais committer `.env`** (vérifier qu'il est dans `.gitignore`)

### 🧠 Décisions à prendre (Claude conseille, tu tranches)
- [ ] Quel LLM / provider RAG utiliser
- [ ] Quels groupes de cours modéliser (ex. `MF1`, `MF2`)
- [ ] Quelle stratégie de vector store (en mémoire vs base dédiée)
- [ ] Répartition des tâches entre les membres de l'équipe

### 👀 Validation & rendu — **toi**
- [ ] Vérifier dans le navigateur que tout marche (chat, feed, signature, vérif de doc)
- [ ] **Enregistrer la démo / vidéo** du walkthrough
- [ ] **Soumettre le projet** au prof
- [ ] Présentation orale si demandée

---

## 🤝 Tâches collaboratives (Claude propose, toi tu valides)

| Tâche | Claude | Toi |
|-------|--------|-----|
| Architecture du repo | Propose une structure | Approuves / ajustes |
| Choix techniques | Compare les options | Décides |
| Revue de code | Génère le code | Lis, comprends, valides |
| Debug | Diagnostique et corrige | Reproduis le bug, donnes le message d'erreur exact |
| Lancement des commandes | Peut exécuter si autorisé | Autorises et surveilles |

---

## 🔄 Déroulé typique (où sont les « passages de relais »)

1. **Toi** → installes Node + gestionnaire de paquets.
2. **Claude** → scaffolde le projet, écrit `RoleManager.sol` + tests.
3. **Claude** → lance `npx hardhat test` (ou **toi** si tu n'autorises pas l'exécution).
4. **Claude** → écrit les 3 autres contrats + tests + scripts de déploiement.
5. **Toi** → lances `npx hardhat node` (réseau local) dans un terminal dédié.
6. **Claude** → déploie via Ignition, écrit le backend + le service viem.
7. **Toi** → crées `.env` avec ta clé LLM ; installes MetaMask ; ajoutes le réseau local + importes un compte test.
8. **Claude** → écrit le frontend + la connexion MetaMask + le pipeline RAG.
9. **Toi** → ouvres la DApp, connectes le wallet, **signes** les transactions, testes le flux complet.
10. **Toi** → enregistres la démo, **Claude** → finalise le README + diagramme.
11. **Toi** → soumets.

---

## 🚫 Ce que Claude Code ne fera jamais à ta place

- Cliquer dans MetaMask ou signer une transaction
- Créer/détenir ta seed phrase ou tes clés privées
- Saisir tes vraies clés API (il écrit juste le `.env.example`)
- Installer des logiciels système / extensions navigateur
- Enregistrer la vidéo de démo ou soumettre le projet
- Prendre les décisions d'équipe à ta place

> Et côté sécurité : ne colle jamais une seed phrase ou une clé privée de **réseau réel** dans le chat.
> Les clés de test affichées par `npx hardhat node` sont publiques et jetables — celles-là, aucun risque.