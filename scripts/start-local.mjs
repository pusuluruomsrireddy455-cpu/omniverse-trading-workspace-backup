import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

const MIN_NODE_MAJOR = 20;
const nodeMajor = Number(process.versions.node.split(".")[0]);
if (!Number.isFinite(nodeMajor) || nodeMajor < MIN_NODE_MAJOR) {
  console.error(`[start:local] Node.js >= ${MIN_NODE_MAJOR} is required (found v${process.versions.node}).`);
  process.exit(1);
}

// Force safe local paper-only defaults (never enable live trading)
const dataDir = path.resolve(process.env.OMNIVERSE_DATA_DIR || path.join(rootDir, "opentrader_data"));
const backupDir = path.resolve(process.env.OMNIVERSE_BACKUP_DIR || path.join(dataDir, "backups"));
const dbPath = path.join(dataDir, "dev.db");
const statePath = path.resolve(process.env.OMNIVERSE_STATE_PATH || path.join(dataDir, "omniverse-state.json"));
const host = process.env.HOST || "127.0.0.1";
const port = Number(process.env.PORT || "3000");

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  console.error(`[start:local] Invalid PORT: ${process.env.PORT}`);
  process.exit(1);
}

fs.mkdirSync(backupDir, { recursive: true });

if (process.env.PAPER_TRADING_ONLY && process.env.PAPER_TRADING_ONLY !== "true") {
  console.warn("[start:local] Overriding PAPER_TRADING_ONLY to true (live trading is permanently disabled).");
}

const env = {
  ...process.env,
  HOST: host,
  PORT: String(port),
  DATABASE_URL: process.env.DATABASE_URL || `file:${dbPath}`,
  OMNIVERSE_STATE_PATH: statePath,
  OMNIVERSE_BACKUP_DIR: backupDir,
  PAPER_TRADING_ONLY: "true",
};

const adminPw = (env.ADMIN_PASSWORD || "").trim();
if (adminPw.length < 12) {
  console.warn(
    "[start:local] NOTICE: ADMIN_PASSWORD is not set (or shorter than 12 chars). " +
      "The terminal will start in FAIL-CLOSED mode until you restart with a strong ADMIN_PASSWORD env var.",
  );
}

function isPortInUse(checkHost, checkPort) {
  return new Promise((resolve) => {
    const sock = net.createConnection({ host: checkHost === "0.0.0.0" ? "127.0.0.1" : checkHost, port: checkPort });
    const done = (inUse) => {
      sock.destroy();
      resolve(inUse);
    };
    sock.setTimeout(600);
    sock.once("connect", () => done(true));
    sock.once("timeout", () => done(false));
    sock.once("error", () => done(false));
  });
}

async function waitForUrl(url, timeoutMs = 30_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(2_500) });
      if (res.ok) return true;
    } catch {
      // Retry until ready
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  return false;
}

function openBrowser(url) {
  if (process.env.NO_OPEN === "1" || process.env.CI === "true") {
    console.log(`[start:local] Browser auto-open skipped (NO_OPEN=1 or CI=true). Open manually: ${url}`);
    return false;
  }
  const platform = process.platform;
  try {
    let cmd = "xdg-open";
    let args = [url];
    if (platform === "darwin") {
      cmd = "open";
    } else if (platform === "win32") {
      cmd = "cmd";
      args = ["/c", "start", "", url];
    }
    const opener = spawn(cmd, args, { stdio: "ignore", detached: true });
    opener.on("error", () => {
      console.log(`[start:local] Could not open a browser automatically (headless environment). Open manually: ${url}`);
    });
    opener.unref();
    return true;
  } catch {
    console.log(`[start:local] Could not open a browser automatically. Open manually: ${url}`);
    return false;
  }
}

