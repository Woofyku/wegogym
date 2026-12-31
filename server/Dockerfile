# à construire depuis la racine du dépôt (compose.yml s'en charge)
FROM node:24-alpine AS app
WORKDIR /src
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts --no-audit --no-fund
COPY . .
RUN npx vite build

FROM node:24-alpine
WORKDIR /app
COPY server/friends.ts server/lyfta.ts server/main.ts server/site.ts server/package.json ./
COPY --from=app /src/dist ./site
RUN mkdir /data && chown node:node /data
USER node
ENV DATA=/data/friends.db SITE=/app/site NODE_NO_WARNINGS=1
VOLUME /data
EXPOSE 8787
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1:8787/health || exit 1
CMD ["node", "main.ts"]
