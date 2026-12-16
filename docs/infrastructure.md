# Travelsta Infrastructure

This document describes the local Minikube infrastructure for Traefik,
PostgreSQL, Keycloak, and CockroachDB.

Keycloak always uses PostgreSQL for persistence. CockroachDB is an opt-in
workload for the application backend and is kept separate from `deploy-all`.

The local stack is **HTTP only**. There is no TLS, no HTTPS, no certificate
management, and the Traefik `websecure` entry point is disabled.

## Components

| Component | Responsibility |
| --- | --- |
| Traefik | HTTP entry point on port 80 and Ingress routing. |
| PostgreSQL | Dedicated Keycloak database. Internal ClusterIP only. |
| Keycloak | Identity and access management, backed by PostgreSQL. |
| Argo CD | GitOps continuous delivery UI and controller, HTTP only at `http://argocd.local`. |
| CockroachDB Operator | Opt-in operator for the CockroachDB cluster in namespace `cockroachdb`. |
| CockroachDB | Application database, two nodes in namespace `travelista`, Service `travelista-crdb`. |
| Frontend | Static React bundle in nginx, served at `http://travelista.local/`. |
| Backend (API) | Go Fiber API, routed at `http://travelista.local/api` on the same host. |

## Repository layout

```text
deploy/kubernetes/
├── helm/
│   ├── argocd/            # Argo CD chart wrapper + local HTTP values.yaml
│   ├── cockroachdb/
│   │   ├── cockroachdb-chart/          # CockroachDB cluster chart + values-local.yaml
│   │   └── cockroachdb-operator-chart/ # CockroachDB Operator chart + values-local.yaml
│   ├── keycloak/          # Keycloak chart + values-local.yaml
│   ├── postgresql/        # PostgreSQL chart + values-local.yaml
│   └── traefik/           # Traefik chart, CRDs, + values-local.yaml
├── resources/
│   ├── ingress/           # HTTP Ingress resources (Traefik dashboard, travelista)
│   ├── namespaces/        # argocd, infra, traefik, cockroachdb and travelista namespaces
│   ├── secrets/           # Safe *.example.yaml Secret templates only
├── k8s/
│   ├── frontend/          # Frontend plain Deployment and Service
│   └── backend/           # Backend plain ConfigMap, Deployment, Service, Ingress
└── scripts/               # Secret synchronisation and offline validation

docs/infrastructure.md
Makefile
```

## Namespaces and releases

| Component | Namespace | Helm release | Chart version | App version |
| --- | --- | --- | --- | --- |
| Traefik | `traefik` | `traefik` | `43.1.0` | `3.8.0` |
| PostgreSQL | `infra` | `postgresql` | `18.12.32` | `18.7.0` |
| Keycloak | `infra` | `keycloak` | `25.2.0` | `26.3.3` |
| CockroachDB Operator | `cockroachdb` | `cockroachdb-operator` | `1.2.0` | `1.2.0` |
| CockroachDB | `travelista` | `cockroachdb` | `26.4.3` | `26.4.2` |
| Argo CD | `argocd` | `argocd` | `0.3.0` (argo-cd `8.3.1`) | `v3.1.1` |

The frontend and the API are not part of the infrastructure release:

- Frontend: plain Kubernetes manifests in `deploy/kubernetes/k8s/frontend/`
  (namespace `travelista`, host `travelista.local`, path `/`). The Ingress is
  `deploy/kubernetes/resources/ingress/travelista-ingress.yaml`.
- API: plain Kubernetes manifests in `deploy/kubernetes/k8s/backend/` (same
  namespace and host, path `/api`). It consumes the existing Secret
  `travelista-backend-secret` and stays unready until CockroachDB is added to
  the cluster with the `travelista` database and the schema from
  `database/migrations/*.sql`. See `deploy/kubernetes/k8s/backend/README.md`.

The namespaces are created from
`deploy/kubernetes/resources/namespaces/argocd.yaml`,
`deploy/kubernetes/resources/namespaces/infra.yaml`,
`deploy/kubernetes/resources/namespaces/traefik.yaml`,
`deploy/kubernetes/resources/namespaces/cockroachdb.yaml`, and
`deploy/kubernetes/resources/namespaces/travelista.yaml` (`travelista`).

