FROM node:20-alpine
WORKDIR /app
COPY --chown=node:node . .
USER node
EXPOSE 3457
CMD ["node", "server.js"]
