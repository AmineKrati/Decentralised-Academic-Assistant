import express from "express";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

// Tiny static file server for the pure-HTML/CSS/JS frontend during development.
const __dirname = dirname(fileURLToPath(import.meta.url));
const frontendDir = join(__dirname, "..", "..", "frontend");

const app = express();
app.use(express.static(frontendDir));

const port = Number(process.env.FRONTEND_PORT ?? 5500);
app.listen(port, () => {
  console.log(`🌐 Frontend served at http://localhost:${port} (from ${frontendDir})`);
});
