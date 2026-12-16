# Ansible — Travelista PostgreSQL and Keycloak

This directory contains the local Ansible automation. It does not install or
restart PostgreSQL or Keycloak.

## Roles and playbooks

| Role / playbook | Purpose |
| --- | --- |
| `postgres` | Creates one PostgreSQL database and login role for Keycloak, then verifies connectivity. |
| `keycloak` | Provisions the `travelista-realm`, roles, clients, the system administrator, and refreshes the root `.env`. |
| `k8s_secrets` | Synchronises the Kubernetes Secrets used by the Helm releases from Ansible Vault. |
| `playbooks/postgres.yml` | Runs the `postgres` role against `database_servers`. |
| `playbooks/keycloak.yml` | Runs the `keycloak` role against `keycloak_servers`. |
| `playbooks/k8s_secrets.yml` | Synchronises `postgresql-secret` and `keycloak-admin-secret` from Vault. |

## Layout

```text
ansible/
├── ansible.cfg
├── .ansible-lint
├── collections/
│   └── requirements.yml
├── inventory/
│   └── development/
│       ├── inventory.ini
│       └── group_vars/
│           └── database_servers.yml
├── playbooks/
│   ├── keycloak.yml
│   ├── k8s_secrets.yml
│   └── postgres.yml
├── roles/
│   ├── keycloak/
│   │   ├── defaults/main.yml
│   │   └── tasks/
│   ├── k8s_secrets/
│   │   ├── defaults/main.yml
│   │   └── tasks/
│   └── postgres/
│       ├── defaults/main.yml
│       └── tasks/
└── vault/
    ├── database.yml              # encrypted; never commit plaintext
    └── keycloak.yml              # encrypted; never commit plaintext
```

## Inventory and variables

`ansible.cfg` uses `inventory/development/inventory.ini`. The inventory contains
two local groups:

- `database_servers`
- `keycloak_servers`

Non-secret PostgreSQL connection values live in
`inventory/development/group_vars/database_servers.yml`:

```yaml
postgres_host: localhost
postgres_port: 5432
postgres_default_db: postgres
postgres_admin_user: postgres
```

## PostgreSQL

The role creates only the Keycloak database:

```yaml
postgres_databases:
  - name: keycloak_db
    owner: keycloak_service
    password: "{{ vault_keycloak_db_password }}"
```

No application service databases are created by this role.

Required values in `vault/database.yml`:

- `vault_postgres_admin_password`
- `vault_keycloak_db_password`

The encrypted file may still contain old service passwords. They are no longer
referenced; remove them with `ansible-vault edit vault/database.yml` when
convenient.

## Keycloak

The role provisions Travelista resources:

| Variable | Value |
| --- | --- |
| `realm_name` | `travelista-realm` |
| `realm_display_name` | `Travelista` |
| `app_client_id` | `travelista-client` |
| `app_admin_client_id` | `travelista-admin-client` |
| `app_audience` | `travelista-app` |

It also creates the configured realm roles and the system administrator, reads
the generated client secrets, and optionally writes the runtime settings to the
untracked `.env` used by Docker Compose.

Required values in `vault/keycloak.yml`:

- `vault_keycloak_admin_password`
- `vault_keycloak_system_admin_password`

The role does not rotate or print generated client secrets.

## Ansible Vault

The two encrypted files in `vault/` are **Ansible Vault** files. They mirror the
shared infrastructure passwords defined in the repository root `.env` (the
reference) and are Git-ignored.

When a shared password changes, update the root `.env` first, then copy the same
value into Vault with `ansible-vault edit`, so the Vault mirror and the Kubernetes
Secrets never drift from the runtime configuration.

| Variable | File | Purpose |
| --- | --- | --- |
| `postgres_admin_password` | `vault/database.yml` | PostgreSQL admin password (also `postgresql-secret` key `postgres-password`) |
| `keycloak_db_password` | `vault/database.yml` | Keycloak database user password (`postgresql-secret` key `password`) |
| `keycloak_admin_password` | `vault/keycloak.yml` | Keycloak bootstrap admin (`keycloak-admin-secret` key `admin-password`) |
| `keycloak_system_admin_password` | `vault/keycloak.yml` | Realm-level `sys_admin` password |

The PostgreSQL role consumes the same `postgres_admin_password` that provisions
the Kubernetes Secret, and Keycloak consumes the same `keycloak_db_password`, so
there is no second definition to drift.

```bash
cd ansible
ansible-vault edit vault/database.yml
ansible-vault edit vault/keycloak.yml
```

Run the playbooks with `--ask-vault-pass` or `--vault-password-file`:

```bash
ansible-playbook playbooks/postgres.yml --vault-password-file .vault_pass
ansible-playbook playbooks/keycloak.yml --vault-password-file .vault_pass
ansible-playbook playbooks/k8s_secrets.yml --vault-password-file .vault_pass
```

Never commit `.vault_pass` (already Git-ignored) and never pass a password on the
command line.

## Commands

From `ansible/`:

```bash
ansible-galaxy collection install -r collections/requirements.yml

ansible-playbook playbooks/postgres.yml --ask-vault-pass
ansible-playbook playbooks/keycloak.yml --ask-vault-pass
```

## Validation

From the repository root:

```bash
make ansible-lint      # roles, inventory, playbooks when .vault_pass exists
make ansible-syntax    # syntax-check both playbooks; needs ansible/.vault_pass
```

The syntax check needs the Ansible Vault password because both playbooks load
encrypted `vars_files`; without `ansible/.vault_pass` the target explains what to
create instead of printing a decryption traceback.

None of the validation commands deploy or modify anything.

## Kubernetes Secrets

`playbooks/k8s_secrets.yml` renders `postgresql-secret` (`postgres-password`,
`password`) and `keycloak-admin-secret` (`admin-password`) and applies them with
`kubectl apply` through stdin, so no password ever appears in a command line.

- absent Secret → created;
- identical Secret → skipped (`changed=0`);
- different value → the run stops before writing, because the running pods still
  use the stored password. Re-run with
  `-e k8s_secrets_allow_password_change=true` to rotate on purpose;
- afterwards both Secrets are read back and compared with the Vault values; only
  a boolean result is reported.

## Idempotency

Both roles converge: a second run reports `changed=0`.

- `postgres`: `postgresql_user` only alters a role when the password or attributes
  differ, and `postgresql_db` is state-based.
- `keycloak`: read-only lookups are marked `changed_when: false`; the realm and
  the admin API client are read first and only written when a managed field
  differs; the system-admin profile is updated only when it is out of date.
- `keycloak` also keeps the repository root `.env` in sync (`KEYCLOAK_URL`,
  `KEYCLOAK_ADMIN`, `KEYCLOAK_ADMIN_PASSWORD`, `KEYCLOAK_REALM`, client
  settings). It only runs after the realm answers, uses `lineinfile` so keys are
  replaced in place, sets mode `0600`, and is delegated to `localhost` so the
  file is never written on a remote host.

`keycloak_reset_system_admin_password` defaults to `false`. Keycloak never
returns the current password, so a comparison is impossible; set it to `true`
when you want the reset to run (it then reports `changed`).
