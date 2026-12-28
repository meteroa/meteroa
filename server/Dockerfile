# ── Stage 1: Build Server & Generate Prisma Client ──
ARG BASE_REGISTRY=""
FROM ${BASE_REGISTRY}node:20-alpine AS builder

ARG NPM_REGISTRY=""

# Install openssl and C++ runtime compatibility needed by Prisma / native addons during build
RUN apk add --no-cache openssl libc6-compat libstdc++

WORKDIR /app

COPY package*.json ./
RUN if [ -n "$NPM_REGISTRY" ]; then npm config set registry "$NPM_REGISTRY"; fi && \
    npm ci

COPY prisma ./prisma/
RUN npx prisma generate

COPY tsconfig.json ./
COPY src ./src/
RUN npm run build

# ── Stage 2: Minimal Production Runtime ──
FROM ${BASE_REGISTRY}node:20-alpine AS runtime

ARG NPM_REGISTRY=""

# Install runtime libs required by Prisma and Zvec native addon on Alpine
RUN apk add --no-cache openssl libc6-compat libstdc++

WORKDIR /app

COPY package*.json ./
RUN if [ -n "$NPM_REGISTRY" ]; then npm config set registry "$NPM_REGISTRY"; fi && \
    npm ci --omit=dev

# Copy compiled output, Prisma schema, generated client, and Prisma CLI (for offline db push at startup)
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=builder /app/node_modules/@prisma ./node_modules/@prisma
COPY --from=builder /app/node_modules/prisma ./node_modules/prisma
RUN mkdir -p ./node_modules/.bin && \
    ln -sf ../prisma/build/index.js ./node_modules/.bin/prisma && \
    mkdir -p database/zvec uploads

EXPOSE 8001

ENV NODE_ENV=production
ENV PORT=8001

HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=5 \
  CMD wget -qO- http://localhost:8001/health || exit 1

CMD ["sh", "-c", "node ./node_modules/prisma/build/index.js db push --skip-generate && node dist/index.js"]
