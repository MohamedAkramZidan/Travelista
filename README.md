# Travelista

Distributed travel booking system: React frontend, Go API, Keycloak identity
and a three-node CockroachDB cluster.

## Run it

```bash
cp .env.example .env      # fill in the Keycloak secrets
make crdb-up              # three-node CockroachDB + migrations
make backend-run          # API on http://localhost:8000
make frontend-dev         # UI on http://localhost:5173
```

`make stack-up` runs the legacy three-node CockroachDB compose file. For the
dedicated single-node local stack, see [Local Docker Compose stack](#local-docker-compose-stack).
`make help` lists every target.

Documentation:

- [`docs/backend.md`](docs/backend.md) - API, Keycloak, retries, idempotency, failover, tests
- [`docs/infrastructure.md`](docs/infrastructure.md) - Kubernetes, Helm, Ansible, secrets
- [`docs/system-visualizer.html`](docs/system-visualizer.html) - offline interactive system map and guided request traces

## Local Docker Compose stack

The complete application can run locally without Kubernetes using
`docker-compose.local.yml`: single-node CockroachDB (insecure, persistent
volume), idempotent database initialization/migrations `0001..0003`,
PostgreSQL + Keycloak, a one-shot Keycloak realm/client provisioning job, the Go
API, and the production Vite build served by nginx. Secrets are read from the
Git-ignored root `.env`; the backend uses the internal Compose DSN
`postgresql://root@cockroachdb:26257/travelista?sslmode=disable`.

```bash
# Start the whole stack (builds API + frontend images)
docker compose -f docker-compose.local.yml up -d --build

# Status / health
docker compose -f docker-compose.local.yml ps

# Follow logs (all services, or specific ones)
docker compose -f docker-compose.local.yml logs -f
docker compose -f docker-compose.local.yml logs -f api keycloak-init cockroachdb-init

# Stop without removing containers, or remove containers while preserving volumes
docker compose -f docker-compose.local.yml stop
docker compose -f docker-compose.local.yml down

# Re-run migrations safely (idempotent)
docker compose -f docker-compose.local.yml run --rm cockroachdb-init
```

Do **not** use `docker compose down -v`; the named volumes
`travelista-local_cockroachdb-data` and `travelista-local_postgres-data` hold
local database state.

Local endpoints:

| Service | URL / endpoint |
| --- | --- |
| Frontend | `http://localhost:5173` (or `http://localhost:${FRONTEND_HOST_PORT}`) |
| Backend API | `http://localhost:8000` (`/healthz`, `/readyz`, `/api/v1/...`) |
| Keycloak | `http://localhost:8180` (admin console at `/admin/`) |
| CockroachDB SQL | `localhost:26257` (database `travelista`, user `root`, insecure) |
| CockroachDB UI | `http://localhost:8090` |
| Keycloak PostgreSQL | `127.0.0.1:5432` (host port from `POSTGRES_HOST_PORT`) |

Convenience Makefile targets: `make local-up`, `make local-ps`,
`make local-logs`, `make local-crdb-sql`, `make local-init`, `make local-down`.

## Infrastructure

The Kubernetes deployment (Traefik, PostgreSQL, Keycloak, and the optional
CockroachDB Operator/CockroachDB charts) is managed with Helm and plain
manifests. Real secrets live only in ignored local files or environment
variables and are synchronised into Kubernetes Secrets with `make k8s-secrets`.
The local application stack uses docker compose and does not touch the cluster.

## Tests

```bash
make backend-test        # Go unit + CockroachDB integration tests
make frontend-typecheck  # TypeScript
make infra-validate      # Helm lint/render checks
```
