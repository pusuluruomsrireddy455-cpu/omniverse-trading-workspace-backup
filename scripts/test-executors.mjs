import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const appDbPath = path.resolve(rootDir, "dev.db");
const tmpDbPath = path.join(os.tmpdir(), `omniverse-exec-test-${process.pid}-${Date.now()}.db`);

if (path.resolve(tmpDbPath) === appDbPath) {
  throw new Error("Refusing to run executor tests against dev.db");
}

const prismaSchema = path.join(rootDir, "packages/prisma/src/schema.prisma");
const prismaBinCandidates = [
  path.join(rootDir, "packages/prisma/node_modules/prisma/build/index.js"),
  path.join(rootDir, "node_modules/prisma/build/index.js"),
];
const prismaBin = prismaBinCandidates.find((p) => fs.existsSync(p));
if (!prismaBin) {
  throw new Error("Could not find prisma CLI binary in node_modules");
}

const env = {
  ...process.env,
  DATABASE_URL: `file:${tmpDbPath}`,
  PAPER_TRADING_ONLY: "true",
};

const cleanup = () => {
  for (const suffix of ["", "-journal", "-wal", "-shm"]) {
    try {
      fs.rmSync(`${tmpDbPath}${suffix}`, { force: true });
    } catch {
      // Best-effort cleanup
    }
  }
};

try {
  // 1. Deploy migrations to isolated temporary SQLite database
  execFileSync(process.execPath, [prismaBin, "migrate", "deploy", "--schema", prismaSchema], {
    cwd: rootDir,
    env,
    stdio: "inherit",
  });

  // 2. Seed strictly minimal paper-only test fixture (never real keys, never touches dev.db)
  process.env.DATABASE_URL = env.DATABASE_URL;
  process.env.PAPER_TRADING_ONLY = "true";
  const req = createRequire(path.join(rootDir, "packages/prisma/package.json"));
  const { PrismaClient } = req("@prisma/client");
  const prisma = new PrismaClient({
    datasources: { sqlite: { url: env.DATABASE_URL } },
  });

  try {
    const user = await prisma.user.create({
      data: {
        email: "executor-test@local.invalid",
        displayName: "Isolated Test User",
        role: "User",
      },
    });
    await prisma.exchangeAccount.create({
      data: {
        name: "Isolated Paper Test Account",
        label: "TEST",
        exchangeCode: "BINANCE",
        apiKey: "paper-test-placeholder-key",
        secretKey: "paper-test-placeholder-secret",
        isDemoAccount: true,
        isPaperAccount: true,
        ownerId: user.id,
      },
    });
  } finally {
    await prisma.$disconnect();
  }

  // 3. Execute legacy executor test suites against isolated temp DB only
  const vitestBin = path.join(rootDir, "node_modules/vitest/vitest.mjs");
  execFileSync(
    process.execPath,
    [
      vitestBin,
      "run",
      "packages/bot/src/processing/executors/order/order-executor.test.ts",
      "packages/bot/src/processing/executors/trade/trade-executor.test.ts",
    ],
    {
      cwd: rootDir,
      env,
      stdio: "inherit",
    },
  );
} finally {
  cleanup();
}
