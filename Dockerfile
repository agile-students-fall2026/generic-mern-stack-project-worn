# #188 builds the react front-end, then runs the Express API, which serves it.

FROM node:22-alpine AS front-end
WORKDIR /app/front-end
COPY front-end/package*.json ./
RUN npm install
COPY front-end/ ./
RUN npm run build


FROM node:22-alpine
ENV NODE_ENV=production
WORKDIR /app/back-end
COPY back-end/package*.json ./
RUN npm install --omit=dev
COPY back-end/ ./
COPY --from=front-end /app/front-end/dist /app/front-end/dist

RUN mkdir -p public/uploads && chown -R node:node public/uploads
USER node
EXPOSE 3000
CMD ["node", "server.js"]