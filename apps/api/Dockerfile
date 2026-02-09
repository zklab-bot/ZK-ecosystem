# ============================================
# Stage 1: Builder
# ============================================
FROM node:20-alpine AS builder

WORKDIR /app

# Copy root workspace files
COPY package.json package-lock.json* ./

# Copy workspace package.json files for dependency resolution
COPY packages/database/package.json ./packages/database/
COPY apps/api/package.json ./apps/api/

# Install all dependencies (workspaces need root install)
RUN npm ci --ignore-scripts

# Copy the database package (Prisma schema lives here)
COPY packages/database/ ./packages/database/

# Copy the API source
COPY apps/api/ ./apps/api/

# Generate Prisma client
RUN npx prisma generate --schema=./packages/database/prisma/schema.prisma

# Build TypeScript
RUN npm run build --workspace=@zk/api

# ============================================
# Stage 2: Production
# ============================================
FROM node:20-alpine AS production

WORKDIR /app

# Add non-root user
RUN addgroup -S appgroup && adduser -S appuser -G appgroup

# Copy root workspace files
COPY package.json package-lock.json* ./

# Copy workspace package.json files
COPY packages/database/package.json ./packages/database/
COPY apps/api/package.json ./apps/api/

# Install production dependencies only
RUN npm ci --omit=dev --ignore-scripts

# Copy Prisma schema and regenerate client for production
COPY packages/database/prisma/ ./packages/database/prisma/
RUN npx prisma generate --schema=./packages/database/prisma/schema.prisma

# Copy compiled output from builder
COPY --from=builder /app/apps/api/dist ./apps/api/dist

# Copy database package source (needed for runtime imports)
COPY --from=builder /app/packages/database/src ./packages/database/src

# Create uploads directory
RUN mkdir -p /app/uploads && chown -R appuser:appgroup /app/uploads

# Switch to non-root user
USER appuser

EXPOSE 3001

ENV NODE_ENV=production

CMD ["node", "apps/api/dist/index.js"]
