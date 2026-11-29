FROM node:20-slim AS builder

RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ && rm -rf /var/lib/apt/lists/*
RUN corepack enable && corepack prepare pnpm@10.33.2 --activate

WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.json ./
COPY server/package.json server/tsconfig.json ./server/
COPY web/package.json web/tsconfig.json ./web/

RUN pnpm install --frozen-lockfile

COPY server ./server
COPY web ./web

RUN pnpm --filter @sahayak/web build && pnpm --filter @sahayak/server build

FROM node:20-slim AS runtime

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000
ENV DB_PATH=/app/data/sahayak.db

RUN mkdir -p /app/data

COPY --from=builder /app/package.json /app/pnpm-workspace.yaml ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/server/package.json ./server/
COPY --from=builder /app/server/node_modules ./server/node_modules
COPY --from=builder /app/server/dist ./server/dist
COPY --from=builder /app/server/src/db/schema.sql ./server/dist/db/schema.sql
COPY --from=builder /app/server/src/agent/scripts ./server/dist/agent/scripts
COPY --from=builder /app/demo-assets ./demo-assets
COPY --from=builder /app/web/dist ./web/dist

EXPOSE 3000

CMD ["node", "server/dist/index.js"]
