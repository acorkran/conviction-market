# Verum Frontend - Container
# Uses host-built .next output due to Docker build environment issue
# where Next.js's CSS pipeline and HTML rendering break
FROM node:20-alpine

RUN apk add --no-cache libc6-compat
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

# Copy app source and pre-built .next output
COPY app ./app
COPY components ./components
COPY hooks ./hooks
COPY lib ./lib
COPY public ./public
COPY types ./types
COPY next.config.js postcss.config.js tailwind.config.ts tsconfig.json next-env.d.ts ./
COPY .next ./.next

ENV NEXT_TELEMETRY_DISABLED=1
ENV NODE_ENV=production

EXPOSE 3000
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

HEALTHCHECK --interval=30s --timeout=10s --start-period=15s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://127.0.0.1:3000/ || exit 1

CMD ["npx", "next", "start"]
