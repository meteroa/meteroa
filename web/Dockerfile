# ── Stage 1: Build Web Assets ──
ARG BASE_REGISTRY=""
FROM ${BASE_REGISTRY}node:20-alpine AS builder

ARG NPM_REGISTRY=""

WORKDIR /app

# Copy dependencies manifest
COPY package*.json ./

# Install dependencies（npm ci 严格按 package-lock 安装，保证构建可复现）
RUN if [ -n "$NPM_REGISTRY" ]; then npm config set registry "$NPM_REGISTRY"; fi && \
    npm ci

# Copy source code and build
COPY . .
RUN npm run build

# ── Stage 2: Nginx Production Image ──
FROM ${BASE_REGISTRY}nginx:alpine

# Ensure .mjs modules are served with application/javascript MIME type (prevent ES module strict MIME errors)
RUN sed -i 's|application/javascript[^;]*;|application/javascript js mjs;|' /etc/nginx/mime.types

# Copy built distribution files to Nginx web root
COPY --from=builder /app/dist /usr/share/nginx/html

# Copy custom Nginx configuration
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Copy SSL certificates directory
COPY certs /etc/nginx/certs

# Ensure readable permissions for files and executable bit for directories (prevent 403 Forbidden)
RUN chmod -R a+rX /usr/share/nginx/html && \
    chown -R nginx:nginx /usr/share/nginx/html

EXPOSE 80 443

CMD ["nginx", "-g", "daemon off;"]
