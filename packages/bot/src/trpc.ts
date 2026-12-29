import { type CreateFastifyContextOptions } from "@trpc/server/adapters/fastify";
import { type Context } from "@opentrader/trpc";
import { logger } from "@opentrader/logger";
import { createAdminAuthenticator } from "./auth.js";

export const adminAuth = createAdminAuthenticator(process.env);

if (!adminAuth.enabled) {
  logger.warn(
    `Administrator access is DISABLED (fail-closed): ${adminAuth.reason} Set a strong ADMIN_PASSWORD (12+ chars) in the server environment to enable admin access.`,
  );
}

const adminCtx: { user: NonNullable<Context["user"]> } = {
  user: {
    id: 1,
    email: process.env.ADMIN_EMAIL || "admin@local",
    displayName: process.env.ADMIN_DISPLAY_NAME || "Administrator",
    role: "Admin" as const,
  },
};

// Created for each request; fails closed when admin auth is disabled or invalid.
export const createContext = ({ req }: CreateFastifyContextOptions): Context => {
  if (!adminAuth.enabled) {
    return {
      user: null,
    };
  }

  const clientKey = req.ip || req.socket?.remoteAddress || "unknown";
  if (adminAuth.verifyRequest(req.headers, clientKey).authenticated) {
    return adminCtx;
  }

  return {
    user: null,
  };
};
