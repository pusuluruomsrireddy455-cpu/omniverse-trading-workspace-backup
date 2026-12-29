#### BUILD
FROM node:22-alpine AS build

WORKDIR /app

# Prisma engine runtime dependency on Alpine
RUN apk add --no-cache openssl

# Copy full workspace manifests & sources (filtered by .dockerignore — zero secrets/DBs/videos)
COPY . .

# Install dependencies, generate Prisma client & build standalone bundle (no secrets in args or layers)
ENV PAPER_TRADING_ONLY=true
RUN npm ci --no-audit --no-fund --ignore-scripts
RUN npx prisma generate --schema=packages/prisma/src/schema.prisma
RUN npm run build --workspace=opentrader

#### RUNNER
FROM node:22-alpine AS runner

WORKDIR /app
RUN apk add --no-cache openssl

ENV NODE_ENV=production
ENV PAPER_TRADING_ONLY=true
ENV HOST=0.0.0.0
ENV PORT=3000

# Copy built standalone app, Omniverse UI, legacy OpenTrader UI, and official logo asset
COPY --from=build /app/app/dist ./app/dist
COPY --from=build /app/app/package.json ./app/package.json
COPY --from=build /app/app/omniverse-ui ./app/omniverse-ui
COPY --from=build /app/app/frontend ./app/frontend
COPY --from=build /app/public/assets/aistudio/8A34F132-3E14-4944-B782-A08332D2AA70_b13f83e8.png ./public/assets/aistudio/8A34F132-3E14-4944-B782-A08332D2AA70_b13f83e8.png

# Copy workspace runtime node_modules (includes generated Prisma client)
COPY --from=build /app/node_modules ./node_modules

# Copy Prisma schema, migrations, and idempotent seed script
COPY --from=build /app/packages/prisma/src/schema.prisma ./packages/prisma/src/schema.prisma
COPY --from=build /app/packages/prisma/src/migrations ./packages/prisma/src/migrations
COPY --from=build /app/packages/prisma/seed.mjs ./packages/prisma/seed.mjs

# Copy hardened entrypoint script
COPY bin/docker-entry.sh /app/bin/docker-entry.sh
RUN chmod +x /app/bin/docker-entry.sh && mkdir -p /app/data/backups

# Native health check against public health endpoint
HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 3000) + '/api/omniverse/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

ENTRYPOINT ["/app/bin/docker-entry.sh"]

WORKDIR /app/app
CMD ["node", "dist/standalone.mjs"]
