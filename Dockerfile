# Lit Light untuk self-hosted (docs/install.md §10). Satu image: aplikasi + skrip db:migrate/db:init/db:reset-admin.
# syntax=docker/dockerfile:1
ARG NODE_IMAGE=node:26-slim

FROM ${NODE_IMAGE} AS base
RUN npm install -g pnpm@12.29.0
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .pnpmfile.cjs ./

FROM base AS build
# --ignore-scripts: tanpa husky (prepare) dan tanpa build script dependency (sharp memakai biner siap pakai).
RUN pnpm install --frozen-lockfile --ignore-scripts
COPY . .
# NEXT_PUBLIC_* tertanam saat build, jadi harus diberikan di sini (compose mengisinya dari .env).
ARG NEXT_PUBLIC_APP_URL
ARG NEXT_PUBLIC_VAPID_PUBLIC_KEY
ENV NEXT_PUBLIC_APP_URL=$NEXT_PUBLIC_APP_URL \
    NEXT_PUBLIC_VAPID_PUBLIC_KEY=$NEXT_PUBLIC_VAPID_PUBLIC_KEY \
    NEXT_TELEMETRY_DISABLED=1
# Mode `compile`: hanya mengompilasi, tanpa prerender. Prerender biasa membaca database saat build (di Vercel
# database sudah ada), sedangkan di sini database baru hidup saat jalan; halaman dirender saat diminta lalu di-cache.
# Nilai di bawah placeholder non-rahasia: rahasia asli tidak masuk image.
RUN LANDING_ONLY=false USE_MOCK_DATA=false \
    DATABASE_URL=postgresql://build:build@localhost:5432/build \
    BETTER_AUTH_SECRET=build-placeholder-build-placeholder-00 \
    pnpm exec next build --experimental-build-mode compile

FROM base AS prod-deps
RUN pnpm install --frozen-lockfile --prod --ignore-scripts

FROM ${NODE_IMAGE} AS runner
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    STORAGE_DIR=/data/media
WORKDIR /app
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=build /app/.next ./.next
COPY --from=build /app/public ./public
COPY --from=build /app/package.json /app/next.config.ts /app/vercel.json ./
COPY --from=build /app/src ./src
COPY --from=build /app/scripts ./scripts
COPY --from=build /app/db ./db
COPY docker/entrypoint.sh /usr/local/bin/entrypoint.sh
RUN chmod +x /usr/local/bin/entrypoint.sh && mkdir -p /data/media && chown -R node:node /data /app/.next
USER node
EXPOSE 3000
ENTRYPOINT ["entrypoint.sh"]
CMD ["node_modules/.bin/next", "start", "-H", "0.0.0.0", "-p", "3000"]
