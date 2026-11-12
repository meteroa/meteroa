FROM node:20-alpine

# Install openssl, libc and C++ runtime compatibility required by Prisma and Zvec native addon on Alpine
RUN apk add --no-cache openssl libc6-compat libstdc++

WORKDIR /app

# Copy dependency manifests
COPY package*.json ./

# Install dependencies（npm ci 严格按 package-lock 安装，保证构建可复现）
RUN npm ci

# Copy prisma schema
COPY prisma ./prisma/

# Generate Prisma Client
RUN npx prisma generate

# Copy source code and config
COPY tsconfig.json ./
COPY src ./src/

# Compile TypeScript
RUN npm run build

# Ensure database, vector database and uploads directories exist
RUN mkdir -p database/zvec uploads

# Expose backend port
EXPOSE 8001

ENV NODE_ENV=production
ENV PORT=8001

HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=5 \
  CMD wget -qO- http://localhost:8001/health || exit 1

CMD ["sh", "-c", "npx prisma db push --skip-generate && node dist/index.js"]