# One container: the Node server, which also hosts the web build.
FROM node:26-slim AS web
WORKDIR /src
COPY scripts ./scripts
COPY app/package*.json ./app/
RUN npm --prefix app ci
COPY app ./app
RUN npm --prefix app run build:web

FROM node:26-slim
WORKDIR /srv/server
COPY server/package*.json ./
RUN npm ci
COPY server/src ./src
COPY server/tsconfig.json ./
COPY --from=web /src/app/dist /srv/app/dist
# DB_PATH must sit on a persistent volume mounted at /data, or everything is lost on each deploy
ENV WEB_DIST=../app/dist DB_PATH=/data/ube-fit.db
CMD ["npx", "tsx", "src/index.ts"]
