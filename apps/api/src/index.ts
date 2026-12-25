import { dirname, isAbsolute, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { HealthResponseSchema } from "@xmr-bot/protocol";
import Fastify from "fastify";
import { openDatabase } from "./db/open.js";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const sqlitePathEnv = process.env.SQLITE_PATH ?? "./data/bot.sqlite";
const sqlitePath = isAbsolute(sqlitePathEnv)
  ? sqlitePathEnv
  : resolve(repoRoot, sqlitePathEnv);
const host = process.env.API_HOST ?? "127.0.0.1";
const port = Number(process.env.API_PORT ?? "8787");

const db = openDatabase(sqlitePath);
const app = Fastify({ logger: true });

app.get("/health", async () =>
  HealthResponseSchema.parse({ ok: true, service: "xmr-bot-api" }),
);

const shutdown = async (): Promise<void> => {
  await app.close();
  db.close();
};

process.on("SIGINT", () => {
  void shutdown();
});
process.on("SIGTERM", () => {
  void shutdown();
});

await app.listen({ host, port });