Argo CD is opt-in and separate from `deploy-all`. Its local values use HTTP
only: `server.insecure: "true"`, `httpRoute.enabled: false`, and a Traefik
`Ingress` on `argocd.local` using the `web` entry point with no TLS block. Dex,
notifications, and ApplicationSet are disabled locally to keep the Minikube
footprint small. The Travelista Argo CD Application is
`deploy/argocd/application.yaml`; it tracks
`https://github.com/MohamedAkramZidan/Travelista` branch `main`, syncing
`deploy/kubernetes/k8s` and `deploy/kubernetes/resources/ingress` into the
`travelista` namespace with automated prune/self-heal. Namespaces and Secrets
remain Makefile-managed.

## Deployment order

1. Validate local tools and configuration (`make infra-check`).
2. Create namespaces (`make infra-namespaces`).
3. Synchronise the PostgreSQL and Keycloak Secrets from environment variables
   (`make infra-secrets`).
4. Install Traefik CRDs.
5. Pre-flight the Traefik release identity and IngressClass ownership.
6. Deploy or upgrade Traefik (`make traefik-dashboard-deploy` applies the
   standalone dashboard Ingress).
7. Deploy or upgrade PostgreSQL.
8. Deploy or upgrade Keycloak.
9. Verify the result.

`make deploy-all` runs those steps in order and is safe to repeat: every step is
`helm upgrade --install` with a pinned namespace, `kubectl apply` of idempotent
manifests, or a read-only check. `make infra-deploy` is kept as an alias.
CockroachDB is intentionally not part of `deploy-all`.

## CockroachDB deployment (opt-in)

CockroachDB uses the CockroachDB Operator chart in namespace `cockroachdb` and
the cluster chart in namespace `travelista`. The local values keep TLS disabled,
configure one local node in region `us-east1`, and expose the SQL Service as
`travelista-crdb` (matching the backend DSN
`postgresql://root@travelista-crdb.travelista.svc.cluster.local:26257/travelista?sslmode=disable`).
`postInitSQL` is not used because it requires TLS; the database and migrations
are applied explicitly after the cluster is Ready.

Deployment order:

1. Apply namespaces: `make infra-namespaces` (creates `cockroachdb` and
   `travelista`, among others).
2. Install the Operator in `cockroachdb`: `make cockroachdb-operator-deploy`.
3. Wait for the Operator and its CRDs: `make cockroachdb-operator-wait`.
4. Install the CockroachDB cluster in `travelista`: `make cockroachdb-deploy`.
5. Wait for the CockroachDB pods and SQL endpoint: `make cockroachdb-wait`.
6. Create the `travelista` database and apply migrations `0001..0003`:
   `make cockroachdb-init`.
7. Create the backend Secret and deploy/restart the API:
   `make backend-deploy` (or `make backend-secret` then
   `kubectl -n travelista rollout restart deploy/travelista-api`).

`make cockroachdb-init` uses documented `kubectl exec` commands against a
CockroachDB pod: it runs `cockroach sql --insecure --host=127.0.0.1:26257 -e
"CREATE DATABASE IF NOT EXISTS travelista"` and then pipes
`database/migrations/0001_*.sql`, `0002_*.sql`, and `0003_*.sql` into
`cockroach sql --database=travelista`. No Kubernetes Job is created.

## Required tools

- `make`
- `helm` 4.x
- `kubectl`
- `minikube`
- `python3` with `PyYAML`
- `ansible-core` only for the optional legacy `ansible-*` targets

## Configuration

Copy the example environment files and replace every placeholder:

```bash
cp .env.example .env                                   # secret env vars (Git-ignored)
cp deploy/kubernetes/.env.example deploy/kubernetes/.env  # optional Makefile overrides (Git-ignored)
```

Both real `.env` files are Git-ignored. The process environment takes precedence
over the ignored root `.env` when syncing Secrets.

| Variable | Default | Purpose |
| --- | --- | --- |
| `INFRA_NAMESPACE` | `infra` | Namespace for PostgreSQL, Keycloak, and their Secrets. |
| `TRAVELISTA_NAMESPACE` | `travelista` | Namespace for the backend and its Secret. |
| `CRDB_OPERATOR_NAMESPACE` | `cockroachdb` | Namespace for the CockroachDB Operator. |
| `CRDB_NAMESPACE` | `travelista` | Namespace for the CockroachDB cluster and SQL Service. |
| `INFRA_CONTEXT` | `minikube` | Expected kubectl context. |
| `TRAEFIK_RELEASE` | `traefik` | Traefik Helm release name. |
| `POSTGRES_RELEASE` | `postgresql` | PostgreSQL Helm release name. |
| `KEYCLOAK_RELEASE` | `keycloak` | Keycloak Helm release name. |
| `CRDB_OPERATOR_RELEASE` | `cockroachdb-operator` | CockroachDB Operator Helm release name. |
| `CRDB_RELEASE` | `cockroachdb` | CockroachDB cluster Helm release name. |

