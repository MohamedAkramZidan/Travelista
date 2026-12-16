#!/usr/bin/env bash
# Read-only pre-flight checks for the local infrastructure deployment.
#
# It never creates, patches, annotates, or deletes anything. It exists to stop a
# Helm run before Helm can produce a confusing ownership error, and to refuse
# namespace drift for the Traefik release.
#
#   TRAEFIK_RELEASE=traefik TRAEFIK_NAMESPACE=traefik ./preflight.sh
set -euo pipefail

kubectl_bin="${KUBECTL:-kubectl}"
helm_bin="${HELM:-helm}"

release="${TRAEFIK_RELEASE:-traefik}"
release_ns="${TRAEFIK_NAMESPACE:-traefik}"
infra_ns="${INFRA_NAMESPACE:-infra}"
expected_context="${INFRA_CONTEXT:-minikube}"
manage_ingress_class="${TRAEFIK_MANAGE_INGRESS_CLASS:-true}"

fail() {
  echo "ERROR: $*" >&2
  exit 1
}

echo "Pre-flight: release '${release}' in namespace '${release_ns}'."

# 1. kubectl context -----------------------------------------------------------
command -v "${kubectl_bin}" >/dev/null || fail "kubectl is required."
command -v "${helm_bin}" >/dev/null || fail "helm is required."

current_context="$("${kubectl_bin}" config current-context 2>/dev/null || true)"
if [[ "${current_context}" != "${expected_context}" ]]; then
  fail "expected kubectl context '${expected_context}', got '${current_context}'.
  Switch with: kubectl config use-context ${expected_context}"
fi

# 2. namespaces ---------------------------------------------------------------
for namespace in "${release_ns}" "${infra_ns}"; do
  if ! "${kubectl_bin}" get namespace "${namespace}" >/dev/null 2>&1; then
    fail "namespace '${namespace}' does not exist.
  Create the namespaces with: make infra-namespaces"
  fi
done

# 3. the release name must not exist in another namespace ---------------------
# `helm list` returns every status in Helm 4, so a failed or pending release is
# caught here instead of half-way through an upgrade.
releases_json="$("${helm_bin}" list -A --filter "^${release}$" -o json)"
if ! python3 - "${releases_json}" "${release_ns}" <<'PY'
import json
import sys

raw, expected_namespace = sys.argv[1], sys.argv[2]
releases = json.loads(raw) if raw.strip() else []
foreign = [item for item in releases if item.get("namespace") != expected_namespace]
if foreign:
    for item in foreign:
        print(
            f"ERROR: Helm release '{item['name']}' already exists in namespace "
            f"'{item['namespace']}' (status: {item.get('status')}).\n"
            f"  Refusing to run: this repository deploys it to '{expected_namespace}' only.\n"
            f"  Inspect it with: helm list -A && helm status {item['name']} -n {item['namespace']}\n"
            f"  Then either remove that release deliberately or restore the namespace.",
            file=sys.stderr,
        )
    raise SystemExit(1)
PY
then
  exit 1
fi

# 4. IngressClass ownership ---------------------------------------------------
# The chart renders `ingressClass.name` (traefik) and Helm records the owner in
# two annotations. We never rewrite them: see docs/infrastructure.md.
class_json="$("${kubectl_bin}" get ingressclass "${release}" --ignore-not-found -o json)"

if [[ -z "${class_json}" ]]; then
  echo "IngressClass '${release}' does not exist yet; the chart will create it."
else
  python3 - "${class_json}" "${release}" "${release_ns}" "${manage_ingress_class}" <<'PY'
import json
import sys

raw, class_name, expected_ns, manage = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4]
obj = json.loads(raw)
annotations = (obj.get("metadata") or {}).get("annotations") or {}
owner = annotations.get("meta.helm.sh/release-name")
owner_ns = annotations.get("meta.helm.sh/release-namespace")

if manage.lower() == "false":
    print(
        f"WARNING: IngressClass '{class_name}' is present and chart management is "
        f"disabled (TRAEFIK_MANAGE_INGRESS_CLASS=false).\n"
        f"  owner: {owner or 'unmanaged'} / {owner_ns or 'unmanaged'}.\n"
        f"  The chart will not render or modify it; verify it still selects the "
        f"intended Traefik installation."
    )
    raise SystemExit(0)

if owner is None and owner_ns is None:
    print(
        f"ERROR: IngressClass '{class_name}' exists and is not managed by Helm "
        f"(no meta.helm.sh/release-* annotations).\n"
        f"  Helm cannot import an unmanaged resource, and this repository does not\n"
        f"  guess ownership. Verify what created it:\n"
        f"    kubectl get ingressclass {class_name} -o yaml\n"
        f"  If it belongs to this Traefik installation, label it deliberately with\n"
        f"  meta.helm.sh/release-name={class_name} and\n"
        f"  meta.helm.sh/release-namespace={expected_ns}, or deploy with\n"
        f"  TRAEFIK_MANAGE_INGRESS_CLASS=false to leave it unmanaged.",
        file=sys.stderr,
    )
    raise SystemExit(1)

if (owner, owner_ns) != (class_name, expected_ns):
    print(
        f"ERROR: IngressClass '{class_name}' belongs to release '{owner}' in "
        f"namespace '{owner_ns}', not to '{class_name}/{expected_ns}'.\n"
        f"  Refusing to adopt or overwrite the ownership annotations.\n"
        f"  The Traefik release identity is pinned to "
        f"'{class_name}/{expected_ns}', so verify the other installation with:\n"
        f"    helm list -A --filter '^{owner}$'\n"
        f"  Then choose one:\n"
        f"    a) keep that IngressClass unmanaged by this chart:\n"
        f"       make traefik-deploy TRAEFIK_MANAGE_INGRESS_CLASS=false\n"
        f"    b) retire the other installation deliberately, then re-run\n"
        f"       make deploy-all (this repository never deletes it for you)",
        file=sys.stderr,
    )
    raise SystemExit(1)

print(
    f"IngressClass '{class_name}' is owned by release '{owner}' in namespace "
    f"'{owner_ns}'; ownership annotations are left untouched."
)
PY
fi

echo "Pre-flight checks passed."
