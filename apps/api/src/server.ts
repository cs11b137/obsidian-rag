import path from "node:path";
import dotenv from "dotenv";
import Fastify from "fastify";
import cors from "@fastify/cors";
import {
  PostChatBodySchema,
  PostConfigBodySchema,
  PostIndexResponseSchema,
  PostSearchBodySchema
} from "@obsidian-rag/shared";
import { ensureDataDir, readConfig, writeConfig } from "./services/config.js";
import { getRepoRoot } from "./services/paths.js";
import { indexVaultIncremental } from "./services/indexer.js";
import { chatWithVault } from "./services/qa.js";
import { searchVault } from "./services/search.js";

dotenv.config({ path: path.join(getRepoRoot(), ".env") });

const app = Fastify({ logger: true });

await app.register(cors, {
  origin: true
});

app.get("/api/health", async () => ({ ok: true }));

app.get("/api/config", async () => {
  await ensureDataDir();
  const config = await readConfig();
  return { vaultPath: config?.vaultPath ?? "" };
});

app.post("/api/config", async (req, reply) => {
  const body = PostConfigBodySchema.safeParse(req.body);
  if (!body.success) {
    return reply.code(400).send({ error: body.error.flatten() });
  }
  await ensureDataDir();
  await writeConfig(body.data);
  return { ok: true };
});

app.post("/api/index", async (_req, reply) => {
  await ensureDataDir();
  const config = await readConfig();
  if (!config?.vaultPath) {
    return reply.code(400).send({
      error: "vaultPath not configured. POST /api/config first."
    });
  }
  const result = await indexVaultIncremental({ vaultPath: config.vaultPath });
  const parsed = PostIndexResponseSchema.safeParse(result);
  if (!parsed.success) {
    app.log.error(parsed.error);
  }
  return result;
});

app.post("/api/search", async (req, reply) => {
  const body = PostSearchBodySchema.safeParse(req.body);
  if (!body.success) {
    return reply.code(400).send({ error: body.error.flatten() });
  }
  await ensureDataDir();
  const config = await readConfig();
  if (!config?.vaultPath) {
    return reply.code(400).send({
      error: "vaultPath not configured. POST /api/config first."
    });
  }
  return await searchVault({ vaultPath: config.vaultPath, ...body.data });
});

app.post("/api/chat", async (req, reply) => {
  const body = PostChatBodySchema.safeParse(req.body);
  if (!body.success) {
    return reply.code(400).send({ error: body.error.flatten() });
  }
  await ensureDataDir();
  const config = await readConfig();
  if (!config?.vaultPath) {
    return reply.code(400).send({
      error: "vaultPath not configured. POST /api/config first."
    });
  }
  return await chatWithVault({ vaultPath: config.vaultPath, ...body.data });
});

app.setErrorHandler(async (err, _req, reply) => {
  app.log.error(err);
  return reply.code(500).send({ error: err.message ?? "Internal error" });
});

const port = Number(process.env.PORT ?? 8787);
const host = process.env.HOST ?? "127.0.0.1";
await app.listen({ port, host });

app.log.info(`API listening on http://${host}:${port}`);
