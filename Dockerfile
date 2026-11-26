# All-in-one image: PostgreSQL + NestJS API + Next.js Web
# Build from the repository root:
#   docker build -t oriachad-allinone .
FROM node:22-alpine AS build
RUN corepack enable
WORKDIR /repo
COPY . .

ARG NEXT_PUBLIC_API_URL=http://127.0.0.1:4000
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL

RUN pnpm install --frozen-lockfile \
 && pnpm --filter @oriachad/api... build \
 && pnpm --filter @oriachad/web... build \
 && pnpm deploy --filter @oriachad/api --prod --legacy /out/api \
 && cp -r apps/api/dist /out/api/dist \
 && cp -r apps/api/src/db/migrations /out/api/dist/db/migrations

FROM node:22-alpine
RUN apk add --no-cache postgresql postgresql-contrib su-exec \
 && mkdir -p /run/postgresql /data/pgdata /data/storage \
 && chown -R postgres:postgres /run/postgresql /data/pgdata

ENV NODE_ENV=production \
    PORT=3000 \
    HOSTNAME=0.0.0.0 \
    API_PORT=4000 \
    DATABASE_MODE=postgres \
    STORAGE_DIR=/data/storage \
    PGDATA=/data/pgdata

WORKDIR /app
COPY --from=build /out/api ./api
COPY --from=build /repo/apps/web/.next/standalone ./web
COPY --from=build /repo/apps/web/.next/static ./web/apps/web/.next/static
COPY --from=build /repo/apps/web/public ./web/apps/web/public
COPY scripts/allinone-entrypoint.sh /usr/local/bin/allinone-entrypoint.sh
RUN chmod +x /usr/local/bin/allinone-entrypoint.sh

VOLUME ["/data"]
EXPOSE 3000
ENTRYPOINT ["/usr/local/bin/allinone-entrypoint.sh"]
