#!/usr/bin/env bash
# Create or update the Travelista Kubernetes Secrets from environment variables.
#
# Secret values are never written to tracked files or printed in output. The
# ignored repository root .env is loaded only for variables that are not
# already present in the process environment; real environment variables always
# take precedence.
set -euo pipefail

script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
repo_root="$(cd "${script_dir}/../../.." && pwd)"
kubectl_bin="${KUBECTL:-kubectl}"
infra_namespace="${INFRA_NAMESPACE:-infra}"
backend_namespace="${TRAVELISTA_NAMESPACE:-travelista}"
env_file="${ENV_FILE:-${repo_root}/.env}"
mode="${1:---all}"

usage() {
  cat <<'EOF'
Usage: sync-secrets.sh [--infra | --backend | --all | --help]

Modes:
  --infra    Create/update postgresql-secret and keycloak-admin-secret in infra.
  --backend  Create/update travelista-backend-secret in travelista.
  --all      Sync both groups (default).

Environment variables (see .env.example):
  INFRA_NAMESPACE, TRAVELISTA_NAMESPACE, KUBECTL, ENV_FILE
  POSTGRES_PASSWORD, KEYCLOAK_DB_PASSWORD, KEYCLOAK_ADMIN_PASSWORD
  K8S_API_DATABASE_URL, KEYCLOAK_CLIENT_SECRET, PAYMENT_WEBHOOK_SECRET
  KEYCLOAK_ADMIN_CLIENT_SECRET (optional; synced when set)
EOF
}

load_env_file() {
  [[ -f "${env_file}" ]] || return 0

  local line key value
  while IFS= read -r line || [[ -n "${line}" ]]; do
    line="${line%$'\r'}"
    line="${line#"${line%%[![:space:]]*}"}"
    [[ -z "${line}" || "${line}" == \#* ]] && continue
    [[ "${line}" == export\ * ]] && line="${line#export }"
    [[ "${line}" == *=* ]] || continue

    key="${line%%=*}"
    key="${key%%[[:space:]]}"
    [[ "${key}" =~ ^[A-Za-z_][A-Za-z0-9_]*$ ]] || continue

    # Real environment variables and Makefile overrides win over .env.
    if [[ ! -v "${key}" ]]; then
      value="${line#*=}"
      if [[ "${value}" == \"*\" && "${value}" == *\" ]]; then
        value="${value:1:${#value}-2}"
      elif [[ "${value}" == \'*\' && "${value}" == *\' ]]; then
        value="${value:1:${#value}-2}"
      fi
      export "${key}=${value}"
    fi
  done < "${env_file}"
}

require_vars() {
  local missing=()
  local name
  for name in "$@"; do
    if [[ -z "${!name:-}" ]]; then
      missing+=("${name}")
    fi
  done
  if (( ${#missing[@]} > 0 )); then
    echo "ERROR: missing required environment variable(s): ${missing[*]}" >&2
    echo "Set them in the process environment or in the ignored .env file (see .env.example)." >&2
    exit 1
  fi
}

apply_secret() {
  local namespace="$1"
  local name="$2"
  shift 2

  local -a args=()
  local literal
  for literal in "$@"; do
    args+=(--from-literal="${literal}")
  done

  "${kubectl_bin}" create secret generic "${name}" \
    --namespace "${namespace}" \
    "${args[@]}" \
    --dry-run=client \
    --output yaml \
    | "${kubectl_bin}" apply --filename - >/dev/null

  echo "Synced Secret ${namespace}/${name}."
}

sync_infra() {
  require_vars POSTGRES_PASSWORD KEYCLOAK_DB_PASSWORD KEYCLOAK_ADMIN_PASSWORD
  apply_secret "${infra_namespace}" postgresql-secret \
    "postgres-password=${POSTGRES_PASSWORD}" \
    "password=${KEYCLOAK_DB_PASSWORD}"
  apply_secret "${infra_namespace}" keycloak-admin-secret \
    "admin-password=${KEYCLOAK_ADMIN_PASSWORD}"
}

sync_backend() {
  require_vars K8S_API_DATABASE_URL KEYCLOAK_CLIENT_SECRET KEYCLOAK_ADMIN_PASSWORD PAYMENT_WEBHOOK_SECRET

  local -a literals=(
    "DATABASE_URL=${K8S_API_DATABASE_URL}"
    "KEYCLOAK_CLIENT_SECRET=${KEYCLOAK_CLIENT_SECRET}"
    "KEYCLOAK_ADMIN_PASSWORD=${KEYCLOAK_ADMIN_PASSWORD}"
    "PAYMENT_WEBHOOK_SECRET=${PAYMENT_WEBHOOK_SECRET}"
  )
  if [[ -n "${KEYCLOAK_ADMIN_CLIENT_SECRET:-}" ]]; then
    literals+=("KEYCLOAK_ADMIN_CLIENT_SECRET=${KEYCLOAK_ADMIN_CLIENT_SECRET}")
  fi

  apply_secret "${backend_namespace}" travelista-backend-secret "${literals[@]}"
}

case "${mode}" in
  --infra)
    load_env_file
    sync_infra
    ;;
  --backend)
    load_env_file
    sync_backend
    ;;
  --all)
    load_env_file
    sync_infra
    sync_backend
    ;;
  --help|-h)
    usage
    ;;
  *)
    echo "ERROR: unknown mode '${mode}' (use --infra, --backend, --all, or --help)." >&2
    exit 2
    ;;
esac
