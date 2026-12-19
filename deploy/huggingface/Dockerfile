# Single-container build for a Hugging Face Docker Space (free CPU, 16 GB RAM):
# API + job worker (INLINE_WORKER) + the built client, with a local Chromium for research.
FROM mcr.microsoft.com/playwright:v1.59.1-noble
WORKDIR /app
COPY package.json package-lock.json ./
COPY packages/server/package.json packages/server/
COPY packages/client/package.json packages/client/
RUN npm ci --ignore-scripts
COPY packages ./packages
RUN npm run build -w packages/client && npm run build -w packages/server
ENV NODE_ENV=production SERVE_STATIC_CLIENT=true INLINE_WORKER=true PORT=7860
RUN chown -R 1000:1000 /app
USER 1000
EXPOSE 7860
CMD ["node", "--import", "./packages/server/dist/instrument.js", "packages/server/dist/index.js"]
