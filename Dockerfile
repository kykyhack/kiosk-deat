# Kiosk D-eat: 3 sit (kliyan, super admin, machann) + API Node nan yon sèl imaj.
FROM node:20-alpine AS web
WORKDIR /build
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
ARG VITE_DEMO_PAYMENTS=1
ENV VITE_API_URL=/api \
    VITE_DEMO_PAYMENTS=$VITE_DEMO_PAYMENTS \
    VITE_KIOSK_URL=https://kiosk.deatsfood.com/ \
    VITE_MERCHANT_URL=https://kiosmerchant.deatsfood.com/
RUN node scripts/build-sites.mjs

FROM node:20-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY server/package.json server/package-lock.json ./
RUN npm ci --omit=dev
COPY server/src ./src
COPY server/scripts ./scripts
COPY server/seed ./seed
COPY server/assets ./assets
COPY --from=web /build/sites ./sites
RUN mkdir -p /app/uploads && chown node:node /app/uploads
ENV STATIC_ROOT=/app/sites PORT=3000 UPLOAD_DIR=/app/uploads
EXPOSE 3000
USER node
CMD ["node", "src/index.js"]
