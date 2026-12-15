# Travelsta Infrastructure

This document describes the local Minikube infrastructure for Traefik,
PostgreSQL, and Keycloak.

Keycloak always uses PostgreSQL for persistence.

The local stack is **HTTP only**. There is no TLS, no HTTPS, no certificate
management, and the Traefik `websecure` entry point is disabled.

## Components

| Component | Responsibility |
| --- | --- |
| Traefik | HTTP entry point on port 80 and Ingress routing. |
| PostgreSQL | Dedicated Keycloak database. Internal ClusterIP only. |
| Keycloak | Identity and access management, backed by PostgreSQL. |

## Repository layout

```text
deploy/kubernetes/
├── helm/
│   ├── keycloak/          # Keycloak chart + values-local.yaml
│   ├── postgresql/        # PostgreSQL chart + values-local.yaml
│   └── traefik/           # Traefik chart, CRDs, + values-local.yaml
├── resources/
│   ├── ingress/           # HTTP Ingress resources (Traefik dashboard)
│   ├── namespaces/        # infra and traefik namespaces
│   └── secrets/           # Secret examples only
└── scripts/               # Secret generation and offline validation

docs/infrastructure.md
Makefile
```

## Namespaces and releases

| Component | Namespace | Helm release | Chart version | App version |
| --- | --- | --- | --- | --- |
| Traefik | `traefik` | `traefik` | `43.1.0` | `3.8.0` |
| PostgreSQL | `infra` | `postgresql` | `18.12.32` | `18.7.0` |
| Keycloak | `infra` | `keycloak` | `25.2.0` | `26.3.3` |

The namespaces are created from
`deploy/kubernetes/resources/namespaces/infra.yaml` and
`deploy/kubernetes/resources/namespaces/traefik.yaml`.

## Deployment order

1. Validate local tools and configuration (`make infra-check`).
2. Create namespaces.
3. Synchronise the PostgreSQL and Keycloak Secrets from Ansible Vault.
4. Install Traefik CRDs.
5. Pre-flight the Traefik release identity and IngressClass ownership.
6. Deploy or upgrade Traefik.
7. Deploy or upgrade PostgreSQL.
8. Deploy or upgrade Keycloak.
9. Verify the result.

`make deploy-all` runs those steps in order and is safe to repeat: every step is
`helm upgrade --install` with a pinned namespace, `kubectl apply` of idempotent
manifests, or a read-only check. `make infra-deploy` is kept as an alias.

## Required tools

- `make`
- `ansible-core` (secret synchronisation)
- `helm` 4.x
- `kubectl`
- `minikube`
- `python3` with `PyYAML`

## Configuration

Copy the example environment file and replace every placeholder:

```bash
cp deploy/kubernetes/.env.example deploy/kubernetes/.env
```

The real `deploy/kubernetes/.env` is Git-ignored.

| Variable | Default | Purpose |
| --- | --- | --- |
| `INFRA_NAMESPACE` | `infra` | Namespace for PostgreSQL, Keycloak, and their Secrets. |
| `TRAEFIK_NAMESPACE` | `traefik` | Namespace for Traefik. |
| `INFRA_CONTEXT` | `minikube` | Expected kubectl context. |
| `TRAEFIK_RELEASE` | `traefik` | Traefik Helm release name. |
| `POSTGRES_RELEASE` | `postgresql` | PostgreSQL Helm release name. |
| `KEYCLOAK_RELEASE` | `keycloak` | Keycloak Helm release name. |

