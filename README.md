# 🎧 cardence

**Audio-powered flashcards for immersive language learning.**

cardence is a full-stack flashcard application that pairs text with audio clips, enabling learners to build listening comprehension alongside vocabulary. Built with **Spring Boot**, **React**, **PostgreSQL**, and **MinIO**, the entire stack runs in Docker for one-command setup.

---

## Architecture

```mermaid
graph LR
    subgraph Docker Network
        FE["Frontend<br/>(React + Nginx)"]
        BE["Backend<br/>(Spring Boot)"]
        PG["PostgreSQL 16"]
        S3["MinIO<br/>(S3-compatible)"]
    end

    User((User)) -->|":3000"| FE
    FE -->|"reverse proxy<br/>/api/*"| BE
    BE --> PG
    BE --> S3
    User -.->|":9001 (dev)"| S3
```

---

## Prerequisites

| Tool              | Version  |
| ----------------- | -------- |
| Docker            | 24+      |
| Docker Compose v2 | 2.20+    |

---

## Quick Start

```bash
# 1. Clone the repository
git clone https://github.com/your-org/cardence.git
cd cardence

# 2. Create your environment file
cp .env.example .env
# Edit .env and replace placeholder passwords with real secrets

# 3. Build and run everything
docker compose up --build
```

The app is now running at **http://localhost:3000** 🚀

---

## Development Mode

For hot-reload and debug ports, layer the dev overrides:

```bash
docker compose -f docker-compose.yml -f docker-compose.dev.yml up --build
```

| Feature              | Detail                                  |
| -------------------- | --------------------------------------- |
| Backend hot-reload   | Spring DevTools + mounted `src/`        |
| Frontend HMR         | Vite dev server on `:5173` → host 3000  |
| Java remote debug    | JDWP on port `5005`                     |

---

## Service URLs

| Service          | URL                          | Notes                   |
| ---------------- | ---------------------------- | ----------------------- |
| Frontend         | http://localhost:3000         | Main application        |
| MinIO Console    | http://localhost:9001         | Object storage admin    |
| PostgreSQL       | `localhost:5432`             | Connect via pgAdmin etc |
| Backend API      | http://localhost:8080         | Dev mode only           |

---

## Project Structure

```
cardence/
├── backend/              # Spring Boot API
│   ├── Dockerfile
│   ├── Dockerfile.dev
│   └── src/
├── frontend/             # React + Vite app
│   ├── Dockerfile
│   ├── Dockerfile.dev
│   └── src/
├── infra/
│   └── minio-init/
│       └── init.sh       # One-shot bucket creation
├── docker-compose.yml    # Production-like base
├── docker-compose.dev.yml# Dev overrides
├── .env.example          # Template env vars
├── .gitignore
└── README.md
```

---

## License

MIT

