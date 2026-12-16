SHELL := /usr/bin/env bash
.SHELLFLAGS := -eu -o pipefail -c
.DEFAULT_GOAL := help
.NOTPARALLEL:

INFRA_NAMESPACE ?= infra
INFRA_CONTEXT ?= minikube

# `false` makes the chart stop rendering IngressClass/traefik, for the case
# where that class is owned by a different installation.
TRAEFIK_MANAGE_INGRESS_CLASS ?= true

POSTGRES_RELEASE ?= postgresql
KEYCLOAK_RELEASE ?= keycloak
ARGOCD_RELEASE ?= argocd
ARGOCD_NAMESPACE ?= argocd
TRAVELISTA_NAMESPACE ?= travelista
CRDB_OPERATOR_RELEASE ?= cockroachdb-operator
CRDB_OPERATOR_NAMESPACE ?= cockroachdb
CRDB_RELEASE ?= cockroachdb
CRDB_NAMESPACE ?= travelista

HELM ?= helm
KUBECTL ?= kubectl

TRAEFIK_CHART := deploy/kubernetes/helm/traefik
POSTGRES_CHART := deploy/kubernetes/helm/postgresql
KEYCLOAK_CHART := deploy/kubernetes/helm/keycloak
ARGOCD_CHART := deploy/kubernetes/helm/argocd
CRDB_OPERATOR_CHART := deploy/kubernetes/helm/cockroachdb/cockroachdb-operator-chart
CRDB_CHART := deploy/kubernetes/helm/cockroachdb/cockroachdb-chart

TRAEFIK_VALUES := $(TRAEFIK_CHART)/values-local.yaml
POSTGRES_VALUES := $(POSTGRES_CHART)/values-local.yaml
KEYCLOAK_VALUES := $(KEYCLOAK_CHART)/values-local.yaml
ARGOCD_VALUES := $(ARGOCD_CHART)/values.yaml
CRDB_OPERATOR_VALUES := $(CRDB_OPERATOR_CHART)/values-local.yaml
CRDB_VALUES := $(CRDB_CHART)/values-local.yaml

CRDB_OPERATOR_WAIT_TIMEOUT ?= 180s
CRDB_WAIT_TIMEOUT ?= 300s

NAMESPACE_MANIFESTS := deploy/kubernetes/resources/namespaces

# Optional local overrides. This file is Git-ignored; see
# deploy/kubernetes/.env.example for the supported variables.
-include deploy/kubernetes/.env
export

# The Traefik release identity is fixed on purpose: Helm records the release
# namespace in every rendered object, so a release moved to another namespace
# cannot adopt them. `override` wins over the environment, deploy/.env and
# command-line assignments, keeping make, helm and deploy-all on one identity.
override TRAEFIK_RELEASE := traefik
override TRAEFIK_NAMESPACE := traefik

TRAEFIK_INGRESS_CLASS_ARGS := $(if $(filter false,$(TRAEFIK_MANAGE_INGRESS_CLASS)),--set ingressClass.enabled=false,)

TEST_DATABASE_URL ?= postgresql://root@localhost:26257,localhost:26258,localhost:26259/travelista?sslmode=disable

# The Kubernetes bundle calls the API on its own origin (/api), so the base URL
# is empty there. Set it to an absolute URL to point the bundle elsewhere.
FRONTEND_API_BASE_URL ?=

.PHONY: help deploy-all stack-up stack-down local-up local-down local-ps local-logs local-init local-crdb-sql crdb-up crdb-down crdb-sql \
	backend-run backend-build backend-test backend-test-integration \
	frontend-install frontend-dev frontend-typecheck \
	frontend-image frontend-deploy backend-image backend-deploy \
	infra-check infra-namespaces infra-secrets k8s-secrets backend-secret infra-preflight infra-verify \
	traefik-preflight traefik-crds traefik-deploy traefik-dashboard-deploy \
	postgres-deploy keycloak-deploy \
	argocd-deploy argocd-application-deploy \
	cockroachdb-operator-deploy cockroachdb-operator-wait cockroachdb-deploy cockroachdb-wait cockroachdb-init \
	infra-status infra-validate infra-cleanup ansible-lint ansible-syntax

