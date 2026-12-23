# Storage register — target requirements

No Gateway-owned business database, local durable cache, browser storage or private provider schema. This is a design inventory, not deployment evidence. Actual owner resources, policy revisions, residency and retention must be reviewed before activation.

| Caused store | Owner and purpose | Data, isolation and lifecycle |
| --- | --- | --- |
| Temporal history, visibility and execution state | Infrastructure/provider; technical durable execution | Scoped namespace, opaque identifiers and references, approved protected codec if needed, no plaintext personal data or secrets; provider and backup retention, isolated restore, no direct DB access. |
| Durable operation ledger | Source/host; claims, fences and outcome evidence | Installation/owner/scope/resource/operation, fingerprint, revision, fence, receipt, time and evidence references; scoped conditional writes; unresolved claims retained until safe resolution, resolved claims through maximum approved replay/recovery/provider retention; legal holds and backup disposition honoured. No shared business schema. |
| Logs and evidence | Logging/Audit respectively via authorised source/host | Bounded permitted facts; no credentials or raw payloads; source retention, disclosure, custody and applicable policy. |
| Credentials | Infrastructure/operator, protected role directory | Scoped TLS and signed token material, renewal and rotation under operator control; never copied into browser, repo, logs or receipt. |

No independent persistence ownership is transferred to Gateway. Source privacy/legal controls determine permitted retention, rights handling and protection; do not claim erasure until applicable provider and backup disposition is confirmed. No user-space analytics or tracking storage.
