FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production \
    DATA_DIR=/data
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY bot.js draw.js ./
CMD ["node", "bot.js"]
