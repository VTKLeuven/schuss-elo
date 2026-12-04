# Schuss: de server met de webversie van de app erin, op één poort (4000).
#   docker compose up -d --build

# 1. De webversie van de app bouwen.
FROM node:22-bookworm-slim AS web
WORKDIR /src
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npx expo export --platform web --output-dir /web

# 2. De server, met de webversie erbij.
FROM node:22-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production PORT=4000 WEB_DIR=/app/web
COPY server/package.json server/package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund
COPY server/ ./
COPY --from=web /web ./web
USER node
EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s \
  CMD node -e "fetch('http://127.0.0.1:4000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "--import", "tsx", "src/index.ts"]
