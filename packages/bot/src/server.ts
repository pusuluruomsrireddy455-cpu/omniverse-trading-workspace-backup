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
  /(^|\/)(\.env|\.git|dev\.db|.*\.db(-wal|-shm|-journal)?|.*\.sqlite3?|.*\.pem|.*\.key|opentrader_data|omniverse-state\.json|opentrader-dev\.zip|docker-compose\.ya?ml|pass|package\.json|bun\.lock|package-lock\.json|.*\.(mov|mp4|mkv|avi|webm))(\/|$|\?)/i;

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
  });
  const legacyStaticDir = path.resolve(__dirname, params.frontendDistPath);
  const omniverseUiDir = path.resolve(__dirname, "../omniverse-ui");
  const aiStudioAssetsDir = path.resolve(__dirname, "../../public/assets/aistudio");
  const hasOmniverseUi = fs.existsSync(path.join(omniverseUiDir, "index.html"));
  const primaryStaticDir = hasOmniverseUi ? omniverseUiDir : legacyStaticDir;
  const allowedOrigins = parseAllowedOrigins();

  // Block requests attempting path traversal, unapproved asset types, or access to sensitive files
  fastify.addHook("onRequest", async (req, reply) => {
    const rawUrl = req.url || "";
    let decodedUrl = rawUrl;
    try {
      decodedUrl = decodeURIComponent(rawUrl);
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

  // Add defensive security headers to all responses
  fastify.addHook("onSend", async (req, reply, payload) => {
    reply.header("X-Content-Type-Options", "nosniff");
    reply.header("Referrer-Policy", "strict-origin-when-cross-origin");
    if (req.url.startsWith("/api/")) {
      reply.header("Cache-Control", "no-store");
    }
    return payload;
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
