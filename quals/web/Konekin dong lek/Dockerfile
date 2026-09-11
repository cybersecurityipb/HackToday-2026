FROM node:22-alpine AS deps

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund

FROM node:22-alpine

RUN apk add --no-cache openssl && rm -rf /var/cache/apk/* \
    && addgroup -S -g 10001 tugaskita \
    && adduser  -S -D -H -u 10001 -G tugaskita -s /sbin/nologin tugaskita

ENV NODE_ENV=production

WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules
COPY package.json ./
COPY src ./src
COPY public ./public

RUN chown -R root:root /app \
    && chmod -R 0555 /app

COPY docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN chmod 0555 /usr/local/bin/docker-entrypoint.sh

EXPOSE 8443

USER 10001:10001

HEALTHCHECK --interval=15s --timeout=5s --start-period=10s --retries=3 \
    CMD node -e "require('https').request({hostname:'127.0.0.1',port:8443,path:'/healthz',rejectUnauthorized:false},r=>{process.exit(r.statusCode===200?0:1)}).on('error',()=>process.exit(1)).end()"

ENTRYPOINT ["/usr/local/bin/docker-entrypoint.sh"]
