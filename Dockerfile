FROM node:24.12.0-alpine AS build
WORKDIR /app
COPY package.json package-lock.json .npmrc ./
RUN npm ci --no-audit --no-fund
COPY . .
# Сборка без аргументов закрыта от индексации. Для боевого сайта: --build-arg SITE_ENV=production
ARG SITE_ENV=preview
ARG PUBLIC_GTM_ID=
ARG PUBLIC_TURNSTILE_SITE_KEY=
RUN SITE_ENV="$SITE_ENV" PUBLIC_GTM_ID="$PUBLIC_GTM_ID" \
    PUBLIC_TURNSTILE_SITE_KEY="$PUBLIC_TURNSTILE_SITE_KEY" npm run build \
  && npm prune --omit=dev --no-audit --no-fund

FROM node:24.12.0-alpine
ENV NODE_ENV=production HOST=0.0.0.0 PORT=4321
WORKDIR /app
COPY --from=build --chown=root:root /app/package.json ./
COPY --from=build --chown=root:root /app/node_modules ./node_modules
COPY --from=build --chown=root:root /app/server ./server
COPY --from=build --chown=root:root /app/dist ./dist
USER node
EXPOSE 4321
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s \
  CMD wget -qO- "http://127.0.0.1:$PORT/api/health" || exit 1
CMD ["node", "server/index.mjs"]
