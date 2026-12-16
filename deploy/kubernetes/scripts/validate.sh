#!/usr/bin/env bash
# Offline validation for the Travelsta Kubernetes/Helm infrastructure.
# This script never contacts a Kubernetes cluster.
#
# The local Minikube setup is HTTP only: Traefik exposes the `web` entry point
# and the remaining services (PostgreSQL, Keycloak) are internal ClusterIP
# workloads behind it.
set -euo pipefail

script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
repo_root="$(cd "${script_dir}/../../.." && pwd)"
helm_bin="${HELM:-helm}"
tmp_dir="$(mktemp -d)"
trap 'rm -rf "${tmp_dir}"' EXIT

traefik_chart="${repo_root}/deploy/kubernetes/helm/traefik"
postgresql_chart="${repo_root}/deploy/kubernetes/helm/postgresql"
keycloak_chart="${repo_root}/deploy/kubernetes/helm/keycloak"
argocd_chart="${repo_root}/deploy/kubernetes/helm/argocd"
cockroachdb_operator_chart="${repo_root}/deploy/kubernetes/helm/cockroachdb/cockroachdb-operator-chart"
cockroachdb_chart="${repo_root}/deploy/kubernetes/helm/cockroachdb/cockroachdb-chart"

traefik_values="${traefik_chart}/values-local.yaml"
postgresql_values="${postgresql_chart}/values-local.yaml"
keycloak_values="${keycloak_chart}/values-local.yaml"
argocd_values="${argocd_chart}/values.yaml"
cockroachdb_operator_values="${cockroachdb_operator_chart}/values-local.yaml"
cockroachdb_values="${cockroachdb_chart}/values-local.yaml"

"${helm_bin}" lint "${traefik_chart}" \
  -f "${traefik_values}" --namespace traefik
"${helm_bin}" lint "${postgresql_chart}" \
  -f "${postgresql_values}" --namespace infra
"${helm_bin}" lint "${keycloak_chart}" \
  -f "${keycloak_values}" --namespace infra
"${helm_bin}" lint "${argocd_chart}" \
  -f "${argocd_values}" --namespace argocd
"${helm_bin}" lint "${cockroachdb_operator_chart}" \
  -f "${cockroachdb_operator_values}" --namespace cockroachdb
"${helm_bin}" lint "${cockroachdb_chart}" \
  -f "${cockroachdb_values}" --namespace travelista

"${helm_bin}" template traefik "${traefik_chart}" \
  -f "${traefik_values}" --namespace traefik --include-crds \
  > "${tmp_dir}/traefik.yaml"
"${helm_bin}" template postgresql "${postgresql_chart}" \
  -f "${postgresql_values}" --namespace infra \
  > "${tmp_dir}/postgresql.yaml"
"${helm_bin}" template keycloak "${keycloak_chart}" \
  -f "${keycloak_values}" --namespace infra \
  > "${tmp_dir}/keycloak.yaml"
"${helm_bin}" template argocd "${argocd_chart}" \
  -f "${argocd_values}" --namespace argocd \
  > "${tmp_dir}/argocd.yaml"
"${helm_bin}" template cockroachdb-operator "${cockroachdb_operator_chart}" \
  -f "${cockroachdb_operator_values}" --namespace cockroachdb \
  > "${tmp_dir}/cockroachdb-operator.yaml"
"${helm_bin}" template cockroachdb "${cockroachdb_chart}" \
  -f "${cockroachdb_values}" --namespace travelista \
  > "${tmp_dir}/cockroachdb.yaml"

python3 - "${repo_root}" "${tmp_dir}" <<'PY'
from __future__ import annotations

import pathlib
import sys

import yaml

repo_root = pathlib.Path(sys.argv[1])
tmp_dir = pathlib.Path(sys.argv[2])


def load_docs(path: pathlib.Path) -> list[dict]:
    try:
        docs = list(yaml.safe_load_all(path.read_text()))
    except Exception as exc:  # noqa: BLE001 - validation script
        raise SystemExit(f"YAML parse failed for {path}: {exc}") from exc
    return [doc for doc in docs if isinstance(doc, dict)]


def named(docs: list[dict], kind: str, name: str) -> dict:
    for doc in docs:
        if doc.get("kind") == kind and doc.get("metadata", {}).get("name") == name:
            return doc
    raise AssertionError(f"missing {kind}/{name}")


traefik = load_docs(tmp_dir / "traefik.yaml")
postgresql = load_docs(tmp_dir / "postgresql.yaml")
keycloak = load_docs(tmp_dir / "keycloak.yaml")
argocd = load_docs(tmp_dir / "argocd.yaml")
cockroachdb_operator = load_docs(tmp_dir / "cockroachdb-operator.yaml")
cockroachdb = load_docs(tmp_dir / "cockroachdb.yaml")

