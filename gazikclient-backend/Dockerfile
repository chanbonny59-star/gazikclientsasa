FROM node:22-alpine
WORKDIR /app
COPY server.js package.json ./
ENV HOST=0.0.0.0
ENV PORT=8787
ENV GAZIK_DATA_DIR=/data
VOLUME ["/data"]
EXPOSE 8787
CMD ["node","server.js"]
