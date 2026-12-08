# NOETRA MCP Clean RC112
Standalone, isolated diagnostic bridge. Never points to RC111, V7 or Production data.
This is **not** a working research connector and has no database access or mission read/write implementation.

Required (new, dedicated WorkOS environment):
- WORKOS_AUTHKIT_ISSUER (HTTPS issuer)
- MCP_RESOURCE_URI (exact HTTPS /api/mcp URL)

WorkOS authentication must be configured separately with a verified test user and signed JWT claims:
`urn:concessioni-portuali:actor_id`, `urn:concessioni-portuali:tenant_id`.
The URL is not usable in ChatGPT until the WorkOS server and app registration are configured.
No OAuth or MFA bypass. The server refuses requests when unconfigured and returns 401 on absent/invalid JWT when configured.
Protected metadata: `/.well-known/oauth-protected-resource`.
Only read-only diagnostic `research_capabilities` exposed; real mission functionality must be implemented and independently audited before migration.
