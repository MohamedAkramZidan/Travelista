#!/usr/bin/env node
// Idempotently provision the Travelista Keycloak realm, roles and clients.
// All credentials/secrets are read from the environment; nothing secret is
// printed. Runs as a one-shot Compose service after Keycloak starts.

const baseUrl = (process.env.KEYCLOAK_URL || "http://keycloak:8080").replace(/\/+$/, "");
const adminUsername =
  process.env.KEYCLOAK_ADMIN_USERNAME || process.env.KEYCLOAK_ADMIN || "admin";
const adminPassword = requireEnv("KEYCLOAK_ADMIN_PASSWORD");
const realmName = process.env.KEYCLOAK_REALM || "travelista-realm";
const appClientId = process.env.KEYCLOAK_CLIENT_ID || "travelista-client";
const appClientSecret = requireEnv("KEYCLOAK_CLIENT_SECRET");
const adminClientId =
  process.env.KEYCLOAK_ADMIN_CLIENT_ID || "travelista-admin-client";
const adminClientSecret = requireEnv("KEYCLOAK_ADMIN_CLIENT_SECRET");
const audience = process.env.KEYCLOAK_AUDIENCE || "travelista-app";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function requireEnv(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`missing required environment variable: ${name}`);
  }
  return value;
}

async function request(path, options = {}) {
  const {
    method = "GET",
    token,
    body,
    expectedStatus = [200],
  } = options;
  const headers = {};
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  });
  const text = await response.text();
  let json = null;
  if (text) {
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }
  }
  if (!expectedStatus.includes(response.status)) {
    throw new Error(
      `Keycloak ${method} ${path} returned HTTP ${response.status}`
    );
  }
  return { status: response.status, json, headers: response.headers };
}

async function waitForAdminToken() {
  const form = new URLSearchParams({
    grant_type: "password",
    client_id: "admin-cli",
    username: adminUsername,
    password: adminPassword,
  });
  for (let attempt = 1; attempt <= 90; attempt += 1) {
    try {
      const response = await fetch(
        `${baseUrl}/realms/master/protocol/openid-connect/token`,
        {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: form,
          signal: AbortSignal.timeout(5000),
        }
      );
      if (response.ok) {
        const payload = await response.json();
        if (payload.access_token) {
          return payload.access_token;
        }
      }
    } catch {
      // Keycloak is still starting.
    }
    await sleep(2000);
  }
  throw new Error("Keycloak admin token endpoint did not become ready");
}

async function ensureRealm(token) {
  const realmPath = `/admin/realms/${encodeURIComponent(realmName)}`;
  const current = await request(realmPath, {
    token,
    expectedStatus: [200, 404],
  });
  const desired = {
    realm: realmName,
    enabled: true,
    displayName: "Travelista",
    sslRequired: "external",
    loginWithEmailAllowed: true,
    duplicateEmailsAllowed: false,
    editUsernameAllowed: false,
    bruteForceProtected: true,
    failureFactor: 5,
    maxFailureWaitSeconds: 900,
    passwordPolicy: "",
  };
  if (current.status === 404) {
    await request("/admin/realms", {
      method: "POST",
      token,
      body: desired,
      expectedStatus: [201],
    });
    console.log(`Created Keycloak realm ${realmName}.`);
    return;
  }
  const merged = { ...current.json, ...desired };
  const normalize = (value) => (value === null || value === undefined ? "" : value);
  const changed = Object.entries(desired).some(
    ([key, value]) =>
      String(normalize(current.json[key])) !== String(normalize(value))
  );
  if (changed) {
    await request(realmPath, {
      method: "PUT",
      token,
      body: merged,
      expectedStatus: [204],
    });
    console.log(`Updated Keycloak realm ${realmName}.`);
  } else {
    console.log(`Keycloak realm ${realmName} already configured.`);
  }
}

async function ensureRoles(token) {
  const roles = ["staff", "manager", "system_administrator"];
  for (const role of roles) {
    const path = `/admin/realms/${encodeURIComponent(realmName)}/roles/${encodeURIComponent(role)}`;
    const existing = await request(path, {
      token,
      expectedStatus: [200, 404],
    });
    if (existing.status === 404) {
      await request(`/admin/realms/${encodeURIComponent(realmName)}/roles`, {
        method: "POST",
        token,
        body: { name: role },
        expectedStatus: [201],
      });
    }
  }
}

async function findClient(token, clientId) {
  const response = await request(
    `/admin/realms/${encodeURIComponent(realmName)}/clients?clientId=${encodeURIComponent(clientId)}`,
    { token }
  );
  return Array.isArray(response.json) && response.json.length > 0
    ? response.json[0]
    : null;
}

async function ensureClientSecret(token, clientUuid, secret) {
  const current = await request(
    `/admin/realms/${encodeURIComponent(realmName)}/clients/${clientUuid}/client-secret`,
    { token }
  );
  if (current.json && current.json.value === secret) {
    return;
  }
  await request(
    `/admin/realms/${encodeURIComponent(realmName)}/clients/${clientUuid}/client-secret`,
    {
      method: "PUT",
      token,
      body: { value: secret },
      expectedStatus: [200, 204],
    }
  );
  const verified = await request(
    `/admin/realms/${encodeURIComponent(realmName)}/clients/${clientUuid}/client-secret`,
    { token }
  );
  if (!verified.json || verified.json.value !== secret) {
    throw new Error(`Could not set the secret for Keycloak client ${clientUuid}`);
  }
}

