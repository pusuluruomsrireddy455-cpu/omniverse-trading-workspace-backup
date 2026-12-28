import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Fastify from "fastify";
import fastifyCors from "@fastify/cors";
import fastifyStatic from "@fastify/static";
import { fastifyTRPCPlugin } from "@trpc/server/adapters/fastify";
import { appRouter } from "@opentrader/trpc";
import { adminAuth, createContext } from "./trpc.js";
import { registerOmniverseRoutes } from "./omniverse/routes.js";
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
  /(^|\/)(\.env.*|\.git|dev\.db|.*\.db(-wal|-shm|-journal)?|.*\.sqlite3?|.*\.pem|.*\.key|opentrader_data|omniverse-state\.json.*|opentrader-dev\.zip|docker-compose\.ya?ml|dockerfile|pro\.dockerfile|pass|package\.json|package-lock\.json|bun\.lock|tsconfig.*\.json|vitest\.config\.ts|.*\.(mov|mp4|mkv|avi|webm|ts|tsx|mjs|map))(\/|$|\?)/i;

const APPROVED_ASSET_EXT_PATTERN = /\.(png|jpe?g|webp|svg|ico)$/i;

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
    maxParamLength: 1000,
    bodyLimit: 256 * 1024, // 256 KiB explicit request size cap
  });
  const legacyStaticDir = path.resolve(__dirname, params.frontendDistPath);
  const omniverseUiDir = path.resolve(__dirname, "../omniverse-ui");
  const aiStudioAssetsDir = path.resolve(__dirname, "../../public/assets/aistudio");
  const hasOmniverseUi = fs.existsSync(path.join(omniverseUiDir, "index.html"));
  const primaryStaticDir = hasOmniverseUi ? omniverseUiDir : legacyStaticDir;
  const allowedOrigins = parseAllowedOrigins();

  // Block requests attempting path traversal, double-encoding bypass, unapproved asset types, or access to sensitive files
  fastify.addHook("onRequest", async (req, reply) => {
    const rawUrl = req.url || "";
    let decodedUrl = rawUrl;
    try {
      decodedUrl = decodeURIComponent(rawUrl);
      // Decode a second time to defeat double-encoded traversal (%252e%252e, %252f, etc.)
      if (decodedUrl.includes("%")) {
        const doubleDecoded = decodeURIComponent(decodedUrl);
        if (
          doubleDecoded.includes("..") ||
          doubleDecoded.includes("\\") ||
          doubleDecoded.includes("\0") ||
          BLOCKED_PATH_PATTERN.test(doubleDecoded)
        ) {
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
      BLOCKED_PATH_PATTERN.test(decodedUrl)
    ) {
      return reply.status(403).send({ error: "Forbidden" });
    }

    // Restrict /assets/aistudio/ strictly to explicitly approved static image extensions
    const urlPath = decodedUrl.split("?")[0] || "";
    if (urlPath.startsWith("/assets/aistudio/") && !APPROVED_ASSET_EXT_PATTERN.test(urlPath)) {
      return reply.status(403).send({ error: "Forbidden" });
    }
  });

  // Add defensive iframe-compatible security headers to all responses
  fastify.addHook("onSend", async (req, reply, payload) => {
    reply.header("X-Content-Type-Options", "nosniff");
    reply.header("Referrer-Policy", "strict-origin-when-cross-origin");
    reply.header("X-DNS-Prefetch-Control", "off");
    reply.header("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
    if (req.url.startsWith("/api/")) {
      reply.header("Cache-Control", "no-store");
    }
    return payload;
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

  // Register Omniverse 8-engine REST API routes
  registerOmniverseRoutes(fastify, adminAuth);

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
        getOmniverseRegistry().persistNow();
      } catch {
        // Best-effort flush on shutdown
      }
      await fastify.close();
    },
  };
};
