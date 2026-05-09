FROM mcr.microsoft.com/playwright:v1.59.0-jammy AS base
WORKDIR /app
ENV NODE_ENV=production

FROM base AS deps
COPY package.json package-lock.json ./
COPY packages/server/package.json packages/server/package.json
RUN npm ci --omit=dev

FROM base AS build
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build -w packages/server

FROM base AS runtime
WORKDIR /app
ENV NODE_ENV=production
COPY --from=deps /app/node_modules ./node_modules
COPY --from=build /app/packages/server/dist ./packages/server/dist
COPY packages/server/package.json packages/server/package.json
EXPOSE 3001
CMD ["node", "packages/server/dist/worker.js"]
