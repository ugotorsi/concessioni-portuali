# NOETRA MCP Clean RC112 — isolated OAuth/MCP diagnostic

**State:** isolated Next.js server deployed; WorkOS OAuth and the dedicated RC112 database are operational; the mission bridge remains disabled.
This is **not** a production research connector. It has no paid provider calls, and its mission tools stay unavailable until the security gate below is completed.

## Immutable environment identifiers
- Repository branch: `rebuild/noetra-mcp-clean-20261208`
- Draft PR: https://github.com/ugotorsi/concessioni-portuali/pull/112
- Vercel project: `prj_e7SeZSJohOaunuuIpWa8kNIzEHLP` (`noetra-mcp-clean-rc112`)
- MCP URI: `https://noetra-mcp-clean-rc112-preview.vercel.app/api/mcp`
- Metadata: `https://noetra-mcp-clean-rc112-preview.vercel.app/.well-known/oauth-protected-resource`
- Vercel project Deployment Protection is currently active. Do not silently disable it or distribute a bypass secret.

## Create a genuinely independent WorkOS Staging environment
A WorkOS administrator must create a **new**, RC112-only WorkOS Staging environment, separate from RC111/V7/Production. This requires WorkOS console/API privileges which the current connected assistants do not have.
1. Enable WorkOS OAuth DCR/CIMD on the new environment, following the tested ChatGPT integration model.
2. Set the MCP resource indicator to the exact RC112 MCP URI above.
3. Configure the authorization server to issue JWT bearer access tokens with issuer equal to the new AuthKit HTTPS issuer, audience equal to the exact RC112 MCP URI, and RS256 JWKS keys available at `<issuer>/oauth2/jwks`.
4. The client must be able to complete a legitimate login and consent. The current diagnostic server **does not** provide its own login, WorkOS External Sign-in URI, or an account database; it cannot complete standalone WorkOS login through itself. Configure the new WorkOS environment with an independent, functioning login method and test identity, or explicitly build that component before ChatGPT registration. Never point to RC111's /api/auth/workos/complete or reuse its password.
5. Configure project **Preview-only** variable `WORKOS_AUTHKIT_ISSUER` from the new WorkOS issuer. `MCP_RESOURCE_URI` is already set.
6. Ensure Vercel Deployment Protection permits legitimate OAuth and MCP client access **without disabling OAuth**. Do not publish secret bypass tokens.

## Acceptance checks (do not skip)
- Metadata GET: HTTP 200, correct `resource` and `authorization_servers`.
- Unauthenticated MCP POST initialize: HTTP 401 with proper Bearer resource metadata challenge.
- Authorized MCP initialize: HTTP 200, JSON-RPC success and valid session.
- Authorized tools/list: HTTP 200, a single read-only `research_capabilities` diagnostic tool.
- Authorized tools/call for that tool: HTTP 200 and `{diagnostic:true,isolated:true,researchEnabled:false}`.
- Invalid token / wrong issuer / wrong audience: 401. Wrong Origin: 403.
- No credentials or JWTs printed, pasted into conversation, browser diagnostics, logs, or CI artifacts.
- **Only after the above passes** register a new private ChatGPT connector. Connecting/approving it requires user consent. Do not delete RC111 until RC112 is fully usable, then implement the real mission bridge with tenant/actor authorization and independent tests.

No production, V7, existing RC111 identity, R2 bucket, Neon branch, or AI provider was modified by this scaffold.

## Experimental RC112 mission bridge (not activated)

The current PR additionally contains `lib/mission-schema.sql` and an isolated PostgreSQL adapter for:
`research_list_pending`, `research_get_mission`, `research_claim_mission`, and `research_complete_mission`.
Every mission SQL query requires both the signed WorkOS subject and the signed tenant claim; the claim token is stored as a SHA-256 digest and expires. These functions are **not exposed** unless both `RC112_RESEARCH_ENABLED=true` and a dedicated `RC112_DATABASE_URL` (database named `rc112db`) are supplied.

For RC112, `tenant_id` is primarily the signed `urn:concessioni-portuali:tenant_id` consent claim. The Standalone Connect completion route builds its selectable values server-side from the authenticated user's persisted tenant memberships. A signed WorkOS Connect `org_id` is accepted only as a fallback when no local tenant consent claim is present. The server never derives tenant identity from email, domain, or caller input. A token without either validated claim remains valid only for read-only diagnostics and cannot access mission tools.

**Current state:** WorkOS OAuth/MCP diagnostics and the dedicated RC112 Neon database are live. The mission bridge is intentionally disabled. Do not copy or reuse RC111, V7 or Production database credentials or missions.

### Security gate before activating mission functions

1. Provision a separate RC112-only PostgreSQL project/role/database with no data imported from RC111.
2. Apply the reviewed schema and use the smallest possible database privileges. Keep the connection string in Vercel's encrypted Preview environment only.
3. Test cross-user and cross-tenant denials, expired and wrong claim token, duplicate completion, invalid bundles, database outage, and concurrency.
4. Provide a separate authenticated **NOETRA-side** mission creation endpoint. The ChatGPT tools must never create or reassign a mission.
5. Review the evidence contract and integration with NOETRA's actual report pipeline; the current source bundle is a *minimal experimental subset* and is **not** a substitute for RC111's full research evidence format.
6. Only after tests and review may `RC112_RESEARCH_ENABLED=true` be applied. Do not deploy this experimental mission bridge into Production without an independent security review.