async function ensureClient(token, desired, extraMappers = []) {
  const realm = encodeURIComponent(realmName);
  let existing = await findClient(token, desired.clientId);
  let clientUuid;
  if (!existing) {
    const created = await request(`/admin/realms/${realm}/clients`, {
      method: "POST",
      token,
      body: desired,
      expectedStatus: [201],
    });
    const location = created.headers.get("location") || "";
    clientUuid = location.split("/").filter(Boolean).pop();
    if (!clientUuid) {
      existing = await findClient(token, desired.clientId);
      if (!existing) {
        throw new Error(`Could not find newly created client ${desired.clientId}`);
      }
      clientUuid = existing.id;
    }
  } else {
    clientUuid = existing.id;
  }

  const current = await request(
    `/admin/realms/${realm}/clients/${clientUuid}`,
    { token }
  );
  const merged = { ...current.json, ...desired };
  if (extraMappers.length > 0) {
    const mappers = Array.isArray(current.json.protocolMappers)
      ? [...current.json.protocolMappers]
      : [];
    for (const wanted of extraMappers) {
      const index = mappers.findIndex((mapper) => mapper.name === wanted.name);
      if (index >= 0) {
        mappers[index] = { ...mappers[index], ...wanted };
      } else {
        mappers.push(wanted);
      }
    }
    merged.protocolMappers = mappers;
  }
  await request(`/admin/realms/${realm}/clients/${clientUuid}`, {
    method: "PUT",
    token,
    body: merged,
    expectedStatus: [204],
  });
  await ensureClientSecret(token, clientUuid, desired.secret);
  return clientUuid;
}

async function grantAdminClientRoles(token, adminClientUuid) {
  const realm = encodeURIComponent(realmName);
  const realmManagement = await findClient(token, "realm-management");
  if (!realmManagement) {
    throw new Error("Keycloak realm-management client was not found");
  }
  const serviceAccount = await request(
    `/admin/realms/${realm}/clients/${adminClientUuid}/service-account-user`,
    { token }
  );
  const serviceAccountId = serviceAccount.json.id;
  const mappingsPath = `/admin/realms/${realm}/users/${serviceAccountId}/role-mappings/clients/${realmManagement.id}`;
  const currentMappings = await request(mappingsPath, { token });
  const currentNames = new Set((currentMappings.json || []).map((r) => r.name));
  const requiredRoles = [
    "view-users",
    "manage-users",
    "query-users",
    "view-realm",
    "manage-realm",
  ];
  const missing = [];
  for (const roleName of requiredRoles) {
    if (currentNames.has(roleName)) {
      continue;
    }
    const role = await request(
      `/admin/realms/${realm}/clients/${realmManagement.id}/roles/${encodeURIComponent(roleName)}`,
      { token }
    );
    missing.push(role.json);
  }
  if (missing.length > 0) {
    await request(mappingsPath, {
      method: "POST",
      token,
      body: missing,
      expectedStatus: [204],
    });
  }
}

async function main() {
  const token = await waitForAdminToken();
  await ensureRealm(token);
  await ensureRoles(token);

  await ensureClient(
    token,
    {
      clientId: appClientId,
      name: "Travelista user client",
      enabled: true,
      protocol: "openid-connect",
      publicClient: false,
      standardFlowEnabled: false,
      directAccessGrantsEnabled: true,
      serviceAccountsEnabled: false,
      implicitFlowEnabled: false,
      authorizationServicesEnabled: false,
      fullScopeAllowed: true,
      secret: appClientSecret,
      defaultClientScopes: [
        "web-origins",
        "acr",
        "profile",
        "roles",
        "email",
        "basic",
      ],
    },
    [
      {
        name: "travelista-app",
        protocol: "openid-connect",
        protocolMapper: "oidc-audience-mapper",
        consentRequired: false,
        config: {
          "included.custom.audience": audience,
          "access.token.claim": "true",
          "id.token.claim": "false",
          "userinfo.token.claim": "false",
          "introspection.token.claim": "true",
        },
      },
    ]
  );

  const adminClientUuid = await ensureClient(token, {
    clientId: adminClientId,
    name: "Travelista admin API client",
    enabled: true,
    protocol: "openid-connect",
    publicClient: false,
    standardFlowEnabled: false,
    directAccessGrantsEnabled: false,
    serviceAccountsEnabled: true,
    implicitFlowEnabled: false,
    authorizationServicesEnabled: false,
    fullScopeAllowed: true,
    secret: adminClientSecret,
    defaultClientScopes: [
      "service_account",
      "web-origins",
      "acr",
      "roles",
      "profile",
      "basic",
      "email",
    ],
  });
  await grantAdminClientRoles(token, adminClientUuid);
  console.log("Keycloak Travelista clients/roles are ready.");
}

main().catch((error) => {
  console.error(`Keycloak provisioning failed: ${error.message}`);
  process.exit(1);
});
