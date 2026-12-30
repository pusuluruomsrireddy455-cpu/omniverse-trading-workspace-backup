import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Fastify from "fastify";
import fastifyCors from "@fastify/cors";
import fastifyStatic from "@fastify/static";
import { fastifyTRPCPlugin } from "@trpc/server/adapters/fastify";
import { appRouter } from "@opentrader/trpc";
import { adminAuth, createContext } from "./trpc.js";
import { parseCookieValue, SESSION_COOKIE_NAME } from "./auth.js";
import { registerOmniverseRoutes } from "./omniverse/routes.js";
import { registerEngineCommandRoutes } from "./omniverse/engine-command-routes.js";
import { registerOmniverseUpgradeRoutes } from "./omniverse/upgrade-routes.js";
import { registerBoardroomRoutes } from "./omniverse/boardroom/routes.js";
import { registerPipelineAndReportRoutes } from "./omniverse/pipeline-routes.js";
import { registerSchedulerAndAlertRoutes } from "./omniverse/scheduler-routes.js";
import { registerTradingModeRoutes } from "./omniverse/trading-mode/routes.js";
import { registerBrokerVaultRoutes } from "./omniverse/vault/routes.js";
import { registerIntegrationCentreRoutes } from "./omniverse/integrations/routes.js";
import { registerBoardroomLiveRoutes } from "./omniverse/boardroom/live-routes.js";
import { registerGlobalMarketRoutes } from "./omniverse/global/routes.js";
import { registerCopyStrategyRoutes } from "./omniverse/copy-strategy-routes.js";
import { registerOmniverseV1Routes } from "./omniverse/products/routes.js";
import { getCorrelationId } from "./omniverse/products/product-registry.js";
import { getHealthMonitor } from "./omniverse/ops/health-monitor.js";
import { getOpsLogger } from "./omniverse/ops/structured-logger.js";
import { loadAndValidateOpsConfig } from "./omniverse/ops/config.js";
import { getOmniverseRegistry } from "./omniverse/registry.js";

// Path to the current file
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export type CreateServerOptions = {
  frontendDistPath: string;
  port: number;
  host: string;
};

const BLOCKED_PATH_PATTERN =
  /(^|\/)(\.env.*|\.git|dev\.db|.*\.db(-wal|-shm|-journal)?|.*\.sqlite3?|.*\.pem|.*\.key|opentrader_data|omniverse-state\.json.*|opentrader-dev\.zip|backups|docs|dts|docker-compose\.ya?ml|dockerfile|pro\.dockerfile|pass|package\.json|package-lock\.json|bun\.lock|tsconfig.*\.json|vitest\.config\.ts|.*\.(mov|mp4|mkv|avi|webm|ts|tsx|mjs|map|bak|tmp|sql)|.*\.corrupt\..*)(\/|$|\?)/i;

const APPROVED_ASSET_EXT_PATTERN = /\.(png|jpe?g|webp|svg|ico)$/i;

const APPROVED_INTRO_VIDEO_PATH =
  "/assets/aistudio/authenticated_video_cdc1acbf690f93f2ab22d1e848e4cf3a0c7a65efe75156db304c36ca714de1bd_6011867d.mp4";

/**
 * Parse comma-separated ALLOWED_ORIGINS env var.
 * Empty list means same-origin only (no cross-origin reflection).
 */
