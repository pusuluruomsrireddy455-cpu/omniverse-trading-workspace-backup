import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const defaultDbPath = path.join(rootDir, "dev.db");

const env = {
  ...process.env,
  HOST: process.env.HOST || "0.0.0.0",
  PORT: process.env.PORT || "3000",
  DATABASE_URL: process.env.DATABASE_URL || `file:${defaultDbPath}`,
  PAPER_TRADING_ONLY: "true",
};

const prismaSchema = path.join(rootDir, "packages/prisma/src/schema.prisma");
const prismaBinCandidates = [
  path.join(rootDir, "packages/prisma/node_modules/prisma/build/index.js"),
  path.join(rootDir, "node_modules/prisma/build/index.js"),
];
const prismaBin = prismaBinCandidates.find((p) => fs.existsSync(p));
if (!prismaBin) {
  throw new Error("Could not find prisma CLI binary in node_modules");
}
const standaloneBundle = path.join(rootDir, "app/dist/standalone.mjs");

// Ensure Prisma client & zod types are generated
const zodDir = path.join(rootDir, "packages/prisma/src/zod");
if (!fs.existsSync(zodDir)) {
  execFileSync(process.execPath, [prismaBin, "generate", "--schema", prismaSchema], {
    cwd: rootDir,
    env,
    stdio: "inherit",
  });
}

// Ensure SQLite migrations and initial admin user record exist
execFileSync(process.execPath, [prismaBin, "migrate", "deploy", "--schema", prismaSchema], {
  cwd: rootDir,
  env,
  stdio: "inherit",
});

// Restrict SQLite database file permissions to owner read/write only
if (fs.existsSync(defaultDbPath)) {
  try {
    fs.chmodSync(defaultDbPath, 0o600);
  } catch {
    // Ignore permission errors on read-only filesystems
  }
}

execFileSync(process.execPath, [path.join(rootDir, "packages/prisma/seed.mjs")], {
  cwd: rootDir,
  env,
  stdio: "inherit",
});

// Build standalone server bundle if not yet built
if (!fs.existsSync(standaloneBundle)) {
  execFileSync("npm", ["run", "build", "--workspace=opentrader"], {
    cwd: rootDir,
    env,
    stdio: "inherit",
  });
}

// Launch standalone server on 0.0.0.0:3000 (admin access fails closed if env password is missing/weak)
const child = spawn(process.execPath, [standaloneBundle], {
  cwd: path.join(rootDir, "app"),
  env,
  stdio: "inherit",
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => child.kill(signal));
}

child.on("exit", (code) => process.exit(code ?? 0));
