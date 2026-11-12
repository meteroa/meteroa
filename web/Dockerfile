# ── Stage 1: Build Web Assets ──
FROM node:20-alpine AS builder

WORKDIR /app

# Copy dependencies manifest
COPY package*.json ./

# Install dependencies（npm ci 严格按 package-lock 安装，保证构建可复现）
RUN npm ci

# Copy source code and build
COPY . .
RUN npm run build

# ── Stage 2: Nginx Production Image ──
FROM nginx:alpine

# Copy built distribution files to Nginx web root
COPY --from=builder /app/dist /usr/share/nginx/html

# Copy custom Nginx configuration
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Copy SSL certificates directory
COPY certs /etc/nginx/certs

# Ensure correct file permissions to prevent 403 Forbidden issues
RUN chmod -R 755 /usr/share/nginx/html && \
    chown -R nginx:nginx /usr/share/nginx/html

EXPOSE 80 443

CMD ["nginx", "-g", "daemon off;"]
