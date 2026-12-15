#!/usr/bin/env bash
# Read-only post-deploy checks. It reports the state; it never changes it.
set -euo pipefail

kubectl_bin="${KUBECTL:-kubectl}"
helm_bin="${HELM:-helm}"

release="${TRAEFIK_RELEASE:-traefik}"
release_ns="${TRAEFIK_NAMESPACE:-traefik}"
infra_ns="${INFRA_NAMESPACE:-infra}"
postgres_release="${POSTGRES_RELEASE:-postgresql}"
keycloak_release="${KEYCLOAK_RELEASE:-keycloak}"
expected_context="${INFRA_CONTEXT:-minikube}"
manage_ingress_class="${TRAEFIK_MANAGE_INGRESS_CLASS:-true}"
wait_timeout="${VERIFY_TIMEOUT:-180s}"

fail() {
  echo "ERROR: $*" >&2
  exit 1
}

current_context="$("${kubectl_bin}" config current-context 2>/dev/null || true)"
[[ "${current_context}" == "${expected_context}" ]] || \
  fail "expected kubectl context '${expected_context}', got '${current_context}'."

deployed_namespaces="$("${helm_bin}" list -A --deployed -o json)"

# The release must exist, be deployed, and live in the pinned namespace.
python3 - "${deployed_namespaces}" "${release}" "${release_ns}" <<'PY'
import json
import sys

raw, name, namespace = sys.argv[1], sys.argv[2], sys.argv[3]
releases = json.loads(raw) if raw.strip() else []
matches = [item for item in releases if item.get("name") == name]
if not matches:
    raise SystemExit(
        f"ERROR: Helm release '{name}' is not deployed.\n"
        f"  Deploy it with: make deploy-all"
    )
found = {item["namespace"] for item in matches}
if found != {namespace}:
    raise SystemExit(
        f"ERROR: Helm release '{name}' is deployed in {sorted(found)}, "
        f"expected '{namespace}'."
    )
print(f"Traefik release '{name}' is deployed in namespace '{namespace}'.")
PY

# The Traefik workload must be ready and the service must expose an address.
"${kubectl_bin}" -n "${release_ns}" rollout status deployment/"${release}" \
  --timeout="${wait_timeout}" >/dev/null
slices="$("${kubectl_bin}" -n "${release_ns}" get endpointslice \
  -l "kubernetes.io/service-name=${release}" -o json)"
python3 - "${slices}" <<'PY'
import json
import sys

obj = json.loads(sys.argv[1])
addresses = [
    endpoint["addresses"][0]
    for item in obj.get("items") or []
    for endpoint in item.get("endpoints") or []
    if endpoint.get("conditions", {}).get("ready", False) and endpoint.get("addresses")
]
if not addresses:
    raise SystemExit("ERROR: the Traefik Service has no ready endpoints.")
print(f"Traefik endpoints: {', '.join(sorted(addresses))}.")
PY

# The IngressClass must stay owned by the same release when the chart manages it.
if [[ "${manage_ingress_class}" == "true" ]]; then
  class_json="$("${kubectl_bin}" get ingressclass "${release}" --ignore-not-found -o json)"
  if [[ -n "${class_json}" ]]; then
    python3 - "${class_json}" "${release}" "${release_ns}" <<'PY'
import json
import sys

obj = json.loads(sys.argv[1])
annotations = (obj.get("metadata") or {}).get("annotations") or {}
owner = annotations.get("meta.helm.sh/release-name")
owner_ns = annotations.get("meta.helm.sh/release-namespace")
if (owner, owner_ns) != (sys.argv[2], sys.argv[3]):
    raise SystemExit(
        f"ERROR: IngressClass '{sys.argv[2]}' is owned by '{owner}/{owner_ns}', "
        f"expected '{sys.argv[2]}/{sys.argv[3]}'."
    )
print(f"IngressClass '{sys.argv[2]}' ownership: {owner}/{owner_ns}.")
PY
  fi
fi

# PostgreSQL and Keycloak are only checked when their releases are present.
python3 - "${deployed_namespaces}" "${postgres_release}" "${keycloak_release}" <<'PY'
import json
import sys

releases = json.loads(sys.argv[1]) if sys.argv[1].strip() else []
names = {item["name"] for item in releases}
for label, expected in (("PostgreSQL", sys.argv[2]), ("Keycloak", sys.argv[3])):
    state = "deployed" if expected in names else "not deployed (skipped)"
    print(f"{label} release '{expected}': {state}.")
PY

for workload_release in "${postgres_release}" "${keycloak_release}"; do
  if "${helm_bin}" list -A --deployed --filter "^${workload_release}$" -o json | grep -q "\"name\""; then
    "${kubectl_bin}" -n "${infra_ns}" wait \
      --for=condition=Ready pod \
      --selector="app.kubernetes.io/instance=${workload_release}" \
      --timeout="${wait_timeout}" >/dev/null
    echo "Workload for '${workload_release}' is Ready."
  fi
done

echo "Verification passed."
