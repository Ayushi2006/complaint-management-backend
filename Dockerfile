# syntax=docker/dockerfile:1
FROM node:22-slim

WORKDIR /app

ENV NODE_ENV=production \
    PORT=5000

COPY --chown=node:node package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force

COPY --chown=node:node . .

USER node

EXPOSE 5000

CMD ["node", "server.js"]
