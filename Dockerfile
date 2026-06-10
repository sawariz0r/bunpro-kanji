# syntax=docker/dockerfile:1
# Ashiba production image — Docker on Coolify. Runbook: docs/DEPLOY.md.
#
# Deliberately NOT Next `output: 'standalone'`: the daily sync cron runs
# `pnpm sync:cron` (tsx + src/ + payload.config) inside this same container,
# which needs the real pruned prod node_modules anyway. Standalone would ship
# a *second* file-traced node_modules for a near-zero net size win and breaks
# `next start`. So: one pruned prod dependency tree + `next start`.
#
# No secret is ever baked in. PAYLOAD_SECRET / DATABASE_URI below are inert
# build-time placeholders (Payload's config reads env at import time during
# `next build`); real values are runtime env. BUNPRO_API_TOKEN is runtime-only.

FROM node:24-slim AS base
RUN npm install -g pnpm@10.28.1
WORKDIR /app

FROM base AS deps
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

FROM deps AS build
COPY . .
ENV NODE_ENV=production
ENV PAYLOAD_SECRET=build-time-placeholder
ENV DATABASE_URI=mongodb://127.0.0.1:27017/build-placeholder
RUN pnpm build && rm -rf .next/cache

FROM base AS prod-deps
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile --prod

FROM node:24-slim AS runtime
RUN npm install -g pnpm@10.28.1
ENV NODE_ENV=production
WORKDIR /app
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=build /app/.next ./.next
COPY package.json pnpm-lock.yaml next.config.ts tsconfig.json ./
COPY src ./src
COPY scripts ./scripts
# fixtures kept (~1 MB): enables offline `pnpm seed` / `pnpm seed:admin` in prod.
COPY fixtures ./fixtures
# data/cache is a persistent volume in prod (datasets + Bunpro response cache).
RUN mkdir -p data/cache && chown -R node:node /app
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/healthz').then((r)=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["pnpm", "start"]
