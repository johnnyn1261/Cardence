# =============================================================================
# Stage 1: Build the React application
# =============================================================================
# WHY alpine? Alpine Linux is ~5MB vs ~100MB for Debian-based images.
# Smaller images = faster pulls, smaller attack surface, less disk on your
# Raspberry Pi cluster. The trade-off (musl vs glibc) doesn't matter for
# Node.js/npm since Node ships its own libc bindings.
FROM node:22-alpine AS build

WORKDIR /app

# WHY copy package.json and package-lock.json FIRST?
# Docker layer caching: these files change far less often than source code.
# By copying them in their own layer and running `npm ci`, Docker can cache
# the entire node_modules install. Subsequent builds that only change source
# code skip the expensive npm install step entirely.
COPY package.json package-lock.json ./

# WHY npm ci instead of npm install?
# - `npm ci` does a CLEAN install from the lockfile — it deletes any existing
#   node_modules and installs exact versions from package-lock.json.
# - `npm install` may mutate package-lock.json and resolve different versions.
# - In CI/CD and Docker builds, reproducibility is king. `npm ci` guarantees
#   the same dependency tree every time.
# --production=false ensures devDependencies (Vite, ESLint, etc.) are installed,
# since they are needed to run `npm run build`.
RUN npm ci --production=false

COPY . .
RUN npm run build

# =============================================================================
# Stage 2: Serve the built static files with Nginx
# =============================================================================
# WHY multi-stage build?
# The final production image contains ONLY Nginx and the compiled static files.
# Node.js, npm, node_modules, source code — none of it ships to production.
# Result: ~25MB final image instead of ~1GB with Node.js + node_modules.
# This also eliminates an entire class of supply-chain vulnerabilities from
# dev dependencies that never need to exist at runtime.
FROM nginx:alpine AS production

COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

# WHY "daemon off;"?
# By default, Nginx forks a master process and daemonizes into the background.
# Docker expects the main process (PID 1) to stay in the foreground — if it
# exits, Docker thinks the container has stopped. "daemon off;" keeps Nginx
# in the foreground so Docker can manage its lifecycle (health checks, signals,
# restart policies) correctly.
CMD ["nginx", "-g", "daemon off;"]
