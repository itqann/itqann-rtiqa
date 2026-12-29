# Rtiqa World — Multi-stage production container (non-root, zero paid dependencies)
FROM node:22-alpine AS builder
WORKDIR /app

COPY package.json bun.lock ./
RUN npm install -g bun && bun install --frozen-lockfile

COPY index.html tsconfig.json tsconfig.server.json vite.config.ts capacitor.config.ts ./
COPY public ./public
COPY src ./src
COPY server ./server
COPY server.ts ./server.ts

RUN npm run lint && npm run build

FROM node:22-alpine AS runtime
WORKDIR /app

ENV NODE_ENV=production \
    PORT=3000

COPY package.json bun.lock ./
RUN npm install -g bun && bun install --production --frozen-lockfile && rm -rf /root/.bun/install/cache

COPY --chown=node:node --from=builder /app/dist ./dist
COPY --chown=node:node --from=builder /app/server ./server
COPY --chown=node:node --from=builder /app/server.ts ./server.ts
COPY --chown=node:node --from=builder /app/src/core ./src/core
COPY --chown=node:node --from=builder /app/src/world/cityLayout.ts ./src/world/cityLayout.ts
COPY --chown=node:node --from=builder /app/tsconfig.json ./tsconfig.json
COPY --chown=node:node --from=builder /app/tsconfig.server.json ./tsconfig.server.json

RUN mkdir -p /app/.data && chown -R node:node /app/.data

USER node
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD sh -c 'wget -qO- "http://127.0.0.1:${PORT:-3000}/api/v1/ready" || exit 1'

CMD ["node", "node_modules/tsx/dist/cli.mjs", "server.ts"]