help: ## Show available targets
	@echo "Travelista targets:"
	@echo "  make stack-up          Build and start the legacy three-node local stack"
	@echo "  make stack-down        Stop the legacy local stack"
	@echo "  make local-up          Build and start the dedicated CockroachDB local stack"
	@echo "  make local-down        Stop/remove local stack containers (keeps volumes)"
	@echo "  make local-ps          Show dedicated local stack status/health"
	@echo "  make local-logs        Follow dedicated local stack logs"
	@echo "  make local-init        Re-run local database migrations (idempotent)"
	@echo "  make local-crdb-sql    Open SQL shell on the local CockroachDB node"
	@echo "  make crdb-up           Start the 3-node CockroachDB cluster and apply migrations"
	@echo "  make crdb-down         Stop the CockroachDB nodes"
	@echo "  make crdb-sql          Open a SQL shell on the local cluster"
	@echo "  make backend-run       Run the Go API locally"
	@echo "  make backend-test      Run the Go tests (needs crdb-up)"
	@echo "  make backend-test-integration  CockroachDB integration tests, verbose"
	@echo "  make frontend-install  Install frontend dependencies"
	@echo "  make frontend-dev      Run the Vite dev server"
	@echo "  make frontend-typecheck Type-check the frontend"
	@echo ""
	@echo "Kubernetes targets:"
	@echo "  make deploy-all        Install or upgrade Traefik, PostgreSQL and Keycloak"
	@echo "  make infra-check       Validate local tools, files, and context"
	@echo "  make infra-namespaces  Create the infra, traefik, cockroachdb and travelista namespaces"
	@echo "  make infra-secrets     Create/update PostgreSQL and Keycloak Secrets from env vars"
	@echo "  make backend-secret    Create/update the backend Secret from env vars"
	@echo "  make k8s-secrets       Create/update all application and infrastructure Secrets from env vars"
	@echo "  make infra-preflight   Read-only cluster checks before deploying"
	@echo "  make infra-verify      Read-only checks after deploying"
	@echo "  make traefik-crds      Install/refresh Traefik CRDs"
	@echo "  make traefik-deploy    Deploy or upgrade Traefik (namespace pinned)"
	@echo "  make traefik-dashboard-deploy  Apply the HTTP Traefik dashboard Ingress"
	@echo "  make postgres-deploy   Deploy or upgrade PostgreSQL"
	@echo "  make keycloak-deploy   Deploy or upgrade Keycloak"
	@echo "  make argocd-deploy     Deploy or upgrade Argo CD (HTTP-only via Traefik)"
	@echo "  make argocd-application-deploy  Apply the Travelista Argo CD Application (main branch)"
	@echo "  make cockroachdb-operator-deploy  Install/upgrade the CockroachDB Operator (namespace cockroachdb)"
	@echo "  make cockroachdb-operator-wait    Wait for the Operator and CockroachDB CRDs"
	@echo "  make cockroachdb-deploy           Install/upgrade the CockroachDB cluster (namespace travelista)"
	@echo "  make cockroachdb-wait             Wait for CockroachDB pods and SQL readiness"
	@echo "  make cockroachdb-init             Create the travelista database and apply migrations 0001..0003"
	@echo "  make infra-status      Show infrastructure status"
	@echo "  make infra-validate    Run offline Helm/YAML validation"
	@echo "  make ansible-lint      Lint the Ansible roles and playbooks"
	@echo "  make ansible-syntax    Syntax-check the playbooks (needs .vault_pass)"
	@echo "  make infra-cleanup     Uninstall releases (requires CONFIRM=yes)"
	@echo "  make frontend-image    Build the frontend image inside the Minikube node"
	@echo "  make frontend-deploy   Build and deploy the frontend (HTTP only)"
	@echo "  make backend-image     Build the API image inside the Minikube node"
	@echo "  make backend-deploy    Build, sync the backend Secret from env vars, and deploy the API"

# --- Application stack -------------------------------------------------------

stack-up: ## Build and start the whole local stack
	@test -f .env || { echo "ERROR: .env is missing. Copy .env.example to .env and fill it in."; exit 1; }
	@docker compose up -d --build

stack-down: ## Stop the local stack
	@docker compose down

local-up: ## Build and start the dedicated local stack
	@test -f .env || { echo "ERROR: .env is missing. Copy .env.example to .env and fill it in."; exit 1; }
	@docker compose -f docker-compose.local.yml up -d --build

local-down: ## Stop/remove the dedicated local stack containers (preserves named volumes)
	@docker compose -f docker-compose.local.yml down

local-ps: ## Show the dedicated local stack status and health
	@docker compose -f docker-compose.local.yml ps -a

