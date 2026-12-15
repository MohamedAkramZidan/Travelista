![Travelista Logo](<logo.png>)

# Travelsta

Distributed travel booking system.

## Infrastructure

The local Minikube infrastructure consists of:

- **Traefik** — HTTP ingress controller (no TLS locally).
- **PostgreSQL** — dedicated database for Keycloak.
- **Keycloak** — identity and access management.

The local stack is HTTP only: `http://keycloak.local`. There is no TLS, no
certificate management, and Traefik's `websecure` entry point is disabled.

Deploy or re-deploy the whole stack with `make deploy-all` (safe to repeat).
Infrastructure passwords live in Ansible Vault (`ansible/vault/*.yml`) and are
synchronised into Kubernetes Secrets by `make infra-secrets`.

See [`docs/infrastructure.md`](docs/infrastructure.md) for the architecture,
namespace layout, deployment order, Makefile usage, and validation commands.