function parseAllowedOrigins(): string[] {
  const raw = process.env.ALLOWED_ORIGINS;
  if (!raw) return [];
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * Creates and configures a Fastify server instance with specified options.
 *
 * @param params - The options for creating the server.
 */
export const createServer = (params: CreateServerOptions) => {
  const fastify = Fastify({
    logger: false,
    trustProxy: true,
    routerOptions: {
      maxParamLength: 1000,
    },
    bodyLimit: 256 * 1024, // 256 KiB explicit request size cap
  });
  const legacyStaticDir = path.resolve(__dirname, params.frontendDistPath);
  const bundledOmniverseUiDir = path.resolve(__dirname, "../omniverse-ui");
  const workspaceOmniverseUiDir = path.resolve(__dirname, "../../../../app/omniverse-ui");
  const omniverseUiDir = fs.existsSync(path.join(bundledOmniverseUiDir, "index.html"))
    ? bundledOmniverseUiDir
    : workspaceOmniverseUiDir;
  const bundledAiStudioAssetsDir = path.resolve(__dirname, "../../public/assets/aistudio");
  const workspaceAiStudioAssetsDir = path.resolve(__dirname, "../../../public/assets/aistudio");
  const rootAiStudioAssetsDir = path.resolve(__dirname, "../../../../public/assets/aistudio");
  const aiStudioAssetsDir = [bundledAiStudioAssetsDir, workspaceAiStudioAssetsDir, rootAiStudioAssetsDir].find((dir) =>
    fs.existsSync(dir),
  ) ?? bundledAiStudioAssetsDir;
  const hasOmniverseUi = fs.existsSync(path.join(omniverseUiDir, "index.html"));
  const primaryStaticDir = hasOmniverseUi ? omniverseUiDir : legacyStaticDir;
  const allowedOrigins = parseAllowedOrigins();
  const opsConfig = loadAndValidateOpsConfig();
  const opsLogger = getOpsLogger();
  const healthMonitor = getHealthMonitor();
  const effectiveWarnings = adminAuth.enabled
    ? opsConfig.warnings.filter((w) => !w.includes("ADMIN_PASSWORD is not set"))
    : opsConfig.warnings;

  opsLogger.log({
    level: effectiveWarnings.length > 0 ? "WARN" : "INFO",
    category: "SYSTEM",
    event: "SERVER_BOOT_CONFIG",
    message: `Initialized Omniverse server config (paperTradingOnly=true, authConfigured=${adminAuth.enabled}, warnings=${effectiveWarnings.length}).`,
  });

  // Assign correlation IDs and block traversal, multi-encoding bypasses, unapproved assets, or sensitive paths
  fastify.addHook("onRequest", async (req, reply) => {
    const reqId = getCorrelationId(req);
    (req as { omniverseStartMs?: number; omniverseCorrelationId?: string }).omniverseStartMs = performance.now();
    (req as { omniverseStartMs?: number; omniverseCorrelationId?: string }).omniverseCorrelationId = reqId;
    reply.header("X-Correlation-Id", reqId);

    const rawUrl = req.url || "";
    const rawPathOnly = rawUrl.split("?")[0] || "";
    if (/%2f|%5c/i.test(rawPathOnly)) {
      return reply.status(403).send({ error: "Forbidden" });
    }

    const isApiRoute = rawPathOnly.startsWith("/api/");
    const isApprovedIntroVideo = (candidate: string) => (candidate.split("?")[0] || "") === APPROVED_INTRO_VIDEO_PATH;
    let decodedUrl = rawUrl;
    try {
      for (let pass = 0; pass < 4; pass += 1) {
        const next = decodeURIComponent(decodedUrl);
        if (
          next.includes("..") ||
          next.includes("\\") ||
          next.includes("\0") ||
          (!isApiRoute && !isApprovedIntroVideo(next) && BLOCKED_PATH_PATTERN.test(next))
        ) {
          return reply.status(403).send({ error: "Forbidden" });
        }
        if (next === decodedUrl) break;
        decodedUrl = next;
      }
      if (decodedUrl.includes("%")) {
        // Still encoded after 4 decoding rounds — reject defensively
        if (/%2e|%2f|%5c|%00/i.test(decodedUrl)) {
          return reply.status(403).send({ error: "Forbidden" });
        }
      }
    } catch {
      return reply.status(400).send({ error: "Bad Request" });
    }

    if (
      decodedUrl.includes("..") ||
      decodedUrl.includes("\\") ||
      decodedUrl.includes("\0") ||
      (!isApiRoute && !isApprovedIntroVideo(decodedUrl) && BLOCKED_PATH_PATTERN.test(decodedUrl))
    ) {
      return reply.status(403).send({ error: "Forbidden" });
    }

    // Restrict /assets/aistudio/ strictly to explicitly approved static image extensions + the single official intro video
    const urlPath = decodedUrl.split("?")[0] || "";
    if (
      urlPath.startsWith("/assets/aistudio/") &&
      !APPROVED_ASSET_EXT_PATTERN.test(urlPath) &&
      urlPath !== APPROVED_INTRO_VIDEO_PATH
    ) {
      return reply.status(403).send({ error: "Forbidden" });
    }

    // CSRF defense-in-depth for cookie-authenticated mutating API routes when SameSite=None is used in HTTPS iframes
    const method = req.method.toUpperCase();
    if (isApiRoute && (method === "POST" || method === "PUT" || method === "PATCH" || method === "DELETE")) {
      const originHeader = Array.isArray(req.headers.origin) ? req.headers.origin[0] : req.headers.origin;
      const hasSessionCookie = Boolean(parseCookieValue(req.headers.cookie, SESSION_COOKIE_NAME));
      if (hasSessionCookie && originHeader) {
        let originHost = "";
        try {
          originHost = new URL(originHeader).host.toLowerCase();
        } catch {
          return reply.status(403).send({ ok: false, code: "CSRF_ORIGIN_MISMATCH", error: "Invalid request origin." });
        }
        const fwdHostRaw = Array.isArray(req.headers["x-forwarded-host"])
          ? req.headers["x-forwarded-host"][0]
          : req.headers["x-forwarded-host"];
        const fwdHost = fwdHostRaw ? fwdHostRaw.split(",")[0].trim().toLowerCase() : "";
        const directHost = typeof req.headers.host === "string" ? req.headers.host.trim().toLowerCase() : "";
        const allowedByHost = (fwdHost && originHost === fwdHost) || (directHost && originHost === directHost);
        const allowedByCorsList = allowedOrigins.includes(originHeader);
        if (!allowedByHost && !allowedByCorsList) {
          return reply.status(403).send({
            ok: false,
            code: "CSRF_ORIGIN_MISMATCH",
            error: "Cross-origin state-changing request rejected.",
          });
        }
      }
    }
  });

  fastify.addHook("onSend", async (req, reply, payload) => {
    reply.header("X-Content-Type-Options", "nosniff");
    reply.header("Referrer-Policy", "strict-origin-when-cross-origin");
    reply.header("X-DNS-Prefetch-Control", "off");
    // API responses keep the strict deny policy. HTML documents may request camera / microphone /
    // display capture for the SAME ORIGIN only (Boardroom Live) — browsers still prompt the user.
    reply.header(
      "Permissions-Policy",
      req.url.startsWith("/api/")
        ? "camera=(), microphone=(), geolocation=()"
        : "camera=(self), microphone=(self), display-capture=(self), speaker-selection=(self), geolocation=()",
    );
    if (req.url.startsWith("/api/")) {
      reply.header("Cache-Control", "no-store");
    }
    return payload;
  });

  fastify.addHook("onResponse", async (req, reply) => {
    if (!req.url.startsWith("/api/")) return;
    const meta = req as { omniverseStartMs?: number; omniverseCorrelationId?: string };
    const durationMs = meta.omniverseStartMs !== undefined ? performance.now() - meta.omniverseStartMs : 0;
    healthMonitor.recordHttpRequest(reply.statusCode, durationMs);
    if (reply.statusCode >= 500) {
      opsLogger.log({
        level: "ERROR",
        category: "API",
        correlationId: meta.omniverseCorrelationId,
        event: "HTTP_5XX",
        message: `${req.method} ${req.url.split("?")[0]} returned HTTP ${reply.statusCode}.`,
      });
    }
  });

  // Prevent leaking stack traces or sensitive runtime details in error responses
  fastify.setErrorHandler((err, _req, reply) => {
    const statusCode =
      typeof err === "object" && err !== null && "statusCode" in err && Number.isInteger(err.statusCode)
        ? Number(err.statusCode)
        : 500;
    if (statusCode === 413) {
      return reply.status(413).send({ ok: false, code: "PAYLOAD_TOO_LARGE", error: "Request body exceeds size limit." });
    }
    if (statusCode >= 400 && statusCode < 500) {
      return reply.status(statusCode).send({ ok: false, code: "BAD_REQUEST", error: "Malformed request." });
    }
    return reply.status(500).send({ ok: false, code: "INTERNAL_ERROR", error: "Internal server error." });
  });

  fastify.register(fastifyCors, {
    credentials: true,
    origin: (origin, cb) => {
      if (!origin) return cb(null, true);
      if (allowedOrigins.includes(origin)) return cb(null, true);
      return cb(null, false);
    },
  });

  // Official Omniverse brand assets (mounted read-only from /public/assets/aistudio)
  if (fs.existsSync(aiStudioAssetsDir)) {
    fastify.register(fastifyStatic, {
      root: aiStudioAssetsDir,
      prefix: "/assets/aistudio/",
      dotfiles: "deny",
      decorateReply: false,
    });
  }

  // Preserve original OpenTrader prebuilt frontend at /legacy/
  if (hasOmniverseUi && fs.existsSync(legacyStaticDir)) {
    fastify.register(fastifyStatic, {
      root: legacyStaticDir,
      prefix: "/legacy/",
      dotfiles: "deny",
      decorateReply: false,
    });
  }

  // Primary UI static serving (Omniverse Trading Terminal or fallback to OpenTrader)
  fastify.register(fastifyStatic, {
    root: primaryStaticDir,
    prefix: "/",
    dotfiles: "deny",
  });

  // Register Omniverse 8-engine REST API routes (backward-compatible)
  registerOmniverseRoutes(fastify, adminAuth);

  // Register Eight-Engine Command Centre master control, diagnostics & engine detail routes
  registerEngineCommandRoutes(fastify, adminAuth);

  // Register Indian Markets, Broker Connection Centre, INR Paper Portfolios & Paper Automation routes
  registerOmniverseUpgradeRoutes(fastify, adminAuth);

  // Register OMNIVERSE BOARDROOM (Intelligence & Governance Chamber) routes
  registerBoardroomRoutes(fastify, adminAuth);

  // Register coordinated 8-engine autonomous paper-trading pipeline & plain-English reports
  registerPipelineAndReportRoutes(fastify, adminAuth);

  // Register persistent 24/7 market-tracking scheduler & event-based alerts
  registerSchedulerAndAlertRoutes(fastify, adminAuth);

  // Register separated PAPER/LIVE trading-mode gate & Upstox readiness APIs
  registerTradingModeRoutes(fastify, adminAuth);

  // Register dedicated encrypted Broker API Vault routes
  registerBrokerVaultRoutes(fastify, adminAuth);

  // Register unified 5-category API Management Centre routes (AI, Market Data, Broker, News, Notification)
  registerIntegrationCentreRoutes(fastify, adminAuth);

  // Register WebRTC Boardroom Live signalling & conference routes
  registerBoardroomLiveRoutes(fastify, adminAuth);

  // Register Global Multi-Provider Market Intelligence, FX, Commodities & API Quota Monitor routes
  registerGlobalMarketRoutes(fastify, adminAuth);

  // Register Copy Strategy Centre (PAPER_SIGNAL_COPY_ONLY + OMNI GUARD enforced) routes
  registerCopyStrategyRoutes(fastify, adminAuth);

  // Register versioned Stage G fintech product APIs and Stage H operational APIs
  registerOmniverseV1Routes(fastify, adminAuth);

  // Preserve existing OpenTrader tRPC API
  fastify.register(fastifyTRPCPlugin, {
    prefix: "/api/trpc",
    trpcOptions: {
      router: appRouter,
      createContext,
    },
  });

  fastify.setNotFoundHandler((req, reply) => {
    if (req.url.startsWith("/api/")) {
      return reply.status(404).send({ error: "Not Found" });
    }
    if (req.method === "GET") {
      if (hasOmniverseUi && req.url.startsWith("/legacy")) {
        return reply.sendFile("index.html", legacyStaticDir);
      }
      return reply.sendFile("index.html", primaryStaticDir);
    }
    return reply.status(404).send({ error: "Not Found" });
  });

  return {
    app: fastify,
    server: fastify.server,
    listen: async () => {
      await fastify.listen({ port: params.port, host: params.host });
    },
    close: async () => {
      try {
        const reg = getOmniverseRegistry();
        reg.flushPersist();
        reg.dispose();
      } catch {
        // Best-effort flush and timer cleanup on shutdown
      }
      await fastify.close();
    },
  };
};
