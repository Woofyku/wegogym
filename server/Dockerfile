FROM node:24-alpine
WORKDIR /app
COPY friends.ts main.ts package.json ./
RUN mkdir /data && chown node:node /data
USER node
ENV DATA=/data/friends.db NODE_NO_WARNINGS=1
VOLUME /data
EXPOSE 8787
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1:8787/health || exit 1
CMD ["node", "main.ts"]
