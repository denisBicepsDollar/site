FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/package.json
COPY apps/admin/package.json apps/admin/package.json
COPY apps/web/package.json apps/web/package.json
COPY apps/shop/package.json apps/shop/package.json
COPY packages/ui/package.json packages/ui/package.json
RUN npm ci --no-audit --no-fund
COPY apps/admin ./apps/admin
COPY packages/ui ./packages/ui
RUN npm run build --workspace=admin

FROM nginx:alpine
COPY --from=build /app/apps/admin/dist /var/www/admin