async function main() {
  const publicHost = host === "0.0.0.0" ? "127.0.0.1" : host;
  const appUrl = `http://${publicHost}:${port}`;

  // Prevent duplicate server processes on the same port
  if (await isPortInUse(publicHost, port)) {
    console.error(
      `[start:local] Port ${port} is already in use at ${publicHost}. Stop the existing process or pass PORT=<other_port>.`,
    );
    process.exit(1);
  }

  const prismaSchema = path.join(rootDir, "packages/prisma/src/schema.prisma");
  const prismaBinCandidates = [
    path.join(rootDir, "packages/prisma/node_modules/prisma/build/index.js"),
    path.join(rootDir, "node_modules/prisma/build/index.js"),
  ];
  const prismaBin = prismaBinCandidates.find((p) => fs.existsSync(p));
  if (!prismaBin) {
    console.error("[start:local] Prisma CLI not found in node_modules. Run `npm install` first.");
    process.exit(1);
  }

  // Generate Prisma client if missing
  const zodDir = path.join(rootDir, "packages/prisma/src/zod");
  if (!fs.existsSync(zodDir)) {
    console.log("[start:local] Generating Prisma client…");
    execFileSync(process.execPath, [prismaBin, "generate", "--schema", prismaSchema], {
      cwd: rootDir,
      env,
      stdio: "inherit",
    });
  }

  // Run repeatable migrations and seed
  console.log(`[start:local] Applying SQLite migrations (${env.DATABASE_URL})…`);
  execFileSync(process.execPath, [prismaBin, "migrate", "deploy", "--schema", prismaSchema], {
    cwd: rootDir,
    env,
    stdio: "inherit",
  });

  if (fs.existsSync(dbPath)) {
    try {
      fs.chmodSync(dbPath, 0o600);
    } catch {
      // Ignore on filesystems that don't support POSIX chmod
    }
  }

  execFileSync(process.execPath, [path.join(rootDir, "packages/prisma/seed.mjs")], {
    cwd: rootDir,
    env,
    stdio: "inherit",
  });

  // Build standalone bundle if missing
  const standaloneBundle = path.join(rootDir, "app/dist/standalone.mjs");
  if (!fs.existsSync(standaloneBundle)) {
    console.log("[start:local] Building OMNIVERSE TRADING bundle…");
    execFileSync("npm", ["run", "build", "--workspace=opentrader"], {
      cwd: rootDir,
      env,
      stdio: "inherit",
    });
  }

  console.log(`[start:local] Starting backend + frontend on ${appUrl} (PAPER_TRADING_ONLY=true)…`);
  const child = spawn(process.execPath, [standaloneBundle], {
    cwd: path.join(rootDir, "app"),
    env,
    stdio: "inherit",
  });

  let shuttingDown = false;
  const shutdown = (signal) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`\n[start:local] Received ${signal}. Stopping server cleanly…`);
    child.kill(signal);
    const forceTimer = setTimeout(() => {
      try {
        child.kill("SIGKILL");
      } catch {
        // already exited
      }
      process.exit(0);
    }, 5_000);
    forceTimer.unref();
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
  child.on("exit", (code) => process.exit(code ?? 0));

  const apiOk = await waitForUrl(`${appUrl}/api/omniverse/health`);
  const uiOk = await waitForUrl(`${appUrl}/`);

  if (!apiOk || !uiOk) {
    console.error(`[start:local] Readiness check failed (api=${apiOk}, ui=${uiOk}). Check logs above.`);
    shutdown("SIGTERM");
    return;
  }

  console.log("================================================================");
  console.log(` OMNIVERSE TRADING is READY at: ${appUrl}`);
  console.log(" PAPER_TRADING_ONLY = true (virtual money only)");
  console.log(` Database : ${env.DATABASE_URL}`);
  console.log(` State    : ${env.OMNIVERSE_STATE_PATH}`);
  console.log("----------------------------------------------------------------");
  console.log(" Note for iPhone users: `127.0.0.1` / `localhost` only works on");
  console.log(" the SAME computer running this server. To access from your");
  console.log(" iPhone away from home, deploy to an always-on HTTPS host");
  console.log(" (see docs/HOSTING_24_7_GUIDE.md).");
  console.log("================================================================");

  openBrowser(appUrl);
}

main().catch((err) => {
  console.error("[start:local] Fatal error:", err);
  process.exit(1);
});