local-logs: ## Follow logs from the dedicated local stack
	@docker compose -f docker-compose.local.yml logs -f

local-init: ## Re-run migrations for the dedicated local stack (idempotent)
	@docker compose -f docker-compose.local.yml run --rm cockroachdb-init

local-crdb-sql: ## Open a SQL shell on the dedicated local CockroachDB service
	@docker exec -it travelista-local-cockroachdb cockroach sql --insecure --host=cockroachdb:26257 --database=travelista

crdb-up: ## Start the 3-node CockroachDB cluster and apply migrations
	@docker compose up -d crdb-1 crdb-2 crdb-3
	@docker compose up crdb-init

crdb-down: ## Stop the CockroachDB nodes
	@docker compose stop crdb-1 crdb-2 crdb-3

crdb-sql: ## Open a SQL shell on the local cluster
	@docker exec -it travelista-crdb-1 cockroach sql --insecure --host=localhost:26257 --database=travelista

backend-build: ## Compile the Go API
	@cd backend && go build ./...

backend-run: ## Run the Go API locally
	@cd backend && go run ./cmd/api

backend-test: ## Run the Go unit and integration tests
	@cd backend && TEST_DATABASE_URL="$(TEST_DATABASE_URL)" go test ./...

backend-test-integration: ## Run only the CockroachDB-backed tests
	@cd backend && TEST_DATABASE_URL="$(TEST_DATABASE_URL)" go test -count=1 -v ./internal/api ./internal/database

frontend-install: ## Install frontend dependencies
	@cd frontend && npm ci

frontend-dev: ## Run the Vite dev server
	@cd frontend && npm run dev

frontend-typecheck: ## Type-check the frontend
	@cd frontend && npx tsc -b

frontend-image: ## Build the frontend image inside the Minikube node
	docker build -t travelista-frontend:dev \
		--build-arg VITE_API_BASE_URL=$(FRONTEND_API_BASE_URL) frontend
	@minikube image load travelista-frontend:dev

frontend-deploy: frontend-image ## Build and deploy the frontend (HTTP only)
	@kubectl apply -f deploy/kubernetes/k8s/frontend
	@kubectl apply -f deploy/kubernetes/resources/ingress/travelista-ingress.yaml
# The image keeps the `dev` tag, so the pod template never changes; restart the
# rollout explicitly or the running pods would keep the previous build.
	@kubectl -n travelista rollout restart deploy/travelista-frontend
	@kubectl -n travelista rollout status deploy/travelista-frontend --timeout=180s

backend-image: ## Build the API image inside the Minikube node
	@minikube image build -t travelista-api:dev backend

backend-deploy: backend-image backend-secret ## Deploy or upgrade the API (creates the backend Secret from env vars)
	@kubectl apply -f deploy/kubernetes/k8s/backend
# The image keeps the `dev` tag, so restart the rollout to pick up a new build.
	@kubectl -n $(TRAVELISTA_NAMESPACE) rollout restart deploy/travelista-api

# --- Kubernetes infrastructure ----------------------------------------------

# Real prerequisites (not recursive `make` calls) so each step, and therefore
# each `helm upgrade`, runs exactly once per invocation.
deploy-all: infra-check infra-namespaces infra-secrets traefik-crds traefik-deploy postgres-deploy keycloak-deploy infra-verify ## Install or upgrade the complete stack (idempotent)

# Backwards-compatible alias for the old entry point.
infra-deploy: deploy-all ## Alias for deploy-all

infra-check: ## Validate required local tools and configuration
	@command -v $(HELM) >/dev/null || { echo "ERROR: helm is required."; exit 1; }
	@command -v $(KUBECTL) >/dev/null || { echo "ERROR: kubectl is required."; exit 1; }
	@command -v python3 >/dev/null || { echo "ERROR: python3 is required."; exit 1; }
	@python3 -c 'import yaml' >/dev/null 2>&1 || { echo "ERROR: Python PyYAML is required."; exit 1; }
	@test -f $(TRAEFIK_VALUES) || { echo "ERROR: missing $(TRAEFIK_VALUES)"; exit 1; }
	@test -f $(POSTGRES_VALUES) || { echo "ERROR: missing $(POSTGRES_VALUES)"; exit 1; }
	@test -f $(KEYCLOAK_VALUES) || { echo "ERROR: missing $(KEYCLOAK_VALUES)"; exit 1; }
	@test -f $(ARGOCD_VALUES) || { echo "ERROR: missing $(ARGOCD_VALUES)"; exit 1; }
	@current_context="$$( $(KUBECTL) config current-context 2>/dev/null || true )"; \
		if [[ "$${current_context}" != "$(INFRA_CONTEXT)" ]]; then \
			echo "ERROR: expected kubectl context '$(INFRA_CONTEXT)', got '$${current_context}'."; \
			echo "       Switch with: kubectl config use-context $(INFRA_CONTEXT)"; \
			exit 1; \
		fi
	@echo "Local prerequisites are present."

