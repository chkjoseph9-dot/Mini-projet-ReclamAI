FROM node:20-alpine

WORKDIR /app

# Installation des dépendances de production
COPY package*.json ./
RUN npm ci --omit=dev

# Copie du code source backend
COPY . .

ENV NODE_ENV=production
EXPOSE 5000

CMD ["node", "server.js"]
