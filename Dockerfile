# ═══════════════════════════════════════════════════════════════
# Multi-stage production Dockerfile
# Stage 1: Build the server TypeScript
# Stage 2: Lean runtime with Playwright browsers
# ═══════════════════════════════════════════════════════════════

# ── Stage 1: Builder ──
FROM node:22-slim AS builder

WORKDIR /app

# Copy workspace root
COPY package.json package-lock.json ./

# Copy only the server package source
COPY packages/server ./packages/server/

# Install all deps (including devDeps for tsc)
RUN npm install --workspace=packages/server --include-workspace-root --ignore-scripts

# Build TypeScript → JavaScript
RUN npm run build --workspace=packages/server

# ── Stage 2: Production Runtime ──
FROM node:22-slim AS runtime

WORKDIR /app

# Install Playwright system dependencies (Chromium libs for headless browsing)
RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates \
    fonts-liberation \
    libasound2 \
    libatk-bridge2.0-0 \
    libatk1.0-0 \
    libcups2 \
    libdbus-1-3 \
    libdrm2 \
    libgbm1 \
    libgtk-3-0 \
    libnspr4 \
    libnss3 \
    libx11-xcb1 \
    libxcomposite1 \
    libxdamage1 \
    libxrandr2 \
    xdg-utils \
    wget \
    && rm -rf /var/lib/apt/lists/*

# Copy workspace root package files
COPY package.json package-lock.json ./

# Copy server package.json for workspace resolution
COPY packages/server/package.json ./packages/server/package.json

# Install production deps only
RUN npm install --workspace=packages/server --include-workspace-root --omit=dev --ignore-scripts

# Install Playwright Chromium browser binary
RUN npx playwright install chromium

# Copy compiled JS from builder
COPY --from=builder /app/packages/server/dist ./packages/server/dist

# Expose API port
EXPOSE 4000

ENV NODE_ENV=production

# Health check for ALB
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:4000/api/health || exit 1

# Default: run the API server. Override in ECS task def for worker.
CMD ["node", "--import", "./packages/server/dist/instrument.js", "packages/server/dist/index.js"]