infra-namespaces: ## Create the local Kubernetes namespaces
	@$(KUBECTL) apply -f $(NAMESPACE_MANIFESTS)

infra-secrets: infra-namespaces ## Create/update PostgreSQL and Keycloak Secrets from env vars
	@KUBECTL="$(KUBECTL)" INFRA_NAMESPACE="$(INFRA_NAMESPACE)" \
		./deploy/kubernetes/scripts/sync-secrets.sh --infra

backend-secret: infra-namespaces ## Create/update travelista-backend-secret from env vars
	@KUBECTL="$(KUBECTL)" TRAVELISTA_NAMESPACE="$(TRAVELISTA_NAMESPACE)" \
		./deploy/kubernetes/scripts/sync-secrets.sh --backend

k8s-secrets: infra-namespaces ## Create/update all Secrets from env vars
	@KUBECTL="$(KUBECTL)" INFRA_NAMESPACE="$(INFRA_NAMESPACE)" TRAVELISTA_NAMESPACE="$(TRAVELISTA_NAMESPACE)" \
		./deploy/kubernetes/scripts/sync-secrets.sh --all

infra-preflight: ## Read-only cluster checks before deploying
	@TRAEFIK_RELEASE="$(TRAEFIK_RELEASE)" \
	 TRAEFIK_NAMESPACE="$(TRAEFIK_NAMESPACE)" \
	 INFRA_NAMESPACE="$(INFRA_NAMESPACE)" \
	 INFRA_CONTEXT="$(INFRA_CONTEXT)" \
	 TRAEFIK_MANAGE_INGRESS_CLASS="$(TRAEFIK_MANAGE_INGRESS_CLASS)" \
	 HELM="$(HELM)" KUBECTL="$(KUBECTL)" \
	 ./deploy/kubernetes/scripts/preflight.sh

traefik-preflight: infra-preflight ## Alias used by traefik-deploy

infra-verify: ## Read-only checks after deploying
	@TRAEFIK_RELEASE="$(TRAEFIK_RELEASE)" \
	 TRAEFIK_NAMESPACE="$(TRAEFIK_NAMESPACE)" \
	 INFRA_NAMESPACE="$(INFRA_NAMESPACE)" \
	 INFRA_CONTEXT="$(INFRA_CONTEXT)" \
	 TRAEFIK_MANAGE_INGRESS_CLASS="$(TRAEFIK_MANAGE_INGRESS_CLASS)" \
	 POSTGRES_RELEASE="$(POSTGRES_RELEASE)" \
	 KEYCLOAK_RELEASE="$(KEYCLOAK_RELEASE)" \
	 HELM="$(HELM)" KUBECTL="$(KUBECTL)" \
	 ./deploy/kubernetes/scripts/verify.sh

traefik-crds: infra-namespaces ## Install/refresh Traefik CRDs
	@$(KUBECTL) apply --server-side -f $(TRAEFIK_CHART)/crds/

traefik-deploy: traefik-preflight ## Deploy or upgrade Traefik (namespace pinned)
	@$(HELM) upgrade --install $(TRAEFIK_RELEASE) $(TRAEFIK_CHART) \
		--namespace $(TRAEFIK_NAMESPACE) \
		--values $(TRAEFIK_VALUES) \
		$(TRAEFIK_INGRESS_CLASS_ARGS) \
		--wait --timeout 5m

traefik-dashboard-deploy: infra-namespaces ## Apply the HTTP Traefik dashboard Ingress
	@$(KUBECTL) apply -f deploy/kubernetes/resources/ingress/traefik-dashboard.yml

postgres-deploy: infra-namespaces infra-secrets ## Deploy or upgrade PostgreSQL
	@$(HELM) upgrade --install $(POSTGRES_RELEASE) $(POSTGRES_CHART) \
		--namespace $(INFRA_NAMESPACE) \
		--values $(POSTGRES_VALUES) \
		--wait --timeout 10m

