# syntax=docker/dockerfile:1

# --- Build the static bundle --------------------------------------------------
FROM node:22-alpine AS build

WORKDIR /app

# Vite inlines this at build time, so it must be the URL the *browser* uses.
ARG VITE_API_BASE_URL=http://localhost:8000
ENV VITE_API_BASE_URL=${VITE_API_BASE_URL}

# Install dependencies first so the layer is cached until the lockfile changes.
COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

# --- Serve the bundle ----------------------------------------------------------
# The unprivileged image listens on 8080 and runs as uid 101, so the container
# never needs root and no capabilities are required.
FROM nginxinc/nginx-unprivileged:1.27-alpine

COPY --from=build --chown=101:101 /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/healthz >/dev/null || exit 1

CMD ["nginx", "-g", "daemon off;"]