# Traefik: HTTP only. The `websecure` entry point must stay disabled.
traefik_service = named(traefik, "Service", "traefik")
ports = {port["name"]: port["port"] for port in traefik_service["spec"]["ports"]}
assert ports.get("web") == 80, ports
assert "websecure" not in ports, ports
assert traefik_service["spec"]["type"] == "LoadBalancer"

traefik_deployment = named(traefik, "Deployment", "traefik")
traefik_args = traefik_deployment["spec"]["template"]["spec"]["containers"][0]["args"]
assert any(arg.startswith("--entryPoints.web.address=:8000") for arg in traefik_args)
assert not any("websecure" in arg for arg in traefik_args), traefik_args

# PostgreSQL and Keycloak must render as internal ClusterIP workloads.
for name, docs in (("postgresql", postgresql), ("keycloak", keycloak)):
    statefulset_or_deployment = [
        doc for doc in docs if doc.get("kind") in {"StatefulSet", "Deployment"}
    ]
    assert statefulset_or_deployment, f"{name} rendered no workload"

    services = [doc for doc in docs if doc.get("kind") == "Service"]
    assert services, f"{name} rendered no Service"
    for service in services:
        assert service["spec"].get("type", "ClusterIP") == "ClusterIP", service["metadata"]

# Keycloak: the API in namespace travelista must be allowed to reach port 8080.
keycloak_policy = named(keycloak, "NetworkPolicy", "keycloak")
backend_rule_found = False
for rule in keycloak_policy["spec"].get("ingress", []):
    ports = {port.get("port") for port in rule.get("ports", [])}
    if 8080 not in ports:
        continue
    for source in rule.get("from", []):
        namespace_labels = (source.get("namespaceSelector") or {}).get("matchLabels", {})
        pod_labels = (source.get("podSelector") or {}).get("matchLabels", {})
        if (
            namespace_labels.get("kubernetes.io/metadata.name") == "travelista"
            and pod_labels.get("app.kubernetes.io/name") == "travelista-api"
        ):
            backend_rule_found = True
assert backend_rule_found, "Keycloak NetworkPolicy does not allow travelista/travelista-api on 8080"

# Argo CD: HTTP-only dashboard on argocd.local through Traefik.
argocd_service = named(argocd, "Service", "argocd-server")
assert argocd_service["spec"]["type"] == "ClusterIP"
argocd_ingress = named(argocd, "Ingress", "argocd-server")
assert argocd_ingress["spec"]["ingressClassName"] == "traefik"
assert "tls" not in argocd_ingress["spec"]
rule = argocd_ingress["spec"]["rules"][0]
assert rule["host"] == "argocd.local"
path = rule["http"]["paths"][0]
assert path["path"] == "/"
assert path["backend"]["service"]["name"] == "argocd-server"
assert path["backend"]["service"]["port"]["number"] == 80
assert (
    argocd_ingress["metadata"].get("annotations", {}).get(
        "traefik.ingress.kubernetes.io/router.entrypoints"
    )
    == "web"
)
assert not any(doc.get("kind") == "HTTPRoute" for doc in argocd)
argocd_cm = named(argocd, "ConfigMap", "argocd-cm")
assert argocd_cm.get("data", {}).get("url") == "http://argocd.local"
argocd_params = named(argocd, "ConfigMap", "argocd-cmd-params-cm")
assert argocd_params.get("data", {}).get("server.insecure") == "true"

# CockroachDB Operator: installed in cockroachdb and watching travelista.
operator_deployment = named(cockroachdb_operator, "Deployment", "cockroach-operator")
assert operator_deployment["metadata"].get("namespace") == "cockroachdb"
assert operator_deployment["spec"]["replicas"] == 1
operator_env = {
    item["name"]: item.get("value")
    for item in operator_deployment["spec"]["template"]["spec"]["containers"][0].get("env", [])
}
assert operator_env.get("WATCH_NAMESPACE") == "travelista", operator_env
assert operator_env.get("CLOUD_REGION") == "us-east1", operator_env

