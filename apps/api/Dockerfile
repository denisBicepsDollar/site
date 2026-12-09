# Build from the repository root: docker build -f apps/api/Dockerfile .
FROM node:22-bookworm-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/package.json
COPY apps/admin/package.json apps/admin/package.json
COPY apps/web/package.json apps/web/package.json
COPY apps/shop/package.json apps/shop/package.json
COPY packages/ui/package.json packages/ui/package.json
RUN npm ci --no-audit --no-fund

FROM deps AS build
COPY apps/api ./apps/api
RUN npm run build --workspace=api

# Migrations are an explicit operator action, never run automatically at startup.
FROM build AS migrate
WORKDIR /app/apps/api
CMD ["npm", "run", "db:migrate"]

FROM node:22-bookworm-slim AS production-deps
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/package.json
COPY apps/admin/package.json apps/admin/package.json
COPY apps/web/package.json apps/web/package.json
COPY apps/shop/package.json apps/shop/package.json
COPY packages/ui/package.json packages/ui/package.json
RUN npm ci --omit=dev --workspace=api --no-audit --no-fund

FROM node:22-bookworm-slim AS runtime
ENV NODE_ENV=production
WORKDIR /app/apps/api
COPY --from=production-deps /app/node_modules /app/node_modules
COPY --from=production-deps /app/apps/api/package.json ./package.json
COPY --from=production-deps /app/apps/api/node_modules ./node_modules
COPY apps/api/scripts ./scripts
COPY --from=build /app/apps/api/dist ./dist
# Docker initializes a new named volume with the owner of this directory.
RUN mkdir -p uploads/admin-products && chown -R node:node uploads
USER node
EXPOSE 3000
CMD ["node", "dist/server.js"]
