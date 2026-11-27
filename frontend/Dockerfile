# --- build the React app ---
FROM node:22-alpine AS build
WORKDIR /src
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# Same-origin deployment: the API is served under /api by Caddy, so no API URL is baked in.
RUN npm run build

# --- serve with Caddy (static files + reverse proxy + automatic HTTPS) ---
FROM caddy:2-alpine
COPY --from=build /src/dist /srv
