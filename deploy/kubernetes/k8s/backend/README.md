# Backend on Kubernetes (HTTP only)

Plain manifests for the Travelista Go API (`backend/`), matching the frontend
setup in `deploy/kubernetes/k8s/frontend/`. No Helm chart.

| Item | Value |
| --- | --- |
| Namespace | `travelista` |
| Image | `travelista-api:dev` (built into the Minikube node) |
| Route | `http://travelista.local/api` (same host as the SPA) |
| Ingress class | `traefik` |
| Replicas | 1 |
| Container port | `8080` |
| Service port | `80` |

## Resources

One file per object, applied together with `kubectl apply -f`:

| File | Object | Purpose |
| --- | --- | --- |
| `configmap.yaml` | ConfigMap | non-secret environment settings |
| `deployment.yaml` | Deployment | 1 replica, non-root, read-only root filesystem, `/healthz` + `/readyz` probes |
| `service.yaml` | Service | ClusterIP `travelista-api` on port 80 |
| `ingress.yaml` | Ingress | `/api` on `travelista.local` → service, HTTP only |

The pod uses the default ServiceAccount with `automountServiceAccountToken:
false`; there is no ServiceAccount, PodDisruptionBudget, or Namespace manifest
here (the `travelista` Namespace lives in
`deploy/kubernetes/resources/namespaces/travelista.yaml`).

## Secrets

Sensitive values come from the existing Secret `travelista-backend-secret`
through `envFrom.secretRef`; every key is an environment variable name:

| Key | Source |
| --- | --- |
| `DATABASE_URL` | CockroachDB SQL endpoint |
| `KEYCLOAK_CLIENT_SECRET` | `travelista-client` secret |
| `KEYCLOAK_ADMIN_PASSWORD` | master realm admin password |
| `PAYMENT_WEBHOOK_SECRET` | shared webhook signing secret |

Create/update it from environment variables (with the ignored repository root
`.env` as a local fallback); the safe example lives at
`deploy/kubernetes/resources/secrets/backend-secret.example.yaml`:

```bash
make backend-secret
# or: ./deploy/kubernetes/scripts/sync-secrets.sh --backend
```

Required variables are `K8S_API_DATABASE_URL`, `KEYCLOAK_CLIENT_SECRET`,
`KEYCLOAK_ADMIN_PASSWORD`, and `PAYMENT_WEBHOOK_SECRET`; optional
`KEYCLOAK_ADMIN_CLIENT_SECRET` is synced when set. The script uses
`kubectl create secret ... --from-literal=...` and never prints values.

## CockroachDB dependency

The database is deployed separately with the opt-in CockroachDB targets; the
API starts only when `DATABASE_URL` resolves, and readiness uses `/readyz`, so
the pod stays not-ready until CockroachDB exists at
`travelista-crdb.travelista.svc.cluster.local:26257` (or `DATABASE_URL` is
updated to the real SQL service). The schema is not created by the API: the
`travelista` database and `database/migrations/*.sql` must be applied as well
(see `make cockroachdb-init` in `docs/infrastructure.md`).

## Deploy

```bash
make backend-deploy      # builds travelista-api:dev, syncs the Secret from env vars, applies the manifests
```

or by hand:

```bash
docker build -t travelista-api:dev backend
minikube image load travelista-api:dev
make backend-secret
kubectl apply -f deploy/kubernetes/k8s/backend
kubectl -n travelista rollout restart deploy/travelista-api
```
