FROM node:20-alpine

RUN apk add --no-cache gcc musl-dev su-exec

WORKDIR /app

COPY package*.json ./
RUN npm install --omit=dev

COPY . .

# Build the privileged maintenance helper and install it setuid-root.
RUN gcc -O2 -o /usr/local/bin/nightshift-unlock native/nightshift-unlock.c \
    && chown root:root /usr/local/bin/nightshift-unlock \
    && chmod 4755 /usr/local/bin/nightshift-unlock

RUN chmod +x /app/tools/maintenance-tool /app/entrypoint.sh

RUN addgroup -S appgroup && adduser -S appuser -G appgroup \
    && mkdir -p /app/secrets \
    && chown root:root /app/secrets \
    && chmod 700 /app/secrets

EXPOSE 8080

ENTRYPOINT ["/app/entrypoint.sh"]
