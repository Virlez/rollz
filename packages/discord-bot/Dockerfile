FROM node:24-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json ./
COPY packages/discord-bot/package.json packages/discord-bot/package.json

RUN npm ci

COPY packages/discord-bot packages/discord-bot

RUN npm run build --workspace @rollz/discord-bot

FROM node:24-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production

COPY package.json package-lock.json ./
COPY packages/discord-bot/package.json packages/discord-bot/package.json
RUN npm ci --omit=dev

COPY --from=builder /app/packages/discord-bot/dist packages/discord-bot/dist

VOLUME ["/data"]

CMD ["npm", "run", "start", "--workspace", "@rollz/discord-bot"]