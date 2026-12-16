# Exemplo fictício (propositalmente inchado) para o ARA 773 analisar.
FROM node:latest
WORKDIR /app
COPY . .
RUN apt-get update
RUN apt-get install -y python3 make g++
RUN npm install
ADD config.json /app/config.json
ENV NODE_ENV=production
EXPOSE 3000
CMD ["node", "servidor.js"]