# CockroachDB cluster: insecure local rendering, two nodes, fixed service name.
crdb_cluster = next(
    (doc for doc in cockroachdb if doc.get("kind") == "CrdbCluster"), None
)
assert crdb_cluster is not None, "CRDB chart rendered no CrdbCluster"
assert crdb_cluster["metadata"].get("namespace") == "travelista"
assert crdb_cluster["spec"].get("tlsEnabled") is False
assert "postInitSQL" not in crdb_cluster["spec"], "postInitSQL requires TLS"
regions = crdb_cluster["spec"].get("regions", [])
assert len(regions) == 1, regions
assert regions[0]["nodes"] == 1, regions
assert regions[0]["namespace"] == "travelista", regions
assert regions[0]["code"] == "us-east1", regions
crdb_service = named(cockroachdb, "Service", "travelista-crdb")
assert crdb_service["metadata"].get("namespace") == "travelista"
sql_ports = [port for port in crdb_service["spec"]["ports"] if port["name"] == "sql"]
assert sql_ports and sql_ports[0]["port"] == 26257, crdb_service["spec"]["ports"]
assert "travelista-crdb.travelista.svc.cluster.local:26257" in (
    repo_root / ".env.example"
).read_text(), "backend DSN example does not target the rendered CRDB Service"

# Traefik dashboard is owned by the standalone HTTP Ingress manifest.
dashboard = named(
    load_docs(repo_root / "deploy/kubernetes/resources/ingress/traefik-dashboard.yml"),
    "Ingress",
    "traefik-dashboard",
)
assert dashboard["metadata"].get("namespace") == "traefik"
assert dashboard["spec"]["ingressClassName"] == "traefik"
assert "tls" not in dashboard["spec"]
dashboard_paths = {
    path["path"]: path["backend"]["service"]
    for path in dashboard["spec"]["rules"][0]["http"]["paths"]
}
assert dashboard_paths["/dashboard"]["name"] == "traefik"
assert dashboard_paths["/dashboard"]["port"]["number"] == 8080
assert dashboard_paths["/api"]["name"] == "traefik"
assert dashboard_paths["/api"]["port"]["number"] == 8080

# Standalone manifests must be valid YAML.
standalone_docs: list[dict] = []
for path in sorted((repo_root / "deploy/kubernetes/resources").rglob("*.yaml")):
    standalone_docs.extend(load_docs(path))

namespace_names = {
    doc.get("metadata", {}).get("name")
    for doc in standalone_docs
    if doc.get("kind") == "Namespace"
}
assert {"argocd", "cockroachdb", "infra", "traefik", "travelista"} <= namespace_names, namespace_names

print("Offline render checks passed.")
PY

python3 - "${repo_root}" <<'PY'
from __future__ import annotations

import pathlib
import sys

import yaml

backend_dir = pathlib.Path(sys.argv[1]) / "deploy/kubernetes/k8s/backend"


def load(path: pathlib.Path) -> dict:
    doc = yaml.safe_load(path.read_text())
    if not isinstance(doc, dict):
        raise SystemExit(f"{path} is not a single YAML document")
    return doc


docs = {path.name: load(path) for path in sorted(backend_dir.glob("*.yaml"))}

for name in ("configmap.yaml", "deployment.yaml", "service.yaml", "ingress.yaml"):
    assert name in docs, f"backend is missing {name}"
assert "kustomization.yaml" not in docs, "backend uses plain kubectl apply"
assert not (pathlib.Path(sys.argv[1]) / "deploy/kubernetes/helm/backend").exists(), (
    "the backend must not be a Helm chart"
)
assert all(doc.get("kind") != "Secret" for doc in docs.values()), "backend must not carry Secrets"
assert not [path for path in backend_dir.glob("*.yaml") if load(path).get("kind") == "Namespace"], (
    "the travelista Namespace is managed in resources/namespaces/"
)

config_env = docs["configmap.yaml"]
assert config_env["kind"] == "ConfigMap"
assert config_env["data"]["KEYCLOAK_URL"] == "http://keycloak.infra.svc.cluster.local"
assert "DATABASE_URL" not in config_env["data"], "DATABASE_URL belongs in the Secret"
assert "KEYCLOAK_CLIENT_SECRET" not in config_env["data"]

deployment = docs["deployment.yaml"]
pod_spec = deployment["spec"]["template"]["spec"]
pod_labels = deployment["spec"]["template"]["metadata"]["labels"]
container = pod_spec["containers"][0]
assert deployment["metadata"]["namespace"] == "travelista"
assert deployment["spec"]["replicas"] == 1
assert deployment["spec"]["selector"]["matchLabels"].items() <= pod_labels.items()
assert pod_spec["automountServiceAccountToken"] is False
assert "serviceAccountName" not in pod_spec, "pods should use the default ServiceAccount"
assert pod_spec["securityContext"]["runAsNonRoot"] is True
assert container["image"] == "travelista-api:dev"
assert container["imagePullPolicy"] == "IfNotPresent"
assert container["ports"][0]["containerPort"] == 8080
assert container["readinessProbe"]["httpGet"]["path"] == "/readyz"
assert container["livenessProbe"]["httpGet"]["path"] == "/healthz"
assert container["securityContext"]["readOnlyRootFilesystem"] is True
assert container["securityContext"]["allowPrivilegeEscalation"] is False
assert container["securityContext"]["capabilities"]["drop"] == ["ALL"]
assert container["resources"]["limits"], container["resources"]
secret_refs = [env["secretRef"]["name"] for env in container["envFrom"] if "secretRef" in env]
assert secret_refs == ["travelista-backend-secret"], secret_refs
config_refs = [env["configMapRef"]["name"] for env in container["envFrom"] if "configMapRef" in env]
assert config_refs == ["travelista-api"], config_refs

