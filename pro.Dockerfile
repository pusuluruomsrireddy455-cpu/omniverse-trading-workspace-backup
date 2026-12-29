# PRO version of OpenTrader
# You must have access to the private repository to build this image
# https://github.com/bludnic/opentrader-pro

#### BASE
FROM node:latest AS base
WORKDIR /app

# Install moon binary
RUN npm install -g @moonrepo/cli@latest

#### SKELETON
FROM base AS skeleton

# Copy entire repository and scaffold
COPY . .

# Install opentrader-pro repository using BuildKit secret (never baked into image layers or ARG history)
RUN --mount=type=secret,id=github_token \
    rm -rf pro && \
    if [ -f /run/secrets/github_token ]; then \
      TOKEN="$(cat /run/secrets/github_token)" && \
      git clone "https://x-access-token:${TOKEN}@github.com/bludnic/opentrader-pro.git" pro && \
      unset TOKEN; \
    else \
      echo "ERROR: BuildKit secret 'github_token' is required for pro.Dockerfile (never pass via --build-arg)." >&2 && \
      exit 1; \
    fi

# Without this, `moon docker scaffold` throws an error:
# Error: fs::read
# Failed to read path /app/pro/.git.
# ╰─▶ Is a directory (os error 21)
RUN rm -rf pro/.git

# Copy the minimum of files necessary for installing dependencies
RUN moon docker scaffold frontend processor

#### BUILD
FROM base AS build

# Copy toolchain
COPY --from=skeleton /root/.proto /root/.proto

# Copy workspace skeleton
COPY --from=skeleton /app/.moon/docker/workspace .
# Copy Prisma schema
COPY --from=skeleton /app/.moon/docker/sources/packages/prisma/src/schema.prisma ./packages/prisma/src/schema.prisma

# Install toolchain and dependencies
RUN moon docker setup

# Copy source files
COPY --from=skeleton /app/.moon/docker/sources .

# Build something (optional)
RUN moon run frontend:build processor:build

# Remove unneeded files and folders
RUN moon docker prune

##### RUNNER
FROM node:20-alpine AS runner
WORKDIR /app

COPY --from=build /app/pro/frontend/dist ./pro/frontend/dist
COPY --from=build /app/pro/processor ./pro/processor
COPY --from=build /app/node_modules ./node_modules

# Copy Prisma schema, migrations, and seed script
COPY --from=build /app/packages/prisma/src/schema.prisma ./packages/prisma/src/schema.prisma
COPY --from=build /app/packages/prisma/src/migrations ./packages/prisma/src/migrations
COPY --from=build /app/packages/prisma/seed.mjs ./packages/prisma/seed.mjs

# Copy the entrypoint script to run migrations before starting the app
COPY bin/docker-entry.sh /app/bin/docker-entry.sh
ENTRYPOINT ["/app/bin/docker-entry.sh"]

WORKDIR /app/pro/processor
CMD node dist/main.mjs
