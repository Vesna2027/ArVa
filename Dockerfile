# ARVA — multi-stage: Vite frontend → PowerShell 7 + libsqlite3 runtime
FROM node:22-bookworm AS frontend
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY index.html vite.config.js ./
COPY src ./src
COPY public ./public
COPY images ./images
# public/images is a Windows junction locally — recreate as a real copy for Linux build
RUN rm -rf ./public/images && cp -a ./images ./public/images
RUN npm run build

FROM mcr.microsoft.com/powershell:7.4-ubuntu-22.04
RUN apt-get update \
  && apt-get install -y --no-install-recommends libsqlite3-0 \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY --from=frontend /app/dist ./dist
COPY server.ps1 arva-db.cs ./
COPY server ./server
COPY images ./images
COPY public ./public
# Same Windows-junction fix for static fallback paths at runtime
RUN rm -rf ./public/images && cp -a ./images ./public/images

ENV ARVA_BIND=0.0.0.0
ENV ARVA_PORT=8765
ENV ARVA_PORT_ALT=

EXPOSE 8765
VOLUME ["/app/data"]

# data/ is a volume — create empty dir so first start does not fail before mount
RUN mkdir -p /app/data/backups

CMD ["pwsh", "-NoLogo", "-File", "/app/server.ps1"]
