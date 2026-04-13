# ============================================================
# Multi-stage Dockerfile for the React/Vite frontend.
#
# Stage 1 (build): Installs npm deps and builds the static bundle.
# Stage 2 (runtime): Serves the bundle with nginx, proxying /api
#                    requests to the backend container.
#
# The final image is under 50MB.
# ============================================================

# ---------- Stage 1: Build ----------
FROM node:20-alpine AS build

WORKDIR /app

# Copy package files first for better layer caching
COPY package.json package-lock.json ./
RUN npm ci

# Copy source and build the Vite production bundle (/app/dist)
COPY . .
RUN npm run build

# ---------- Stage 2: Runtime ----------
FROM nginx:alpine

# Custom nginx config: serves the SPA with client-side routing support
# and proxies /api/* requests to the backend service.
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Copy the built static files into nginx's webroot
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
