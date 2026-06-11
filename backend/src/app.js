import express from "express";
import cors from "cors";
import { config } from "./config/index.js";
import { identity } from "./middleware/identity.js";
import { errorHandler } from "./middleware/errorHandler.js";
import metaRoutes from "./routes/meta.routes.js";
import announcementsRoutes from "./routes/announcements.routes.js";
import documentsRoutes from "./routes/documents.routes.js";
import acknowledgmentsRoutes from "./routes/acknowledgments.routes.js";
import chatRoutes from "./routes/chat.routes.js";

/** Builds and wires the Express application. */
export function createApp() {
  const app = express();

  app.use(cors({ origin: config.corsOrigins.length ? config.corsOrigins : true }));
  app.use(express.json({ limit: "1mb" }));

  // Resolve the caller's on-chain identity (role + group) from x-wallet-address.
  app.use(identity);

  app.use("/api", metaRoutes);
  app.use("/api", announcementsRoutes);
  app.use("/api", documentsRoutes);
  app.use("/api", acknowledgmentsRoutes);
  app.use("/api", chatRoutes);

  app.use(errorHandler);
  return app;
}
