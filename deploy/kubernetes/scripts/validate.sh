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

traefik_values="${traefik_chart}/values-local.yaml"
postgresql_values="${postgresql_chart}/values-local.yaml"
keycloak_values="${keycloak_chart}/values-local.yaml"

"${helm_bin}" lint "${traefik_chart}" \
  -f "${traefik_values}" --namespace traefik
"${helm_bin}" lint "${postgresql_chart}" \
  -f "${postgresql_values}" --namespace infra
"${helm_bin}" lint "${keycloak_chart}" \
  -f "${keycloak_values}" --namespace infra

"${helm_bin}" template traefik "${traefik_chart}" \
  -f "${traefik_values}" --namespace traefik --include-crds \
  > "${tmp_dir}/traefik.yaml"
"${helm_bin}" template postgresql "${postgresql_chart}" \
  -f "${postgresql_values}" --namespace infra \
  > "${tmp_dir}/postgresql.yaml"
"${helm_bin}" template keycloak "${keycloak_chart}" \
  -f "${keycloak_values}" --namespace infra \
  > "${tmp_dir}/keycloak.yaml"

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

# Standalone manifests must be valid YAML.
standalone_docs: list[dict] = []
for path in sorted((repo_root / "deploy/kubernetes/resources").rglob("*.yaml")):
    standalone_docs.extend(load_docs(path))

namespace_names = {
    doc.get("metadata", {}).get("name")
    for doc in standalone_docs
    if doc.get("kind") == "Namespace"
}
assert namespace_names == {"infra", "traefik"}, namespace_names

print("Offline render checks passed.")
PY

echo "Offline infrastructure validation passed."
