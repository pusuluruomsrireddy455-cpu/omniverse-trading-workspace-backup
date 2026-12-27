import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "../..");
const defaultDbPath = path.join(rootDir, "dev.db");

if (!process.env.DATABASE_URL) {
  process.env.DATABASE_URL = `file:${defaultDbPath}`;
}

if (fs.existsSync(defaultDbPath)) {
  try {
    fs.chmodSync(defaultDbPath, 0o600);
  } catch {
    // Ignore permission errors on read-only filesystems
  }
}

// Enforce paper-trading-only mode across the runtime
process.env.PAPER_TRADING_ONLY = "true";

const { App } = await import("@opentrader/bot");

const app = await App.create({
  server: {
    frontendDistPath: "../frontend",
    host: process.env.HOST || "0.0.0.0",
    port: Number(process.env.PORT) || 3000,
  },
});

async function shutdown() {
  await app.shutdown();
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