service = docs["service.yaml"]
assert service["spec"]["type"] == "ClusterIP"
assert service["spec"]["selector"].items() <= pod_labels.items()
assert service["spec"]["ports"][0]["targetPort"] == "http"

# HTTP only: no TLS block, Traefik class, /api on the frontend host.
ingress = docs["ingress.yaml"]
assert ingress["spec"]["ingressClassName"] == "traefik"
assert "tls" not in ingress["spec"]
rule = ingress["spec"]["rules"][0]
assert rule["host"] == "travelista.local"
path = rule["http"]["paths"][0]
assert path["path"] == "/api"
assert path["backend"]["service"]["name"] == service["metadata"]["name"]
assert path["backend"]["service"]["port"]["number"] == 80

print("Backend manifest checks passed.")
PY

python3 - "${repo_root}" <<'PY'
from __future__ import annotations

import pathlib
import sys

import yaml

app_dir = pathlib.Path(sys.argv[1]) / "deploy/kubernetes/k8s/frontend"
ingress_file = (
    pathlib.Path(sys.argv[1])
    / "deploy/kubernetes/resources/ingress/travelista-ingress.yaml"
)


def load(path: pathlib.Path) -> dict:
    doc = yaml.safe_load(path.read_text())
    if not isinstance(doc, dict):
        raise SystemExit(f"{path} is not a single YAML document")
    return doc


docs = {path.name: load(path) for path in sorted(app_dir.glob("*.yaml"))}

assert "namespace.yaml" not in docs, "the travelista Namespace is managed in resources/namespaces/"
assert "kustomization.yaml" not in docs, "frontend uses plain kubectl apply"
for name in ("deployment.yaml", "service.yaml"):
    assert name in docs, f"frontend is missing {name}"

deployment = docs["deployment.yaml"]
pod_spec = deployment["spec"]["template"]["spec"]
pod_labels = deployment["spec"]["template"]["metadata"]["labels"]
container = pod_spec["containers"][0]
assert deployment["spec"]["replicas"] == 1
assert deployment["spec"]["selector"]["matchLabels"].items() <= pod_labels.items()
assert pod_spec["securityContext"]["runAsNonRoot"] is True
assert pod_spec["automountServiceAccountToken"] is False
assert container["image"] == "travelista-frontend:dev", container["image"]
assert container["imagePullPolicy"] == "IfNotPresent"
assert container["ports"][0]["containerPort"] == 8080
assert container["readinessProbe"]["httpGet"]["path"] == "/healthz"
assert container["livenessProbe"]["httpGet"]["path"] == "/healthz"
assert container["securityContext"]["readOnlyRootFilesystem"] is True
assert container["securityContext"]["allowPrivilegeEscalation"] is False
assert container["securityContext"]["capabilities"]["drop"] == ["ALL"]
assert container["resources"]["limits"], container["resources"]

service = docs["service.yaml"]
assert service["spec"]["type"] == "ClusterIP"
assert service["spec"]["selector"].items() <= pod_labels.items()
assert service["spec"]["ports"][0]["targetPort"] == "http"

# The local stack is HTTP only: the Ingress must not carry a TLS block and must
# stay on the Traefik `web` entry point.
ingress = load(ingress_file)
assert ingress["spec"]["ingressClassName"] == "traefik"
assert "tls" not in ingress["spec"], ingress["spec"].get("tls")
rule = ingress["spec"]["rules"][0]
assert rule["host"] == "travelista.local"
backend = rule["http"]["paths"][0]["backend"]["service"]
assert rule["http"]["paths"][0]["path"] == "/"
assert backend["name"] == service["metadata"]["name"]
assert backend["port"]["number"] == service["spec"]["ports"][0]["port"]

# Deliberately absent: the SPA is static, so it uses the default
# ServiceAccount and needs no PodDisruptionBudget.
assert "poddisruptionbudget.yaml" not in docs, "the frontend does not need a PodDisruptionBudget"
assert "serviceaccount.yaml" not in docs, "use the default ServiceAccount"
assert "serviceAccountName" not in pod_spec, "pods should use the default ServiceAccount"

print("Frontend manifest checks passed.")
PY

echo "Offline infrastructure validation passed."
