# ── Stage 1: Build ────────────────────────────────────────────────────────────
FROM node:20-alpine AS builder

WORKDIR /app

# Install all dependencies (dev deps required for build tooling)
COPY package.json package-lock.json ./
RUN npm ci

# Copy source tree
COPY . .

# Build Vite frontend + esbuild server bundle → dist/
RUN npm run build

# ── Stage 2: Production runtime ───────────────────────────────────────────────
FROM node:20-alpine AS runtime

WORKDIR /app

ENV NODE_ENV=production

# Install only production dependencies.
# Packages in the esbuild allowlist are bundled into dist/index.cjs, so this
# covers only the runtime externals (pg driver, etc.).
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

# Copy the compiled server bundle + static frontend assets from builder
COPY --from=builder /app/dist ./dist

# Run as non-root for security
RUN addgroup -S appgroup && adduser -S appuser -G appgroup
USER appuser

# Cloud Run injects PORT=8080; the server reads process.env.PORT
EXPOSE 8080

CMD ["node", "dist/index.cjs"]
