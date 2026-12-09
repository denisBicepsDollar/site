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
COPY apps/web ./apps/web
COPY packages/ui ./packages/ui
ARG NEXT_PUBLIC_SITE_URL=https://zelenyeusy.ru
ARG NEXT_PUBLIC_DADATA_TOKEN
ENV NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL
ENV NEXT_PUBLIC_DADATA_TOKEN=$NEXT_PUBLIC_DADATA_TOKEN
RUN npm run build --workspace=web

FROM node:22-bookworm-slim AS production-deps
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/package.json
COPY apps/admin/package.json apps/admin/package.json
COPY apps/web/package.json apps/web/package.json
COPY apps/shop/package.json apps/shop/package.json
COPY packages/ui/package.json packages/ui/package.json
RUN npm ci --omit=dev --workspace=web --no-audit --no-fund

FROM node:22-bookworm-slim AS runtime
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
WORKDIR /app/apps/web
COPY --from=production-deps /app/node_modules /app/node_modules
COPY --from=production-deps /app/apps/web/package.json ./package.json
COPY --from=production-deps /app/apps/web/node_modules ./node_modules
COPY --from=build /app/packages/ui /app/packages/ui
COPY --from=build --chown=node:node /app/apps/web/.next ./.next
COPY --from=build /app/apps/web/public ./public
COPY --from=build /app/apps/web/next.config.mjs ./next.config.mjs
USER node
EXPOSE 3001
CMD ["node", "../../node_modules/next/dist/bin/next", "start", "--hostname", "0.0.0.0", "--port", "3001"]
