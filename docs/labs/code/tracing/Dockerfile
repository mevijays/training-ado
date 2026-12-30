FROM node:24-alpine
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY *.js ./
USER 1000
CMD ["node", "--require", "./telemetry.js", "shop.js"]
