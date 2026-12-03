# syntax=docker/dockerfile:1

FROM node:24-alpine
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .

# sets process.env.PORT
ENV PORT=3000
ENV NODE_ENV=development

# documents that the container listens on port 3000
EXPOSE 3000

# Run as the image's unprivileged `node` user, not root. The app only reads /app (files stay owned by root).
USER node

CMD ["npm", "run", "dev"]