keycloak-deploy: postgres-deploy ## Deploy or upgrade Keycloak
	@$(HELM) upgrade --install $(KEYCLOAK_RELEASE) $(KEYCLOAK_CHART) \
		--namespace $(INFRA_NAMESPACE) \
		--values $(KEYCLOAK_VALUES) \
		--wait --timeout 15m

argocd-deploy: infra-namespaces ## Deploy or upgrade Argo CD (HTTP-only via Traefik)
	@$(HELM) upgrade --install $(ARGOCD_RELEASE) $(ARGOCD_CHART) \
		--namespace $(ARGOCD_NAMESPACE) \
		--values $(ARGOCD_VALUES) \
		--wait --timeout 10m

argocd-application-deploy: ## Apply the Travelista Argo CD Application (main branch)
	@$(KUBECTL) apply -f deploy/argocd/application.yaml

# --- CockroachDB (opt-in, separate from deploy-all) --------------------------

cockroachdb-operator-deploy: infra-namespaces ## Install/upgrade the CockroachDB Operator in cockroachdb
	@$(HELM) upgrade --install $(CRDB_OPERATOR_RELEASE) $(CRDB_OPERATOR_CHART) \
		--namespace $(CRDB_OPERATOR_NAMESPACE) \
		--values $(CRDB_OPERATOR_VALUES)

cockroachdb-operator-wait: ## Wait for the CockroachDB Operator and its CRDs
	@$(KUBECTL) -n $(CRDB_OPERATOR_NAMESPACE) rollout status deployment/cockroach-operator \
		--timeout=$(CRDB_OPERATOR_WAIT_TIMEOUT)
	@$(KUBECTL) wait --for=condition=Established \
		crd/crdbclusters.crdb.cockroachlabs.com \
		crd/crdbnodes.crdb.cockroachlabs.com \
		--timeout=$(CRDB_OPERATOR_WAIT_TIMEOUT)

cockroachdb-deploy: ## Install/upgrade the CockroachDB cluster in travelista
	@$(HELM) upgrade --install $(CRDB_RELEASE) $(CRDB_CHART) \
		--namespace $(CRDB_NAMESPACE) \
		--values $(CRDB_VALUES)

cockroachdb-wait: ## Wait for the CockroachDB pods and SQL endpoint to be ready
	@$(KUBECTL) -n $(CRDB_NAMESPACE) wait --for=condition=Ready pod \
		-l app.kubernetes.io/name=cockroachdb,app.kubernetes.io/instance=$(CRDB_RELEASE) \
		--timeout=$(CRDB_WAIT_TIMEOUT)
	@POD="$$($(KUBECTL) -n $(CRDB_NAMESPACE) get pod \
		-l app.kubernetes.io/name=cockroachdb,app.kubernetes.io/instance=$(CRDB_RELEASE) \
		-o jsonpath='{.items[0].metadata.name}')"; \
		if [[ -z "$$POD" ]]; then \
			echo "ERROR: no CockroachDB pod found in $(CRDB_NAMESPACE)."; exit 1; \
		fi; \
		$(KUBECTL) -n $(CRDB_NAMESPACE) exec "$$POD" -- \
			cockroach sql --insecure --host=127.0.0.1:26257 -e "SELECT 1" >/dev/null

cockroachdb-init: ## Create the travelista database and apply migrations 0001..0003
	@POD="$$($(KUBECTL) -n $(CRDB_NAMESPACE) get pod \
		-l app.kubernetes.io/name=cockroachdb,app.kubernetes.io/instance=$(CRDB_RELEASE) \
		-o jsonpath='{.items[0].metadata.name}')"; \
		if [[ -z "$$POD" ]]; then \
			echo "ERROR: no CockroachDB pod found in $(CRDB_NAMESPACE). Run make cockroachdb-wait first."; \
			exit 1; \
		fi; \
		echo "Creating database travelista (if needed) and applying migrations 0001..0003"; \
		$(KUBECTL) -n $(CRDB_NAMESPACE) exec "$$POD" -- \
			cockroach sql --insecure --host=127.0.0.1:26257 \
			-e "CREATE DATABASE IF NOT EXISTS travelista"; \
		for migration in database/migrations/0001_*.sql database/migrations/0002_*.sql database/migrations/0003_*.sql; do \
			if [[ ! -f "$$migration" ]]; then \
				echo "ERROR: missing migration file: $$migration"; exit 1; \
			fi; \
			echo "Applying $$migration"; \
			$(KUBECTL) -n $(CRDB_NAMESPACE) exec -i "$$POD" -- \
				cockroach sql --insecure --host=127.0.0.1:26257 \
				--database=travelista < "$$migration"; \
		done

