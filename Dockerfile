FROM node:22-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build && node pipeline/fetch_live_events.mjs --smoke-test

FROM node:22-alpine
WORKDIR /app

RUN apk add --no-cache nginx wget \
  && node -e "new TextDecoder('windows-1254')" \
  && mkdir -p /run/nginx /app/pipeline /app/public/data/live /usr/share/nginx/html

COPY --from=builder /app/dist /usr/share/nginx/html
COPY --from=builder /app/pipeline/fetch_live_events.mjs /app/pipeline/fetch_live_events.mjs
COPY deploy/nginx.conf /etc/nginx/http.d/default.conf
COPY deploy/entrypoint.sh /entrypoint.sh
RUN chmod +x /entrypoint.sh

EXPOSE 80

CMD ["/entrypoint.sh"]
