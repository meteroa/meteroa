FROM node:20-alpine

WORKDIR /app

RUN npm install -g pnpm

COPY package.json pnpm-lock.yaml* ./
RUN pnpm install --frozen-lockfile || pnpm install

COPY prisma ./prisma/
RUN pnpm prisma generate

COPY tsconfig.json ./
COPY src ./src

RUN pnpm build

EXPOSE 8000

CMD ["node", "dist/index.js"]