# Build from the repository root:  docker build -f apps/api/Dockerfile .
FROM node:22-alpine AS build
RUN corepack enable
WORKDIR /repo
COPY . .
RUN pnpm install --frozen-lockfile \
 && pnpm --filter @oriachad/api... build \
 && pnpm deploy --filter @oriachad/api --prod --legacy /out \
 && cp -r apps/api/dist /out/dist \
 && cp -r apps/api/src/db/migrations /out/dist/db/migrations \
 && cp -r apps/api/assets /out/assets \
 && mkdir -p /out/src/typst \
 && cp -r apps/api/src/typst/templates /out/src/typst/templates

FROM node:22-alpine
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /out .
EXPOSE 4000
# Apply pending migrations, then start the API.
CMD ["sh", "-c", "node dist/db/migrate.js && node dist/main.js"]