infra-status: ## Show infrastructure status
	@echo "Namespaces:"
	@$(KUBECTL) get namespace $(TRAEFIK_NAMESPACE) $(INFRA_NAMESPACE)
	@echo "Ingress controller:"
	@$(KUBECTL) get pods,service -n $(TRAEFIK_NAMESPACE)
	@echo "IngressClass ownership:"
	@$(KUBECTL) get ingressclass $(TRAEFIK_RELEASE) \
		-o jsonpath='{.metadata.name} release={.metadata.annotations.meta\.helm\.sh/release-name} namespace={.metadata.annotations.meta\.helm\.sh/release-namespace}{"\n"}' \
		2>/dev/null || echo "  IngressClass $(TRAEFIK_RELEASE) not present (or unmanaged)"
	@echo "Infrastructure workloads:"
	@$(KUBECTL) get pods,service,pvc,ingress -n $(INFRA_NAMESPACE)
	@echo "Helm releases:"
	@$(HELM) list -A

infra-validate: ## Run offline Helm and YAML validation
	@$(MAKE) --no-print-directory help >/dev/null
	@bash -n deploy/kubernetes/scripts/preflight.sh
	@bash -n deploy/kubernetes/scripts/verify.sh
	@bash -n deploy/kubernetes/scripts/validate.sh
	@bash -n deploy/kubernetes/scripts/sync-secrets.sh
	@./deploy/kubernetes/scripts/validate.sh

ansible-lint: ## Lint the Ansible roles and playbooks
	@command -v ansible-lint >/dev/null || { echo "ERROR: ansible-lint is required (pip install ansible-lint)."; exit 1; }
	@if [[ -f ansible/.vault_pass ]]; then \
		echo "Linting roles, inventory, and playbooks (Vault password available)."; \
		cd ansible && ansible-lint roles inventory playbooks --vault-password-file .vault_pass; \
	else \
		echo "Linting roles and inventory only: ansible/.vault_pass is missing, so the"; \
		echo "playbooks cannot decrypt their vars_files. Add .vault_pass for full linting."; \
		cd ansible && ansible-lint roles inventory; \
	fi

ansible-syntax: ## Syntax-check the playbooks (needs ansible/.vault_pass)
	@if [[ ! -f ansible/.vault_pass ]]; then \
		echo "ERROR: ansible/.vault_pass is missing."; \
		echo "       The playbooks load encrypted vars_files, so --syntax-check"; \
		echo "       cannot decrypt them without the Vault password."; \
		echo "       Create ansible/.vault_pass (mode 0600) or run:"; \
		echo "         cd ansible && ansible-playbook playbooks/postgres.yml --syntax-check --ask-vault-pass"; \
		exit 1; \
	fi
	@cd ansible && for playbook in playbooks/postgres.yml playbooks/keycloak.yml playbooks/k8s_secrets.yml; do \
		echo "==> $${playbook}"; \
		ansible-playbook "$${playbook}" --syntax-check --vault-password-file .vault_pass; \
	done

infra-cleanup: ## Uninstall releases (requires CONFIRM=yes)
	@if [[ "$(CONFIRM)" != "yes" ]]; then \
		echo "Refusing cleanup. Re-run with CONFIRM=yes."; \
		exit 1; \
	fi
	@$(HELM) uninstall $(KEYCLOAK_RELEASE) --namespace $(INFRA_NAMESPACE) --ignore-not-found
	@$(HELM) uninstall $(POSTGRES_RELEASE) --namespace $(INFRA_NAMESPACE) --ignore-not-found
	@$(HELM) uninstall $(TRAEFIK_RELEASE) --namespace $(TRAEFIK_NAMESPACE) --ignore-not-found
	@if [[ "$(DELETE_DATA)" == "yes" ]]; then \
		$(KUBECTL) delete pvc -n $(INFRA_NAMESPACE) \
			data-$(POSTGRES_RELEASE)-0 --ignore-not-found; \
		$(KUBECTL) delete secret -n $(INFRA_NAMESPACE) \
			postgresql-secret keycloak-admin-secret --ignore-not-found; \
		echo "Persistent data and generated Secrets were deleted."; \
	else \
		echo "PVCs, Secrets, namespaces, and CRDs were retained."; \
	fi
