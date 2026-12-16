FROM node:22-bookworm-slim AS frontend
WORKDIR /app/front-end
COPY front-end/package.json ./
RUN npm install --no-audit --no-fund
COPY front-end/index.html front-end/vite.config.js ./
COPY front-end/public ./public
COPY front-end/src ./src
RUN npm run build

FROM node:22-bookworm-slim
ENV NODE_ENV=production
WORKDIR /app/back-end
COPY back-end/package.json ./
RUN npm install --omit=dev --no-audit --no-fund && npm cache clean --force
COPY back-end/*.js ./
COPY back-end/data ./data
COPY back-end/middleware ./middleware
COPY back-end/models ./models
COPY back-end/routes ./routes
COPY back-end/utils ./utils
COPY back-end/public/favicon.svg ./public/
COPY back-end/public/images ./public/images
RUN mkdir -p public/uploads && chown node:node public/uploads
COPY --from=frontend /app/front-end/dist /app/front-end/dist
USER node
EXPOSE 3000
CMD ["node", "server.js"]