Infrastructure passwords are **not** part of this file. They live in Ansible
Vault; see [Secrets](#secrets).

## Secrets

Ansible Vault is the single source of truth for every infrastructure password.
No password is stored in a Helm values file, a tracked YAML file, a script, or a
command line.

| Vault file | Variable | Used by |
| --- | --- | --- |
| `ansible/vault/database.yml` | `postgres_admin_password` | `postgresql-secret` key `postgres-password`; the PostgreSQL Ansible role |
| `ansible/vault/database.yml` | `keycloak_db_password` | `postgresql-secret` key `password`; the Keycloak database user |
| `ansible/vault/keycloak.yml` | `keycloak_admin_password` | `keycloak-admin-secret` key `admin-password`; Keycloak bootstrap admin |
| `ansible/vault/keycloak.yml` | `keycloak_system_admin_password` | the realm-level `sys_admin` account |

`make infra-secrets` loads those files and applies two Secrets:

| Secret | Namespace | Keys | Consumed by |
| --- | --- | --- | --- |
| `postgresql-secret` | `infra` | `postgres-password`, `password` | PostgreSQL chart (`auth.existingSecret`) and Keycloak (`externalDatabase.existingSecret`) |
| `keycloak-admin-secret` | `infra` | `admin-password` | Keycloak chart (`auth.existingSecret`) |

The role behind it (`ansible/roles/k8s_secrets`) is declarative:

- absent Secrets are created;
- identical Secrets are left untouched (`changed=0`, no new revision);
- a Secret whose stored value differs from Vault is **not** overwritten by
  default, because the running pods still use the stored password. The run stops
  with the affected Secret names and the deliberate opt-in
  (`-e k8s_secrets_allow_password_change=true`);
- after applying, it reads both Secrets back and compares the stored base64
  payloads with the Vault values, so a match is verified without printing
  anything;
- it never deletes a Secret, PVC, namespace, database, or Helm release.

Run it with:

```bash
make infra-secrets                       # uses ansible/.vault_pass when present
cd ansible && ansible-playbook playbooks/k8s_secrets.yml --ask-vault-pass
```

After Keycloak is configured, the Keycloak role also refreshes the repository
root `.env` (mode `0600`, `delegate_to: localhost`) with `KEYCLOAK_URL`,
`KEYCLOAK_ADMIN`, `KEYCLOAK_ADMIN_PASSWORD`, `KEYCLOAK_REALM` and the client
settings. `lineinfile` replaces the existing keys in place, so repeated runs
never duplicate entries.

## HTTP access

Traefik exposes only the `web` entry point (service port 80).

Start `minikube tunnel` in a separate terminal before accessing Traefik through
the LoadBalancer. Map the hostname to the Traefik external IP:

```bash
kubectl get service traefik -n traefik
# Add the EXTERNAL-IP to /etc/hosts:
# <external-ip> keycloak.local
```

Then open `http://keycloak.local`.

No certificate is installed or trusted anywhere: the whole local stack speaks
plain HTTP by design.

## Makefile

| Target | Purpose |
| --- | --- |
| `make help` | Show available targets. |
| `make deploy-all` | Install or upgrade the whole stack; safe to repeat. |
| `make infra-check` | Validate tools, files, and the kubectl context. |
| `make infra-namespaces` | Create the `infra` and `traefik` namespaces. |
| `make infra-secrets` | Create/update PostgreSQL and Keycloak Secrets. |
| `make infra-preflight` | Read-only cluster checks before deploying. |
| `make infra-verify` | Read-only checks after deploying. |
| `make traefik-crds` | Apply the Traefik CRDs. |
| `make traefik-deploy` | Deploy or upgrade Traefik (pre-flight included). |
| `make postgres-deploy` | Deploy or upgrade PostgreSQL. |
| `make keycloak-deploy` | Deploy or upgrade Keycloak. |
| `make infra-deploy` | Deploy the complete stack in dependency order. |
| `make infra-status` | Show namespaces, pods, services, PVCs, ingresses, and releases. |
| `make infra-validate` | Run offline Helm/YAML validation. |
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

This runs `helm lint`, `helm template`, YAML parsing, and targeted checks. It
never calls `kubectl apply`, `helm install`, or `helm upgrade`. The checks
enforce HTTP-only routing, internal ClusterIP workloads for PostgreSQL and
Keycloak, the expected namespace set, and valid standalone manifests.

Cluster-side checks are separate and read-only:

```bash
make infra-preflight   # before deploying: context, namespaces, release, ownership
make infra-verify      # after deploying: release, endpoints, ownership, workloads
make ansible-lint      # roles and playbooks (playbooks need .vault_pass)
make ansible-syntax    # ansible-playbook --syntax-check, needs ansible/.vault_pass
```

## Automation scope

The Makefile and this document describe the local Kubernetes deployment. The
Ansible files under `ansible/` provision the PostgreSQL database and Keycloak
realm used by this stack; see `ansible/README.md`. They are not invoked by the
local infrastructure targets.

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
