FROM node:20-alpine AS base
WORKDIR /app

# Install dependencies first (layer caching)
COPY backend/package.json ./
RUN npm install --omit=dev && npm cache clean --force

# Copy source
COPY backend/ ./

# Non-root user for security
RUN addgroup -S forge && adduser -S forge -G forge
RUN mkdir -p logs && chown forge:forge logs
USER forge

EXPOSE 3001

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://localhost:3001/health || exit 1

CMD ["node", "server.js"]