Secret environment variables are listed in [Secrets](#secrets).

## Secrets

Environment variables are the source of truth for every Secret. Real secret
values are **not** stored in Helm values files, tracked YAML manifests, scripts,
the Makefile, or documentation. Keep only the safe `*.example.yaml` templates in
`deploy/kubernetes/resources/secrets/`.

Required environment variables (placeholders only in `.env.example`):

| Environment variable | Secret / key | Used by |
| --- | --- | --- |
| `POSTGRES_PASSWORD` | `postgresql-secret` / `postgres-password` | PostgreSQL admin user |
| `KEYCLOAK_DB_PASSWORD` | `postgresql-secret` / `password` | Keycloak PostgreSQL user |
| `KEYCLOAK_ADMIN_PASSWORD` | `keycloak-admin-secret` / `admin-password`, `travelista-backend-secret` / `KEYCLOAK_ADMIN_PASSWORD` | Keycloak bootstrap admin and backend admin API |
| `KEYCLOAK_CLIENT_SECRET` | `travelista-backend-secret` / `KEYCLOAK_CLIENT_SECRET` | Backend OIDC client authentication |
| `PAYMENT_WEBHOOK_SECRET` | `travelista-backend-secret` / `PAYMENT_WEBHOOK_SECRET` | Payment webhook signature verification |
| `K8S_API_DATABASE_URL` | `travelista-backend-secret` / `DATABASE_URL` | Backend CockroachDB DSN |
| `KEYCLOAK_ADMIN_CLIENT_SECRET` | `travelista-backend-secret` / `KEYCLOAK_ADMIN_CLIENT_SECRET` (optional; synced when set) | Admin client authentication when `KEYCLOAK_ADMIN_MODE=service_account` |

Secret names and keys are preserved exactly for `envFrom.secretRef` and the
Helm `existingSecret` references:

| Secret | Namespace | Keys | Consumed by |
| --- | --- | --- | --- |
| `postgresql-secret` | `infra` | `postgres-password`, `password` | PostgreSQL chart (`auth.existingSecret`) and Keycloak (`externalDatabase.existingSecret`) |
| `keycloak-admin-secret` | `infra` | `admin-password` | Keycloak chart (`auth.existingSecret`) |
| `travelista-backend-secret` | `travelista` | `DATABASE_URL`, `KEYCLOAK_CLIENT_SECRET`, `KEYCLOAK_ADMIN_PASSWORD`, `PAYMENT_WEBHOOK_SECRET` | Backend Deployment `envFrom.secretRef` |

Sync the Secrets safely from environment variables:

```bash
make infra-secrets    # postgresql-secret + keycloak-admin-secret (infra)
make backend-secret   # travelista-backend-secret (travelista)
make k8s-secrets      # all three Secrets
```

The Makefile targets call `deploy/kubernetes/scripts/sync-secrets.sh`. The script:

- validates that every required environment variable is set (non-empty) before
  running `kubectl`, listing only missing variable names and exiting non-zero;
- loads the ignored repository root `.env` only for variables not already set
  in the process environment;
- uses `kubectl create secret generic ... --from-literal=... --dry-run=client -o
  yaml | kubectl apply -f -` so values are never printed or written to tracked
  files;
- does not log secret values or include them in error messages.

`make backend-deploy` depends on `make backend-secret`, and `make deploy-all`
uses `make infra-secrets`. The Ansible role/playbook remain available as an
optional legacy path, but the Makefile deployment workflow uses environment
variables.

After Keycloak is configured, the Keycloak role also refreshes the repository
root `.env` (mode `0600`, `delegate_to: localhost`) with `KEYCLOAK_URL`,
`KEYCLOAK_ADMIN`, `KEYCLOAK_ADMIN_PASSWORD`, `KEYCLOAK_REALM` and the client
settings. `lineinfile` replaces the existing keys in place, so repeated runs
never duplicate entries.

## Argo CD (GitOps)

Argo CD is installed in namespace `argocd` from `deploy/kubernetes/helm/argocd`
and is exposed over plain HTTP at `http://argocd.local` through the existing
Traefik Ingress controller. It is intentionally not part of `deploy-all`.

```bash
make argocd-deploy
make argocd-application-deploy
```

The Argo CD Application `travelista` is defined in
`deploy/argocd/application.yaml`. It pulls
`https://github.com/MohamedAkramZidan/Travelista` at `main` and recurses through
`deploy/kubernetes/k8s` and `deploy/kubernetes/resources/ingress`, applying the
Travelista frontend/backend manifests and Ingresses to namespace `travelista`.
`syncPolicy` is automated with prune/self-heal and `CreateNamespace=false`;
namespaces and Secrets stay Makefile-managed.

Admin login uses username `admin`. Retrieve the initial password locally (do
not print or commit it):

```bash
kubectl -n argocd get secret argocd-initial-admin-secret \
  -o jsonpath='{.data.password}' | base64 -d
```

## HTTP access

Traefik exposes only the `web` entry point (service port 80).

Start `minikube tunnel` in a separate terminal before accessing Traefik through
the LoadBalancer. Map the hostname to the Traefik external IP:

```bash
kubectl get service traefik -n traefik
# Add the EXTERNAL-IP to /etc/hosts:
# <external-ip> keycloak.local
# <external-ip> traefik.local
# <external-ip> travelista.local
# <external-ip> argocd.local
```

Then open `http://keycloak.local`, the frontend at `http://travelista.local`, or
Argo CD at `http://argocd.local`.

The Traefik dashboard is a plain HTTP Ingress resource in
`deploy/kubernetes/resources/ingress/traefik-dashboard.yml`, routing
`http://traefik.local/dashboard` and `http://traefik.local/api` to the `traefik`
Service on port `8080`. It is the single source of truth for dashboard routing;
the Helm chart's `ingressRoute.dashboard` is intentionally disabled. Apply it
with:

```bash
make traefik-dashboard-deploy
# or: kubectl apply -f deploy/kubernetes/resources/ingress/traefik-dashboard.yml
```

No certificate is installed or trusted anywhere: the whole local stack speaks
plain HTTP by design.

## Makefile

| Target | Purpose |
| --- | --- |
| `make help` | Show available targets. |
| `make deploy-all` | Install or upgrade Traefik, PostgreSQL, and Keycloak (not CockroachDB); safe to repeat. |
| `make infra-check` | Validate tools, files, and the kubectl context. |
| `make infra-namespaces` | Create the `argocd`, `infra`, `traefik`, `cockroachdb`, and `travelista` namespaces. |
| `make infra-secrets` | Create/update PostgreSQL and Keycloak Secrets from env vars. |
| `make backend-secret` | Create/update `travelista-backend-secret` from env vars. |
| `make k8s-secrets` | Create/update all three Secrets from env vars. |
| `make infra-preflight` | Read-only cluster checks before deploying. |
| `make infra-verify` | Read-only checks after deploying. |
| `make traefik-crds` | Apply the Traefik CRDs. |
| `make traefik-deploy` | Deploy or upgrade Traefik (pre-flight included). |
| `make traefik-dashboard-deploy` | Apply the HTTP Traefik dashboard Ingress. |
| `make postgres-deploy` | Deploy or upgrade PostgreSQL. |
| `make keycloak-deploy` | Deploy or upgrade Keycloak. |
| `make argocd-deploy` | Deploy or upgrade Argo CD (HTTP-only via Traefik). |
| `make argocd-application-deploy` | Apply the Travelista Argo CD Application (`main` branch). |
| `make cockroachdb-operator-deploy` | Install/upgrade the CockroachDB Operator in `cockroachdb`. |
| `make cockroachdb-operator-wait` | Wait for the Operator deployment and CockroachDB CRDs. |
| `make cockroachdb-deploy` | Install/upgrade the CockroachDB cluster in `travelista`. |
| `make cockroachdb-wait` | Wait for CockroachDB pods and SQL readiness. |
| `make cockroachdb-init` | Create the `travelista` database and apply migrations `0001..0003`. |
| `make infra-deploy` | Deploy the complete infrastructure stack in dependency order. |
| `make infra-status` | Show namespaces, pods, services, PVCs, ingresses, and releases. |
| `make infra-validate` | Run offline Helm/YAML validation. |
| `make frontend-image` | Build the frontend image inside the Minikube node. |
| `make frontend-deploy` | Build and deploy the frontend (HTTP only). |
| `make backend-image` | Build the API image inside the Minikube node. |
| `make backend-deploy` | Build, sync the backend Secret from env vars, and deploy the API. |
| `make ansible-lint` | Lint the Ansible roles and playbooks. |
| `make ansible-syntax` | Syntax-check the playbooks; needs `ansible/.vault_pass`. |
| `make infra-cleanup` | Uninstall releases; requires `CONFIRM=yes`. |

Data deletion during cleanup is opt-in:

```bash
make infra-cleanup CONFIRM=yes
make infra-cleanup CONFIRM=yes DELETE_DATA=yes
```

The first command removes the Helm releases but keeps PVCs, Secrets,
namespaces, and CRDs. The second also deletes the PostgreSQL PVC and the
generated Secrets. CRDs and namespaces are never removed automatically.

## Traefik release identity and IngressClass ownership

`TRAEFIK_RELEASE` and `TRAEFIK_NAMESPACE` are pinned to `traefik`/`traefik` with
`override` in the Makefile. They cannot be changed by the environment,
`deploy/kubernetes/.env`, or a command-line assignment.

This is deliberate. Helm writes `meta.helm.sh/release-name` and
`meta.helm.sh/release-namespace` into every object it renders. Running
`helm upgrade --install traefik ...` without `--namespace traefik` makes Helm
treat it as release `traefik` in `default`, and it then refuses to import
`IngressClass/traefik`:

```
Invalid ownership metadata; annotation validation error:
key "meta.helm.sh/release-namespace" must equal "default": current value is "traefik"
```

`make traefik-deploy` therefore runs
`deploy/kubernetes/scripts/preflight.sh` first. The check is read-only and never
rewrites ownership annotations:

| Cluster state | Behaviour |
| --- | --- |
| `IngressClass/traefik` absent | passes; the chart creates it |
| owned by `traefik/traefik` | passes; annotations untouched |
| owned by another release or namespace | fails with the owner and the safe options |
| present without Helm annotations | fails; unmanaged resources are never imported silently |

When the class belongs to another Traefik installation, keep it out of this
chart explicitly:

```bash
make traefik-deploy TRAEFIK_MANAGE_INGRESS_CLASS=false
```

That renders the chart with `--set ingressClass.enabled=false`; the existing
class and its annotations are left alone. `--take-ownership` is intentionally
not used anywhere: it would rewrite the ownership metadata of a resource whose
lifecycle is not ours.

## Validate without deploying

```bash
make infra-validate
```

This runs `helm lint`, `helm template`, YAML parsing, and targeted checks for
Traefik, PostgreSQL, Keycloak, the CockroachDB Operator, and CockroachDB. It
never calls `kubectl apply`, `helm install`, or `helm upgrade`. The checks
enforce HTTP-only routing, internal ClusterIP workloads for PostgreSQL and
Keycloak, the two-node CockroachDB rendering and `travelista-crdb` Service, the
Keycloak NetworkPolicy rule allowing the backend, the dashboard Ingress,
safe Secret examples, and valid standalone manifests.

Cluster-side checks are separate and read-only:

```bash
make infra-preflight   # before deploying: context, namespaces, release, ownership
make infra-verify      # after deploying: release, endpoints, ownership, workloads
make ansible-lint      # roles and playbooks (playbooks need .vault_pass)
make ansible-syntax    # ansible-playbook --syntax-check, needs ansible/.vault_pass
```

## Automation scope

The Makefile and this document describe the local Kubernetes deployment. The
Ansible files under `ansible/` remain available as an optional legacy path for
provisioning and Vault-backed Secret sync; see `ansible/README.md`. They are
not invoked by the local infrastructure or secret targets.

## Local versus production

The local values are intentionally simple:

- Plain HTTP everywhere, with no certificates.
- A single PostgreSQL instance in the cluster.
- A Minikube LoadBalancer tunnel and `/etc/hosts` names.

For production:

- Terminate TLS at the ingress with a trusted certificate workflow.
- Use a managed PostgreSQL service with TLS and automated backups.
- Restrict the Keycloak admin interface.
- Use external DNS instead of `/etc/hosts`.
- Store secrets in an external secret manager or encrypted GitOps workflow.
